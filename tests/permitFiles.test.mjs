import test from "node:test";
import assert from "node:assert/strict";
import { File } from "node:buffer";
import { inspectPermitFile, permitFilePath, maxPermitBytes } from "../src/lib/permitFiles.js";

test("permit attachments use original formats and accept common phone photo extensions", async () => {
  for (const [ext, bytes, type] of [
    ["PDF", "%PDF-1.7", "application/pdf"], ["JPEG", "\xff\xd8\xff", "image/jpeg"],
    ["png", "\x89PNG\r\n\x1a\n", "image/png"], ["webp", "RIFF1234WEBP", "image/webp"]
  ]) {
    const file = new File([Buffer.from(bytes, "latin1")], "permit." + ext);
    assert.equal((await inspectPermitFile(file)).type, type);
  }
});

test("reject mismatched, oversized, unsupported and empty attachments", async () => {
  for (const file of [new File(["text"], "a.pdf"), new File(["RIFF1234WAVE"], "b.webp"),
    new File(["%PDF-"], "permit.exe"), new File([], "missing.jpg"),
    {name:"big.pdf", size:maxPermitBytes + 1}]) await assert.rejects(inspectPermitFile(file));
});

test("document references stay inside the signed-in account and permit", () => {
  const key = "bc007ab9-de3e-4d39-86af-3b306da42680.pdf";
  assert.equal(permitFilePath("alice", "permit1", key), "users/alice/permit-documents/permit1/" + key);
  assert.throws(() => permitFilePath("alice", "a/b", key));
  assert.throws(() => permitFilePath("alice", "permit1", "../other/" + key));
  assert.throws(() => permitFilePath("", "permit1", key));
});
