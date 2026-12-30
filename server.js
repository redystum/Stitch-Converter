import { file } from "bun";
import { join } from "node:path";

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3003;

// Only these files are public. Anything else in the folder (.git, this file...) is a 404.
const PUBLIC_FILES = new Set([
  "index.html",
  "style.css",
  "core.js",
  "app.js",
  "favicon.ico",
  "logo.png",
  "sample_chart.jpg",
]);

const server = Bun.serve({
  port: PORT,
  fetch(req) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const name = new URL(req.url).pathname.slice(1) || "index.html";
    if (!PUBLIC_FILES.has(name)) {
      return new Response("Not found", { status: 404 });
    }

    return new Response(file(join(import.meta.dir, name)), {
      headers: { "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" },
    });
  },
});

console.log(`Server running at http://localhost:${server.port}`);
