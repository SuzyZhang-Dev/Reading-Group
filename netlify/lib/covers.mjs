// 换封面的共用部分。图片存成 <人>/<序号>-<指纹>.jpg，目录存成 <人>/index：{ "41": {v,c,d,l,q,h,r} }
import { createHash, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";

const TRIES = 5, WAIT = 15 * 60e3; // 同一个地址连错 5 次，锁 15 分钟

export const open = () => getStore({ name: "covers", consistency: "strong" });
export const reply = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export const isSlug = (s) => /^[a-z]{2,20}$/.test(s ?? "");
export const isNumber = (s) => /^[1-9]\d{0,3}$/.test(s ?? "");
export const sha = (x) => createHash("sha256").update(x).digest();

/** 先读再写；中途被别人改过就重来，避免互相覆盖 */
export async function change(store, key, edit) {
  for (let i = 0; i < 8; i++) {
    const old = await store.getWithMetadata(key, { type: "json" });
    const next = edit(old?.data ?? {});
    const { modified } = await store.setJSON(key, next, old ? { onlyIfMatch: old.etag } : { onlyIfNew: true });
    if (modified) return next;
    await new Promise((r) => setTimeout(r, 30 + Math.random() * 120));
  }
  throw new Error("同时修改的人太多");
}

/** 密码对就返回 null，不对就返回要发回去的错误 */
export async function refuse(store, req, ip) {
  // 六个人共用一个密码，写在 Netlify 的环境变量 COVER_PASSWORD 里；不足 8 位当作没有设置
  const password = process.env.COVER_PASSWORD ?? "";
  if (password.length < 8) return reply({ error: "还没有开放修改" }, 403);
  const key = `fails/${sha(ip ?? "").toString("hex").slice(0, 32)}`;
  const fails = await store.get(key, { type: "json" });
  const left = (fails?.until ?? 0) - Date.now();
  if (left > 0) return reply({ error: `输错太多次，请 ${Math.ceil(left / 60e3)} 分钟后再试` }, 429);
  // 密码可能是中文，所以在请求头里用 base64url 传
  const given = Buffer.from((req.headers.get("authorization") ?? "").replace(/^Bearer /, ""), "base64url");
  if (timingSafeEqual(sha(password), sha(given))) {
    if (fails) await store.delete(key);
    return null;
  }
  const now = await change(store, key, (f) => {
    const n = (f.at > Date.now() - WAIT ? f.n : 0) + 1;
    return { n, at: Date.now(), until: n >= TRIES ? Date.now() + WAIT : 0 };
  });
  return now.until ? reply({ error: "输错太多次，请 15 分钟后再试" }, 429) : reply({ error: "密码不对" }, 401);
}

/** 读出 JPEG 的宽高；不是完整的 JPEG 就返回 null */
export function jpegSize(b) {
  if (b.length < 200 || b.readUInt16BE(0) !== 0xffd8 || b.readUInt16BE(b.length - 2) !== 0xffd9) return null;
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

/** 颜色由网页算好传来，这里只放行格式正确的数字 */
export function readColour(text) {
  let x;
  try { x = JSON.parse(text); } catch { return null; }
  const num = (v, a, b) => typeof v === "number" && v >= a && v <= b;
  if (!/^#[0-9a-f]{6}$/.test(x?.c) || ![0, 1].includes(x.d) || !num(x.l, 0, 1.01) || !num(x.q, 0, 0.5) || !num(x.h, 0, 360)) return null;
  return { c: x.c, d: x.d, l: x.l, q: x.q, h: x.h };
}
