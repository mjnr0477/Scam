import { calculateBalances, isValidMinorAmount } from "./domain.js";
const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const CORS = { "x-content-type-options": "nosniff" };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...CORS } });
const fail = (message, status = 400) => json({ error: message }, status);
const makeId = () => crypto.randomUUID();
function makeToken() { return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,"0")).join(""); }
async function sha(value) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2,"0")).join(""); }
function clean(v, max = 80) { return String(v ?? "").trim().replace(/[\u0000-\u001f\u007f]/g,"").slice(0,max); }
async function readBody(req) { try { return await req.json(); } catch { return null; } }
async function identify(req, env) {
  const raw = req.headers.get("authorization")?.replace(/^Bearer\s+/i,"");
  if (!raw || !/^[a-f0-9]{64}$/.test(raw)) return null;
  const row = await env.DB.prepare("SELECT p.id participant_id,p.display_name,p.tab_id,t.title,t.currency,t.status FROM participants p JOIN tabs t ON t.id=p.tab_id WHERE p.capability_hash=?").bind(await sha(raw)).first();
  return row ? { ...row, raw } : null;
}
async function audit(env, tabId, entryId, actorId, type, details = {}) {
  await env.DB.prepare("INSERT INTO audit_events(id,tab_id,entry_id,actor_id,event_type,details,created_at) VALUES(?,?,?,?,?,?,?)")
    .bind(makeId(),tabId,entryId,actorId,type,JSON.stringify(details),new Date().toISOString()).run();
}
async function getSnapshot(env, u) {
  const [entries, people, deletion] = await Promise.all([
    env.DB.prepare("SELECT e.id,e.kind,e.amount_minor,e.currency,e.note,e.status,e.created_at,e.updated_at,e.created_by,p.display_name creator_name,cp.display_name confirmed_by_name FROM entries e JOIN participants p ON p.id=e.created_by LEFT JOIN participants cp ON cp.id=e.confirmed_by WHERE e.tab_id=? ORDER BY e.created_at DESC").bind(u.tab_id).all(),
    env.DB.prepare("SELECT id,display_name FROM participants WHERE tab_id=? ORDER BY created_at").bind(u.tab_id).all(),
    env.DB.prepare("SELECT d.requested_by,d.created_at,p.display_name FROM deletion_requests d JOIN participants p ON p.id=d.requested_by WHERE d.tab_id=?").bind(u.tab_id).first()
  ]);
  const balances = calculateBalances(entries.results, u.participant_id);
  return { tab:{id:u.tab_id,title:u.title,currency:u.currency,status:u.status}, me:{id:u.participant_id,name:u.display_name}, participants:people.results, entries:entries.results, balances, deletionRequest:deletion || null };
}
async function handle(req, env) {
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers:CORS});
  const url = new URL(req.url), path = url.pathname;
  if (path === "/api/health") return json({ok:true,service:"tabwise-api",version:"0.1.0"});
  if (path === "/api/tabs" && req.method === "POST") {
    const data = await readBody(req); if (!data) return fail("Send valid JSON.");
    const name = clean(data.name,40), title = clean(data.title || "Shared tab",70) || "Shared tab", currency = clean(data.currency || "KES",3).toUpperCase();
    if (!name) return fail("Enter your name.");
    if (!/^[A-Z]{3}$/.test(currency)) return fail("Use a three-letter currency code.");
    const tabId=makeId(), a=makeId(), b=makeId(), keyA=makeToken(), keyB=makeToken(), now=new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO tabs(id,title,currency,created_at,updated_at) VALUES(?,?,?,?,?)").bind(tabId,title,currency,now,now),
      env.DB.prepare("INSERT INTO participants(id,tab_id,display_name,capability_hash,created_at) VALUES(?,?,?,?,?)").bind(a,tabId,name,await sha(keyA),now),
      env.DB.prepare("INSERT INTO participants(id,tab_id,display_name,capability_hash,created_at) VALUES(?,?,?,?,?)").bind(b,tabId,"Guest",await sha(keyB),now)
    ]);
    return json({tabId,ownerUrl:"/tab/"+tabId+"#key="+keyA,inviteUrl:"/tab/"+tabId+"#key="+keyB},201);
  }
  const tabPath=path.match(/^\/api\/tabs\/([0-9a-f-]+)$/i), entriesPath=path.match(/^\/api\/tabs\/([0-9a-f-]+)\/entries$/i), action=path.match(/^\/api\/tabs\/([0-9a-f-]+)\/entries\/([0-9a-f-]+)\/(confirm|dispute)$/i), profilePath=path.match(/^\/api\/tabs\/([0-9a-f-]+)\/profile$/i), deletionPath=path.match(/^\/api\/tabs\/([0-9a-f-]+)\/deletion$/i);
  const u=await identify(req,env); if (!u) return fail("This private link is invalid or has expired.",401);
  if (u.tab_id !== (tabPath?.[1] || entriesPath?.[1] || action?.[1] || profilePath?.[1] || deletionPath?.[1])) return fail("This link does not belong to this tab.",403);
  if (deletionPath && req.method === "POST") {
    const d=await readBody(req);
    if (d?.action === "request") {
      const existing=await env.DB.prepare("SELECT requested_by FROM deletion_requests WHERE tab_id=?").bind(u.tab_id).first();
      if (existing) return fail("A deletion request is already waiting for the other participant.",409);
      await env.DB.prepare("INSERT INTO deletion_requests(tab_id,requested_by,created_at) VALUES(?,?,?)").bind(u.tab_id,u.participant_id,new Date().toISOString()).run();
      return json({requested:true});
    }
    if (d?.action === "confirm") {
      const existing=await env.DB.prepare("SELECT requested_by FROM deletion_requests WHERE tab_id=?").bind(u.tab_id).first();
      if (!existing) return fail("There is no deletion request to confirm.",409);
      if (existing.requested_by===u.participant_id) return fail("The other participant must confirm deletion.",403);
      await env.DB.prepare("DELETE FROM tabs WHERE id=?").bind(u.tab_id).run();
      return json({deleted:true});
    }
    return fail("Choose request or confirm.");
  }
  if (profilePath && req.method === "POST") {
    const d=await readBody(req), name=clean(d?.name,40);
    if (!name) return fail("Enter a name.");
    const duplicate=await env.DB.prepare("SELECT id FROM participants WHERE tab_id=? AND display_name=? AND id<>?").bind(u.tab_id,name,u.participant_id).first();
    if (duplicate) return fail("That name is already being used in this tab.",409);
    await env.DB.prepare("UPDATE participants SET display_name=? WHERE id=? AND tab_id=?").bind(name,u.participant_id,u.tab_id).run();
    return json({name});
  }
  if (tabPath && req.method === "GET") return json(await getSnapshot(env,u));
  if (entriesPath && req.method === "POST") {
    const d=await readBody(req); if (!d) return fail("Send valid JSON.");
    const amount=Number(d.amountMinor), kind=d.kind, currency=clean(d.currency || u.currency,3).toUpperCase();
    if (!isValidMinorAmount(amount)) return fail("Enter a valid amount greater than zero.");
    if (!["iou","repayment"].includes(kind) || !/^[A-Z]{3}$/.test(currency)) return fail("Invalid entry type or currency.");
    const entryId=makeId(), now=new Date().toISOString();
    await env.DB.prepare("INSERT INTO entries(id,tab_id,created_by,kind,amount_minor,currency,note,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'pending',?,?)").bind(entryId,u.tab_id,u.participant_id,kind,amount,currency,clean(d.note,180),now,now).run();
    await audit(env,u.tab_id,entryId,u.participant_id,"entry_created",{kind,amountMinor:amount,currency});
    return json({id:entryId,status:"pending"},201);
  }
  if (action && req.method === "POST") {
    const e=await env.DB.prepare("SELECT * FROM entries WHERE id=? AND tab_id=?").bind(action[2],u.tab_id).first();
    if (!e) return fail("Entry not found.",404);
    if (e.status!=="pending") return fail("This entry has already been reviewed.",409);
    if (e.created_by===u.participant_id) return fail("The other participant must review this entry.",403);
    const next=action[3]==="confirm"?"confirmed":"disputed", now=new Date().toISOString();
    const result=await env.DB.prepare("UPDATE entries SET status=?,confirmed_by=?,updated_at=? WHERE id=? AND status='pending'").bind(next,next==="confirmed"?u.participant_id:null,now,e.id).run();
    if (!result.meta?.changes) return fail("This entry has already been reviewed.",409);
    await audit(env,u.tab_id,e.id,u.participant_id,next);
    return json({id:e.id,status:next});
  }
  return fail("Not found.",404);
}
export default { async fetch(req,env) { try { const r=await handle(req,env); if (r.status!==404 || new URL(req.url).pathname.startsWith("/api/")) return r; const asset=await env.ASSETS.fetch(req);
      const headers=new Headers(asset.headers);
      headers.set("content-security-policy","default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'");
      headers.set("referrer-policy","no-referrer");
      headers.set("x-frame-options","DENY");
      headers.set("x-content-type-options","nosniff");
      headers.set("permissions-policy","camera=(), microphone=(), geolocation=()");
      return new Response(asset.body,{status:asset.status,statusText:asset.statusText,headers}); } catch (e) { console.error("Tabwise API error",e?.message||"unknown"); return fail("Something went wrong. Please try again.",500); } } };
