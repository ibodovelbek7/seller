import React, { useMemo } from 'react';
import { encodeBarcode } from '../utils/barcodeImage';

const QUIET_ZONE = 11;
const MODULE_PX = 2;
const BAR_HEIGHT_PX = 48;

/** Scannable picture of a barcode with its digits below. Stays black on white in dark mode. */
export const BarcodeImage: React.FC<{ value: string }> = ({ value }) => {
  const encoded = useMemo(() => encodeBarcode(value), [value]);
  if (!encoded) return <span className="font-mono text-[11px] break-all">{value}</span>;

  const width = encoded.bits.length + QUIET_ZONE * 2;
  const bars = [...encoded.bits.matchAll(/1+/g)]
    .map((bar) => `M${bar.index + QUIET_ZONE} 0h${bar[0].length}v1h-${bar[0].length}z`)
    .join('');

  return (
    <div className="rounded-xl bg-white border border-surface-container/70 dark:border-slate-700 py-2 flex flex-col items-center gap-1">
      <svg
        role="img"
        aria-label={`Shtrix-kod ${value}`}
        viewBox={`0 0 ${width} 1`}
        width={width * MODULE_PX}
        height={BAR_HEIGHT_PX}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className="max-w-full"
      >
        <path d={bars} fill="#000" />
      </svg>
      <span className="px-2 font-mono text-xs tracking-widest text-black break-all text-center">
        {value}
      </span>
    </div>
  );
};
