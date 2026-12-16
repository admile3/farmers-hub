import { test } from "node:test";
import assert from "node:assert/strict";
import { listStatus } from "../src/lib/listProgress.js";

test("empty lists are separate from completed lists", () => {
  assert.equal(listStatus({itemCount:0, checkedCount:0}), "Empty");
  assert.equal(listStatus({itemCount:3, checkedCount:3}), "Completed");
});

test("both new and partially checked items leave a list unfinished", () => {
  for (const checkedCount of [0,1]) {
    assert.equal(listStatus({itemCount:2, checkedCount}), "Unfinished");
  }
});
