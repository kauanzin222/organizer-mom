import type { GroupIconToken } from '@shared/types';
import { GROUP_ICON_DEFINITIONS } from '@renderer/styles/group-icons';

export interface GroupIconProps {
  icon: GroupIconToken;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function GroupIcon({ icon, size = 18, strokeWidth = 1.8, className }: GroupIconProps) {
  const definition = GROUP_ICON_DEFINITIONS[icon];

  return (
    <svg
      width={size}
      height={size}
      viewBox={definition.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {definition.rects?.map((rect, index) => (
        <rect
          key={`rect-${index}`}
          x={rect.x}
          y={rect.y}
          width={rect.width}
          height={rect.height}
          rx={rect.rx}
        />
      ))}
      {definition.paths.map((d, index) => (
        <path key={`path-${index}`} d={d} />
      ))}
      {definition.circles?.map((circle, index) => (
        <circle
          key={`circle-${index}`}
          cx={circle.cx}
          cy={circle.cy}
          r={circle.r}
          fill={circle.fill ? 'currentColor' : 'none'}
        />
      ))}
    </svg>
  );
}
