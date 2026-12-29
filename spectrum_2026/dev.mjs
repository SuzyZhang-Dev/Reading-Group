// 在本地试整个主站，包括换封面：node spectrum_2026/dev.mjs，再打开 http://127.0.0.1:8931/spectrum_2026/
// 用的是线上同一份函数代码；封面存在 people/.本地测试/，不会碰到线上。测试密码第一次运行时生成，见 people/.本地测试/密码.txt
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { BlobsServer } from "@netlify/blobs/server";

const here = fileURLToPath(new URL(".", import.meta.url)), docs = join(here, "../docs"), port = Number(process.env.PORT ?? 8931);
const box = join(here, "people/.本地测试"), list = join(box, "密码.txt");
mkdirSync(box, { recursive: true });
if (!existsSync(list)) writeFileSync(list, randomBytes(6).toString("hex") + "\n", { mode: 0o600 });
process.env.COVER_PASSWORD = readFileSync(list, "utf8").trim();

const token = randomBytes(16).toString("hex"), blobs = await new BlobsServer({ directory: join(box, "blobs"), token }).start();
const url = `http://127.0.0.1:${blobs.port}`;
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL: url, uncachedEdgeURL: url, siteID: "local", token })).toString("base64");
const fns = await Promise.all(["covers", "cover-edit"].map((f) => import(`../netlify/functions/${f}.mjs`)));

const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg" };
let turn = Promise.resolve(); // 本地的存储服务不防并发，所以修改一个一个来；线上不需要
createServer(async (q, s) => {
  try {
    const u = new URL(q.url, `http://${q.headers.host}`), api = u.pathname.match(/^\/api\/covers\/([^/]+)(?:\/([^/]+))?$/);
    if (api) {
      const f = fns.find((f) => [f.config.method].flat().includes(q.method));
      if (!f) return s.writeHead(405).end();
      const body = []; for await (const c of q) body.push(c);
      const req = new Request(u, { method: q.method, headers: q.headers, body: body.length ? Buffer.concat(body) : undefined });
      const run = () => f.default(req, { params: { slug: api[1], file: api[2] }, ip: q.socket.remoteAddress });
      const r = await (q.method === "GET" ? run() : (turn = turn.then(run, run)));
      return s.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
    }
    let p = normalize(join(docs, decodeURIComponent(u.pathname)));
    if (!p.startsWith(docs)) return s.writeHead(403).end();
    if (p.endsWith("/")) p += "index.html";
    const data = await readFile(p);
    s.writeHead(200, { "Content-Type": TYPE[extname(p)] ?? "application/octet-stream", "Cache-Control": "no-cache" }).end(data);
  } catch (e) {
    const gone = ["ENOENT", "EISDIR"].includes(e.code); if (!gone) console.error(e);
    s.writeHead(gone ? 404 : 500).end();
  }
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/spectrum_2026/`));
