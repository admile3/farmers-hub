// Run after npm run build. Inspect the static responses before React mounts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import catalog from "../src/catalog.mjs";

const { rewrites } = JSON.parse(readFileSync("vercel.json","utf8"));
function response(path) {
  for (const rule of rewrites) {
    const match = new RegExp("^"+rule.source.replace(":tool","([^/]+)")+"$").exec(path);
    if (match) return readFileSync("dist"+rule.destination.replace(":tool",match[1]),"utf8");
  }
  throw Error("No rewrite for "+path);
}
const base = "https://marketvendortoolkit.com";
const sitemap = readFileSync("dist/sitemap.xml","utf8");
const paths = ["/", "/for-bakers", ...catalog.map(tool=>"/welcome"+tool.path)];
for (const path of paths) {
  const html = response(path);
  assert.ok(html.includes('<link rel="canonical" href="'+base+path+'">'),path);
  assert.ok(html.includes('property="og:url" content="'+base+path+'"'),path);
  assert.ok(html.includes('property="og:description"'),path);
  assert.ok(!html.includes("noindex"),path);
  assert.equal(sitemap.split("<loc>"+base+path+"</loc>").length,2,path);
}
assert.equal(response("/welcome"),response("/"));
assert.match(response("/"), /<title>Market Vendor Toolkit \| Tools for Bakers, Farmers &amp; Makers<\/title>/);
assert.match(response("/for-bakers"), /<title>Bake Day Planner for Cottage Bakers \| Market Vendor Toolkit<\/title>/);
assert.match(response("/inventory"), /name="robots" content="noindex"/);
assert.match(response("/pricing"), /name="robots" content="noindex"/);
console.log("Verified public metadata and routing for",paths.length,"canonical URLs, /welcome and private pages.");
