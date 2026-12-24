import React, { useEffect, useRef } from 'react';
import { registerLedge } from './engine';

interface SnowCapProps {
  maxDepth?: number;
  initial?: number;
  perLetter?: boolean;
  flat?: boolean;
}

// 放进任何 position: relative 的单行文字元素里，雪就会积在它的文字上沿
const SnowCap: React.FC<SnowCapProps> = ({ maxDepth = 5, initial = 0.6, perLetter = false, flat = false }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas?.parentElement) return;
    return registerLedge(canvas.parentElement, canvas, { maxDepth, initial, perLetter, flat });
  }, [maxDepth, initial, perLetter, flat]);
  return <canvas ref={ref} aria-hidden="true" className="absolute pointer-events-none max-w-none z-20" />;
};

export default SnowCap;
