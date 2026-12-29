// 读：/api/covers/tuzi 是换过的封面目录，/api/covers/tuzi/41-<指纹>.jpg 是图片。所有人可看
import { isSlug, open, reply } from "../lib/covers.mjs";

export default async (req, { params: { slug, file } }) => {
  if (!isSlug(slug)) return reply({ error: "没有这一页" }, 404);
  if (file === undefined) return reply((await open().get(`${slug}/index`, { type: "json" })) ?? {});
  const img = /^[1-9]\d{0,3}-[0-9a-f]{16}\.jpg$/.test(file) && (await open().get(`${slug}/${file}`, { type: "arrayBuffer" }));
  if (!img) return reply({ error: "没有这张封面" }, 404);
  return new Response(img, {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Netlify-CDN-Cache-Control": "public, max-age=86400", // 换掉的旧图最多在 CDN 上多留一天
    },
  });
};

export const config = { path: ["/api/covers/:slug", "/api/covers/:slug/:file"], method: "GET" };
