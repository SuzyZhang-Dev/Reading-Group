// 改：POST /api/covers/tuzi 只核对密码；PUT /api/covers/tuzi/41 换封面；DELETE 恢复原来的封面
import { change, isNumber, isSlug, jpegSize, open, readColour, refuse, reply, sha } from "../lib/covers.mjs";

const MAX = 1024 * 1024;

export default async (req, { params: { slug, file: n }, ip }) => {
  if (!isSlug(slug) || (n !== undefined && !isNumber(n))) return reply({ error: "没有这一页" }, 404);
  const store = open();
  const no = await refuse(store, req, ip);
  if (no) return no;
  if (req.method === "POST" && n === undefined) return reply({ ok: true });
  if (n === undefined || req.method === "POST") return reply({ error: "不支持这个操作" }, 405);

  let entry = null;
  if (req.method === "PUT") {
    if (Number(req.headers.get("content-length")) > MAX) return reply({ error: "图片太大" }, 413);
    const img = Buffer.from(await req.arrayBuffer());
    if (img.length > MAX) return reply({ error: "图片太大" }, 413);
    const size = jpegSize(img), colour = readColour(req.headers.get("x-cover") ?? "");
    if (!size || !colour || size.w < 60 || size.w > 1600) return reply({ error: "这张图不能用" }, 400);
    const r = Math.round((size.h / size.w) * 1000) / 1000;
    if (r < 0.9 || r > 2.2) return reply({ error: "封面太扁或太长" }, 400);
    entry = { v: sha(img).toString("hex").slice(0, 16), ...colour, r };
    await store.set(`${slug}/${n}-${entry.v}.jpg`, new Blob([img]));
  }
  let old;
  await change(store, `${slug}/index`, ({ [n]: was, ...rest }) => {
    old = was;
    return entry ? { ...rest, [n]: entry } : rest;
  });
  if (old && old.v !== entry?.v) await store.delete(`${slug}/${n}-${old.v}.jpg`);
  return reply(entry ?? {});
};

export const config = {
  path: ["/api/covers/:slug", "/api/covers/:slug/:file"],
  method: ["POST", "PUT", "DELETE"],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
