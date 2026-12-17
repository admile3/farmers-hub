import test from "node:test";
import assert from "node:assert/strict";
import { photoDimensions, optimizePhoto } from "../src/lib/optimizePhoto.js";

test("photo dimensions preserve proportions, never upscale or round to zero", () => {
  assert.deepEqual(photoDimensions(4000, 3000), [1600, 1200]);
  assert.deepEqual(photoDimensions(3000, 4000), [1200, 1600]);
  assert.deepEqual(photoDimensions(200, 150), [200, 150]);
  assert.deepEqual(photoDimensions(1, 4000), [1, 1600]);
});

test("other formats pass through subject to the destination limit", async () => {
  const gif = { type: "image/gif", size: 6 * 1024 * 1024 };
  assert.equal(await optimizePhoto(gif, 8), gif);
  await assert.rejects(optimizePhoto(gif, 5), /5 MB/);
});

test("oversized sources are rejected before decoding", async () => {
  await assert.rejects(optimizePhoto({type: "image/jpeg", size: 21 * 1024 * 1024}, 8), /20 MB/);
});

test("sends the smaller encoded photo with matching format and filename", async t => {
  const { File } = await import("node:buffer");
  const original = new File(["x".repeat(600000)], "summer.bouquet.jpg", {type:"image/jpeg"});
  const canvas = {
    getContext: () => ({ drawImage() {} }),
    toBlob(callback, type, quality) {
      assert.equal(this.width, 1200);
      assert.equal(this.height, 1600);
      assert.equal(quality, 0.85);
      callback(new Blob(["encoded"], { type }));
    }
  };
  globalThis.Image = class {
    naturalWidth = 3000;
    naturalHeight = 4000;
    async decode() {}
  };
  globalThis.document = { createElement: () => canvas };
  t.after(() => { delete globalThis.Image; delete globalThis.document; });
  const result = await optimizePhoto(original, 5);
  assert.equal(result.name, "summer.bouquet.webp");
  assert.equal(result.type, "image/webp");
  assert.equal(result.size, 7);
  assert.equal(canvas.width, 0);
  assert.equal(original.size, 600000);
});
