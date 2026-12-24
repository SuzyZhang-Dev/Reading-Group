import React from 'react';
import { ReadingRecord } from '../types';
import SnowCap from '../snow/SnowCap';

// 树干旁边的小礼盒，点开是一篇书评。按钮比图形大一圈，手机上好点
const TreeGift: React.FC<{ record: ReadingRecord; onClick: () => void }> = ({ record, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title={`${record.member}: ${record.bookTitle}`}
    aria-label={`树下的礼盒：${record.bookTitle}`}
    className="tree-gift absolute left-full -bottom-2 w-[76px] h-[62px]"
  >
    <span className="absolute left-3 bottom-2 w-[52px] h-[42px]">
      <svg viewBox="0 0 52 42" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
        <rect x="3" y="19" width="46" height="23" rx="2" fill="var(--box)" />
        <rect x="23" y="19" width="6" height="23" fill="var(--box-ribbon)" />
        <path d="M26 11 C20 1 11 5 15.5 10 C18 12.5 22.5 12 26 11 C29.5 12 34 12.5 36.5 10 C41 5 32 1 26 11Z" fill="none" stroke="var(--box-ribbon)" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="0" y="11" width="52" height="9" rx="2" fill="var(--box-lid)" />
        <rect x="23" y="11" width="6" height="9" fill="var(--box-ribbon)" />
      </svg>
      {/* 盒盖上的积雪，和书名上的一样可以拂掉 */}
      <span className="absolute left-0 top-[11px] w-full h-[9px]">
        <SnowCap maxDepth={4} initial={0.8} flat />
      </span>
    </span>
  </button>
);

export default TreeGift;
