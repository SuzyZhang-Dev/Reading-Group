import React, { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { COLORS } from '../constants';
import { retintSnow } from '../snow/engine';

// 配色取值在 index.css；上次的选择在 index.html 的 <head> 里恢复，避免打开时闪一下
const ThemeToggle: React.FC = () => {
  const [light, setLight] = useState(document.documentElement.dataset.theme === 'light');

  const toggle = () => {
    const next = !light;
    if (next) document.documentElement.dataset.theme = 'light';
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem('kuusi-theme', next ? 'light' : 'dark');
    } catch {
      // 浏览器不让存就只在本次有效
    }
    retintSnow();
    setLight(next);
  };

  const label = light ? '切换到墨绿夜晚' : '切换到浅色雪地';
  return (
    <button
      onClick={toggle}
      aria-label={label}
      title={label}
      className="fixed top-6 left-6 z-[60] p-3 rounded-full shadow-lg transition-transform hover:scale-110 active:scale-95"
      style={{ backgroundColor: COLORS.poinsettaRed, color: COLORS.candle }}
    >
      {light ? <Moon className="w-6 h-6" /> : <Sun className="w-6 h-6" />}
    </button>
  );
};

export default ThemeToggle;
