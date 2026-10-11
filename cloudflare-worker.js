/**
 * Cloudflare Worker for liuxuechi.com
 * Proxies the GitHub Pages project site without following the custom-domain redirect loop.
 *
 * Deploy in Cloudflare Dashboard → Workers → Edit code → paste → Save and Deploy
 * Then: Workers Routes → liuxuechi.com/* and www.liuxuechi.com/* → this worker
 *
 * Or after DNS points to GitHub A records, DELETE the Worker route (preferred).
 */
const ORIGIN = "https://maddiezxr-cell.github.io";
const BASE = "/Maddie-";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    let path = url.pathname;
    if (path === "/") path = "/index.html";

    const upstreamUrl = ORIGIN + BASE + path + url.search;
    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers: request.headers,
      redirect: "manual",
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body
    });

    // GitHub may 301 to the custom domain; do not follow that (loop). Re-fetch asset path explicitly.
    if (upstream.status >= 300 && upstream.status < 400) {
      const retry = await fetch(ORIGIN + BASE + path + url.search, {
        redirect: "manual",
        headers: { Accept: request.headers.get("Accept") || "*/*" }
      });
      if (retry.status >= 200 && retry.status < 300) {
        return withCors(retry);
      }
      // Last resort: serve index.html for SPA-like fallback
      const index = await fetch(ORIGIN + BASE + "/index.html", { redirect: "manual" });
      return withCors(index);
    }

    return withCors(upstream);
  }
};

function withCors(res) {
  const headers = new Headers(res.headers);
  headers.set("X-Content-Source", "github-pages-maddie");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
