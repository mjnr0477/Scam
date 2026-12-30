import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";

const port = 8787;
const base = "http://127.0.0.1:" + port;
const runWrangler = (...args) => {
  const result = spawnSync("npx", ["wrangler", ...args], { encoding:"utf8", timeout:60000 });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || "Wrangler command failed.");
};

test("two participants can create, confirm and settle a tab", { timeout:90000 }, async () => {
  runWrangler("d1","execute","tabwise-test","--local","--file=./schema.sql","--config","wrangler.test.toml");
  const server = spawn("npx",["wrangler","dev","--local","--port",String(port),"--config","wrangler.test.toml"],{stdio:"ignore"});
  try {
    let ready = false;
    for (let i=0;i<60;i++) {
      try { const r=await fetch(base+"/api/health"); if(r.ok){ready=true;break;} } catch {}
      await new Promise(resolve=>setTimeout(resolve,500));
    }
    assert.equal(ready,true,"local Worker did not start");
    const homepage=await fetch(base+"/");
    assert.equal(homepage.status,200);
    assert.match(await homepage.text(),/Start a shared tab/);
    assert.ok((homepage.headers.get("content-security-policy")||"").includes("frame-ancestors 'none'"));
    assert.equal(homepage.headers.get("referrer-policy"),"no-referrer");
    const createdResponse=await fetch(base+"/api/tabs",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:"Alex",title:"Lunch and travel",currency:"KES"})});
    assert.equal(createdResponse.status,201);
    const created=await createdResponse.json();
    const ownerKey=new URL(created.ownerUrl,base).hash.slice(1).split("=")[1];
    const guestKey=new URL(created.inviteUrl,base).hash.slice(1).split("=")[1];
    assert.match(ownerKey,/^[a-f0-9]{64}$/);
    assert.match(guestKey,/^[a-f0-9]{64}$/);
    const endpoint=base+"/api/tabs/"+created.tabId;
    const invalid=await fetch(endpoint,{headers:{authorization:"Bearer "+"0".repeat(64)}});
    assert.equal(invalid.status,401);
    const renamed=await fetch(endpoint+"/profile",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+guestKey},body:JSON.stringify({name:"Sam"})});
    assert.equal(renamed.status,200);
    const add=async(key,kind,amountMinor,note)=>fetch(endpoint+"/entries",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+key},body:JSON.stringify({kind,amountMinor,currency:"KES",note})});
    const ownerReview=async(key,entryId,action)=>fetch(endpoint+"/entries/"+entryId+"/"+action,{method:"POST",headers:{authorization:"Bearer "+key}});
    const entryResponse=await add(ownerKey,"iou",10000,"Lunch");
    assert.equal(entryResponse.status,201);
    const entry=await entryResponse.json();
    assert.equal((await ownerReview(ownerKey,entry.id,"confirm")).status,403,"creator must not confirm their own record");
    assert.equal((await ownerReview(guestKey,entry.id,"confirm")).status,200);
    let snapshot=await (await fetch(endpoint,{headers:{authorization:"Bearer "+ownerKey}})).json();
    assert.equal(snapshot.balances.KES,-10000);
    snapshot=await (await fetch(endpoint,{headers:{authorization:"Bearer "+guestKey}})).json();
    assert.equal(snapshot.balances.KES,10000);
    const repaymentResponse=await add(ownerKey,"repayment",2500,"Part repayment");
    assert.equal(repaymentResponse.status,201);
    const repayment=await repaymentResponse.json();
    assert.equal((await ownerReview(guestKey,repayment.id,"confirm")).status,200);
    snapshot=await (await fetch(endpoint,{headers:{authorization:"Bearer "+ownerKey}})).json();
    assert.equal(snapshot.balances.KES,-7500);
    assert.equal(snapshot.entries.length,2);
    const deletionUrl=endpoint+"/deletion";
    const requested=await fetch(deletionUrl,{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+ownerKey},body:JSON.stringify({action:"request"})});
    assert.equal(requested.status,200);
    const selfConfirm=await fetch(deletionUrl,{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+ownerKey},body:JSON.stringify({action:"confirm"})});
    assert.equal(selfConfirm.status,403,"the requester cannot approve their own deletion request");
    const approved=await fetch(deletionUrl,{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+guestKey},body:JSON.stringify({action:"confirm"})});
    assert.equal(approved.status,200);
    const gone=await fetch(endpoint,{headers:{authorization:"Bearer "+ownerKey}});
    assert.equal(gone.status,401,"both-party-approved deletion removes the shared record");
  } finally {
    server.kill("SIGTERM");
  }
});
