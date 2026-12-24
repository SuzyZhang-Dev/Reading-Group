import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { COLORS } from '../constants';
import { GiftBook } from '../gifts';

const MAX_TITLE = 20; // 再长的书名显示省略号
const GAP = 1.1; // 同一行两本书之间的间隔（字宽）

// 估算宽度：汉字算 1，西文约 0.55
const widthOf = (s: string) => [...s].reduce((n, ch) => n + (ch.charCodeAt(0) < 0x2000 ? 0.55 : 1), 0);

const shorten = (s: string, max: number) => {
  if (widthOf(s) <= max) return s;
  let out = '';
  for (const ch of s) {
    if (widthOf(out + ch) > max - 1) break;
    out += ch;
  }
  return `${out.trim()}…`;
};

interface Item extends GiftBook { label: string; w: number }

// 第 r 行（共 count 行）应有的宽度。书多时分成几层，像真的冷杉那样一层层张开
function targetWidth(r: number, count: number, tiers: number, peak: number) {
  const pos = ((r + 0.5) / count) * tiers;
  const tier = Math.min(tiers - 1, Math.floor(pos));
  const from = tier === 0 ? 0.08 : 0.42 + 0.08 * tier;
  const to = tiers === 1 ? 1 : 0.7 + (0.3 * tier) / (tiers - 1);
  return peak * (from + (to - from) * (pos - tier));
}

// 书少时一行一本；书多时每行挑几本，尽量拼到该行应有的宽度
function layout(books: GiftBook[], maxWidth: number): Item[][] {
  const items = books
    .map((b) => {
      const label = shorten(b.t, Math.min(MAX_TITLE, maxWidth));
      return { ...b, label, w: widthOf(label) };
    })
    .sort((a, b) => a.w - b.w);
  if (items.length <= 10) return items.map((i) => [i]);

  const total = items.reduce((n, i) => n + i.w + GAP, 0);
  const widest = items[items.length - 1].w;
  const peak = Math.min(maxWidth, Math.max(widest, Math.sqrt(total * 2.7)));
  const tiers = Math.max(1, Math.min(4, Math.round(total / peak / 9)));

  let best: Item[][] = [];
  let bestScore = Infinity;
  const guess = total / (peak * (tiers === 1 ? 0.54 : 0.68));
  for (let count = Math.max(4, Math.floor(guess * 0.7)); count <= guess * 1.5 + 2; count++) {
    const pool = [...items];
    const rows: Item[][] = [];
    let score = 0;
    while (pool.length) {
      const target = targetWidth(Math.min(rows.length, count - 1), count, tiers, peak);
      const row: Item[] = [];
      let w = -GAP;
      for (;;) {
        // 放得下的里面挑最长的；第一本实在放不下就用最短的
        let k = pool.length - 1;
        while (k >= 0 && w + GAP + pool[k].w > target + 0.6) k--;
        if (k < 0) {
          if (row.length) break;
          k = 0;
        }
        w += GAP + pool[k].w;
        row.push(...pool.splice(k, 1));
        if (!pool.length) break;
      }
      score += Math.abs(w - target) * (pool.length ? 1 : 4);
      rows.push(row);
    }
    score = score / rows.length + Math.abs(rows.length - count);
    if (score < bestScore) { bestScore = score; best = rows; }
  }
  return best;
}

const BookTree: React.FC<{ books: GiftBook[] }> = ({ books }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const fontSize = width < 340 ? (books.length > 40 ? 10.5 : 12) : books.length > 80 ? 11 : books.length > 40 ? 12 : 14;

  useLayoutEffect(() => {
    const measure = () => setWidth(ref.current?.clientWidth ?? 0);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const rows = useMemo(
    () => (width ? layout(books, Math.min(42, (width / fontSize) * 0.96)) : []),
    [books, width, fontSize],
  );

  return (
    <div ref={ref} className="flex flex-col items-center w-full" style={{ fontSize, color: COLORS.bookText }}>
      <Star
        className="gift-pop w-8 h-8 mb-3 fill-current"
        style={{ color: COLORS.candleGlow, filter: `drop-shadow(0 0 10px ${COLORS.candleGlow})` }}
      />
      {rows.map((row, r) => (
        <div
          key={r}
          className="gift-row flex justify-center whitespace-nowrap font-chinese"
          style={{ gap: `${GAP}em`, lineHeight: 1.75, animationDelay: `${0.25 + (r / rows.length) * 1.2}s` }}
        >
          {row.map((b, i) => (
            <span
              key={i}
              title={b.t}
              style={b.tree ? { color: COLORS.candleGlow, fontWeight: 700 } : { opacity: 0.85 }}
            >
              {b.label}
            </span>
          ))}
        </div>
      ))}
      <div
        className="w-7 h-8 mt-2 rounded-b"
        style={{ background: `linear-gradient(to bottom, ${COLORS.rusticWood}, ${COLORS.warmWood})` }}
      />
    </div>
  );
};

export default BookTree;
