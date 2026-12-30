import test from "node:test";
import assert from "node:assert/strict";
import { calculateBalances, isValidMinorAmount } from "../src/domain.js";

test("only confirmed records affect balances", () => {
  const rows = [
    { status:"pending", kind:"iou", created_by:"a", amount_minor:900, currency:"KES" },
    { status:"disputed", kind:"iou", created_by:"a", amount_minor:200, currency:"KES" },
    { status:"confirmed", kind:"iou", created_by:"a", amount_minor:10000, currency:"KES" }
  ];
  assert.deepEqual(calculateBalances(rows,"a"),{KES:-10000});
});

test("the two participants see opposite balances", () => {
  const rows = [
    { status:"confirmed", kind:"iou", created_by:"a", amount_minor:10000, currency:"KES" },
    { status:"confirmed", kind:"repayment", created_by:"a", amount_minor:2500, currency:"KES" }
  ];
  assert.deepEqual(calculateBalances(rows,"a"),{KES:-7500});
  assert.deepEqual(calculateBalances(rows,"b"),{KES:7500});
});

test("currencies remain separate", () => {
  const rows = [
    { status:"confirmed", kind:"iou", created_by:"b", amount_minor:1000, currency:"KES" },
    { status:"confirmed", kind:"iou", created_by:"b", amount_minor:500, currency:"USD" }
  ];
  assert.deepEqual(calculateBalances(rows,"a"),{KES:1000,USD:500});
});

test("minor amounts reject zero, negatives, fractions and unsafe values", () => {
  assert.equal(isValidMinorAmount(1),true);
  assert.equal(isValidMinorAmount(0),false);
  assert.equal(isValidMinorAmount(-1),false);
  assert.equal(isValidMinorAmount(1.5),false);
  assert.equal(isValidMinorAmount(Number.MAX_SAFE_INTEGER),false);
});
