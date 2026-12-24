import React, { useEffect, useRef } from 'react';
import { startSnow } from '../snow/engine';

const Snowfall: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => (canvasRef.current ? startSnow(canvasRef.current) : undefined), []);
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed top-0 left-0 w-full h-full pointer-events-none z-50"
    />
  );
};

export default Snowfall;
