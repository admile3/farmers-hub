import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import catalog from "./src/catalog.mjs";

const base = "https://marketvendortoolkit.com";
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const baker = {
  path: "/for-bakers",
  title: "Bake Day Planner for Cottage Bakers",
  description: "Follow a sourdough batch from recipe and pantry checks to an oven schedule, finished loaves and Saturday pickups at home, a stand or the market.",
};
function metadata(tool) {
  const url = base + (tool === baker ? baker.path : tool ? "/welcome" + tool.path : "/");
  const title = tool
    ? escape(tool.title) + " | Market Vendor Toolkit"
    : escape("Market Vendor Toolkit | Tools for Bakers, Farmers & Makers");
  const description = tool
    ? escape(tool.description)
    : "Plan bake days, harvests and production batches. Manage pickup orders, farmstand stock and sales in one workspace.";
  return `<title>${title}</title>
    <meta name="description" content="${description}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Market Vendor Toolkit">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${base}/share.jpg">
    <meta property="og:image:alt" content="Market Vendor Toolkit sales trend with sample data">
    <meta name="twitter:card" content="summary_large_image">
    ${
      tool
        ? ""
        : '<script type="application/ld+json">' +
          JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "Market Vendor Toolkit",
            url,
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web browser",
            offers: ["Basic", "Growth", "Pro"].map((name, i) => ({
              "@type": "Offer",
              name: name + " monthly",
              priceCurrency: "USD",
              price: (i + 1) * 5,
            })),
          }) +
          "</script>"
    }`;
}
function publicPages() {
  return {
    name: "toolkit-public-pages",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const index = bundle["index.html"];
      const shell = index.source;
      const title = "<title>Market Vendor Toolkit</title>";
      if (!shell.includes(title)) throw Error("Missing page title");
      const emit = (fileName, source) =>
        this.emitFile({ type: "asset", fileName, source });
      emit(
        "workspace.html",
        shell.replace(title, title + '<meta name="robots" content="noindex">'),
      );
      index.source = shell.replace(title, metadata());
      for (const tool of catalog)
        emit(
          "welcome" + tool.path + ".html",
          shell.replace(title, metadata(tool)),
        );
      emit("for-bakers.html", shell.replace(title, metadata(baker)));
      const paths = ["/", baker.path, ...catalog.map((t) => "/welcome" + t.path)];
      emit(
        "sitemap.xml",
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          paths
            .map((p) => "<url><loc>" + base + p + "</loc></url>")
            .join("\n") +
          "</urlset>",
      );
      emit(
        "robots.txt",
        "User-agent: *\nDisallow: /api/\nDisallow: /__/\nSitemap: " +
          base +
          "/sitemap.xml\n",
      );
    },
  };
}
export default defineConfig({ plugins: [react(), publicPages()] });
