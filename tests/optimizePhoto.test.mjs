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
