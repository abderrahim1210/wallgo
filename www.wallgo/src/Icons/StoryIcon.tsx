import { forwardRef } from 'react';
import type { SVGProps } from 'react';

export interface StoryIconProps extends Omit<SVGProps<SVGSVGElement>, 'ref' | 'width' | 'height'> {
  /** Taille en px (default 24) */
  size?: number | string;
  /** Lon (default currentColor) */
  color?: string;
  /** Ghlada dyal l'trait (default 2) */
  strokeWidth?: number | string;
  /** Ila true, ghlada kat-bqa nfs l'pixels mn ghir ma tbdel size */
  absoluteStrokeWidth?: boolean;
}

/** WallGo "Create Story" icon, nfs l'style dyal lucide-react */
const StoryIcon = forwardRef<SVGSVGElement, StoryIconProps>(
  ({ size = 24, color = 'currentColor', strokeWidth = 2, absoluteStrokeWidth = false, className, children, ...rest }, ref) => (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={absoluteStrokeWidth ? (Number(strokeWidth) * 24) / Number(size) : strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={['lucide', 'lucide-story', className].filter(Boolean).join(' ')}
      {...rest}
    >
      <path d="M14.33 20.69A9 9 0 1 1 20.69 14.33" />
      <path d="M8.5 12h7M12 8.5v7" />
      <path d="M17 16.5l3.2 1.9L17 20.3z" fill={color} strokeWidth={1.2} />
      {children}
    </svg>
  ),
);

StoryIcon.displayName = 'StoryIcon';
export default StoryIcon;