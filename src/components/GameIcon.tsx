import type { GameIcon as GameIconData } from '../types/icons'; // Shape of an extracted icon
import { GameTile } from './GameTile'; // Initials fallback

// CONSTANTS
const CRISP_UPSCALE_LIMIT = 64; // Icons smaller than this are scaled with hard pixels instead of blur

// TYPES
type GameIconProps = {
  name: string;
  icon: GameIconData | null | undefined; // undefined while loading, null when the executable has none
  size: number;
};

// ENTRY POINT
// The executable's own icon, or the initials tile when there is none
export function GameIcon({ name, icon, size }: GameIconProps) {
  if (!icon) {
    return <GameTile name={name} size={size} />;
  }

  const isSmall = icon.width < CRISP_UPSCALE_LIMIT && size > icon.width;

  return (
    <img
      className="game-icon"
      src={icon.dataUrl}
      alt=""
      width={size}
      height={size}
      style={{ imageRendering: isSmall ? 'pixelated' : 'auto' }}
    />
  );
}
