import { useEffect, useRef, useState } from 'react';
import type { SVGProps } from 'react';

export interface WallPulseIconProps
  extends Omit<SVGProps<SVGSVGElement>, 'viewBox' | 'fill' | 'stroke'> {
  active?: boolean;
  className?: string;
}

const TILE = 'M-1.84 -7.66Q0 -9.5 1.84 -7.66L7.66 -1.84Q9.5 0 7.66 1.84L1.84 7.66Q0 9.5 -1.84 7.66L-7.66 1.84Q-9.5 0 -7.66 -1.84Z';
const CORE = 'M0 -3.2a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0 -6.4Z';

export default function WallPulseIcon({ active = false, className = '', ...rest }: WallPulseIconProps) {
  const [burst, setBurst] = useState(false);
  const wasActive = useRef(active);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!active) {
      setBurst(false);
    } else if (!wasActive.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setBurst(true);
      timer = setTimeout(() => setBurst(false), 700);
    }
    wasActive.current = active;
    return () => clearTimeout(timer);
  }, [active]);

  return (
    <svg
      width={24}
      height={24}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={[
        'overflow-visible transition-[transform,filter] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none',
        active ? 'scale-105 drop-shadow-[0_0_3px_currentColor]' : 'scale-100',
        className,
      ].join(' ')}
      {...rest}
    >
      <g transform="translate(12 12)">
        <path
          d={`${TILE} ${CORE}`}
          fillRule="evenodd"
          strokeWidth={1.75}
          strokeLinejoin="round"
          className={`stroke-current transition-colors duration-200 ${active ? 'fill-current' : 'fill-transparent'}`}
        />

        {burst && (
          <path d={TILE} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" opacity={0.5}>
            <animateTransform attributeName="transform" type="scale" from="1" to="1.8" dur="0.7s" fill="freeze" />
            <animate attributeName="opacity" from="0.5" to="0" dur="0.7s" fill="freeze" />
          </path>
        )}
      </g>
    </svg>
  );
}