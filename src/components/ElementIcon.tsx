import { memo } from 'react';
import type { ElementDef } from '../game/data/types';
import { iconDataUrl } from '../game/art/renderIcon';

interface Props {
  element: ElementDef;
  size?: number;
  hidden?: boolean;
  className?: string;
}

/** Element illustration as an <img>, so each SVG keeps its own gradient IDs. */
export const ElementIcon = memo(function ElementIcon({ element, size = 48, hidden = false, className = '' }: Props) {
  return (
    <img
      src={iconDataUrl(element, { hidden, size: Math.max(100, size * 2) })}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`pointer-events-none select-none ${className}`}
    />
  );
});
