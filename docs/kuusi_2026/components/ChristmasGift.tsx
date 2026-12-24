import React, { useEffect, useRef, useState } from 'react';
import { COLORS } from '../constants';
import { Gift, giftFor } from '../gifts';
import { UNDER_TREE } from '../underTree';
import BookTree from './BookTree';

const WISHES = {
  always: [
    '几乎每一周都有你。谢谢你，把这一年读成了一棵常青树。',
    '春天、夏天、秋天，又到冬天，你一直都在。圣诞快乐，愿好书也一直陪着你。',
    '谢谢你一周又一周地回来，这片森林因此总是亮着灯。',
  ],
  often: [
    '好多个夜晚，是你点亮了群里的灯。愿新的一年，灯下总有好书。',
    '你带来的书，已经长成一小片树林了。圣诞快乐，慢慢读，慢慢走。',
    '谢谢你把读到的东西带回来给大家。愿你被同样温柔地对待。',
  ],
  sometimes: [
    '你带来的每一本书，都让这片森林更茂密了一点。圣诞快乐！',
    '谢谢你在这一年里停下来，和我们一起读书。愿你常有这样的夜晚。',
    '愿你读过的句子，在需要的时候都会回来找你。圣诞快乐！',
  ],
  gentle: [
    '谢谢你走进这片森林。愿新的一年，有很多好书在等你。',
    '很高兴在今年遇见你。圣诞快乐，我们书里再见。',
    '一本书就是一盏灯。谢谢你带来的光，圣诞快乐！',
  ],
};

const wishFor = (member: string, g: Gift) => {
  const list = g.weeks >= 40 ? WISHES.always : g.weeks >= 20 ? WISHES.often : g.weeks >= 6 ? WISHES.sometimes : WISHES.gentle;
  const n = [...member].reduce((s, ch) => s + ch.codePointAt(0)!, 0);
  return list[n % list.length];
};

// 大家入群时间不同，也不是每本书都会发书评，所以只说「在群里打卡」，不说「读了」
// 只来过几周的人不提周数，免得像在比较
const summaryFor = (g: Gift) => {
  const read = `今年你在群里打卡了 ${g.books.length} 本书，`;
  if (g.weeks < 6) return `${read}都挂在这棵小树上了。`;
  if (g.weeks >= 52) return `${read}52 周，一周都没有落下。`;
  if (g.streak === g.weeks) return `${read}连续 ${g.weeks} 周没有断过。`;
  return `${read}一共 ${g.weeks} 周${g.streak >= 4 ? `，最长连续 ${g.streak} 周` : ''}。`;
};

const GiftBox: React.FC<{ open: boolean }> = ({ open }) => (
  <svg viewBox="0 0 80 84" className={`w-20 h-[84px] overflow-visible ${open ? 'gift-open' : 'gift-idle'}`} aria-hidden="true">
    <rect x="12" y="38" width="56" height="40" rx="4" fill={COLORS.poinsettaRed} />
    <rect x="35" y="38" width="10" height="40" fill="#F3C969" />
    <g className="gift-lid">
      <path d="M40 24 C30 6 14 12 22 22 C26 26 34 25 40 24 C46 25 54 26 58 22 C66 12 50 6 40 24Z" fill="none" stroke="#F3C969" strokeWidth="5" strokeLinejoin="round" />
      <rect x="8" y="25" width="64" height="15" rx="4" fill={COLORS.poinsettaRed} />
      <rect x="8" y="36" width="64" height="4" rx="2" fill="#000" opacity="0.18" />
      <rect x="35" y="25" width="10" height="15" fill="#F3C969" />
    </g>
  </svg>
);

const ChristmasGift: React.FC<{ member: string }> = ({ member }) => {
  const gift = giftFor(member);
  const [stage, setStage] = useState<'closed' | 'opening' | 'open'>('closed');
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stage === 'opening') {
      const t = window.setTimeout(() => setStage('open'), 650);
      return () => clearTimeout(t);
    }
    if (stage === 'open') {
      // 等小树排好、高度定下来再滚过去
      const t = window.setTimeout(() => panel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      return () => clearTimeout(t);
    }
  }, [stage]);

  if (!gift) return null;

  if (stage !== 'open') {
    return (
      <button
        type="button"
        onClick={() => setStage('opening')}
        className="gift-button mt-8 mx-auto flex flex-col items-center gap-3 px-6 pt-4 pb-2 font-chinese"
        style={{ color: COLORS.darkChocolate }}
      >
        <GiftBox open={stage === 'opening'} />
        <span className="text-base font-semibold">有一份给「{member}」的圣诞礼物</span>
        <span className="text-sm opacity-70">点一下拆开</span>
      </button>
    );
  }

  return (
    <div
      ref={panel}
      className="gift-panel mt-8 -mx-4 md:mx-0 rounded-xl px-3 md:px-6 py-8 text-center font-chinese"
      style={{
        color: COLORS.bookText,
        background: `radial-gradient(circle at 50% 35%, ${COLORS.mistletoeShadow} 0%, var(--night-edge) 130%)`,
      }}
    >
      <p className="text-lg font-semibold mb-6" style={{ color: COLORS.candleGlow }}>{member} 的 2026</p>
      <BookTree books={gift.books} />
      {gift.books.some((b) => b.tree) && (
        <p className="mt-4 text-xs opacity-60">{UNDER_TREE.some((r) => r.member === member) ? '亮色的书名，就在这次的圣诞树下' : '亮色的书名，也挂在这次的圣诞树上'}</p>
      )}
      <div className="mt-6 px-2 space-y-2 leading-relaxed">
        <p>你今年在群里打卡的第一本书是《{gift.first.title}》，在第 {gift.first.week} 周。</p>
        <p>{summaryFor(gift)}</p>
        <p className="pt-3" style={{ color: COLORS.candleGlow }}>{wishFor(member, gift)}</p>
      </div>
      <p className="mt-6 text-xs opacity-60">与月言书 · 2026 圣诞</p>
    </div>
  );
};

export default ChristmasGift;
