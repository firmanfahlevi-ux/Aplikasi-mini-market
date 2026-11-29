import React from 'react';
import { buildBarcodeBars } from '../utils/format';

interface BarcodeSvgProps {
  code: string;
  className?: string;
}

export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({ code, className = 'w-full h-11' }) => {
  const bars = buildBarcodeBars(code);
  const last = bars[bars.length - 1];
  const width = Math.max(85, (last ? last.x + last.w : 80) + 4);

  return (
    <svg viewBox={`0 0 ${width} 50`} className={className} aria-label={`Barcode ${code}`}>
      {bars.map((bar, idx) => (
        <rect key={idx} x={bar.x} y={2} width={bar.w} height={46} fill="#0f172a" />
      ))}
    </svg>
  );
};
