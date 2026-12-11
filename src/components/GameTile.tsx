// CONSTANTS
// Aero-style gradients for initials tiles; each game always gets the same one
const TILE_GRADIENTS = [
  'linear-gradient(160deg, #5cc8ff, #0a74c9)',
  'linear-gradient(160deg, #7be08f, #1b8a46)',
  'linear-gradient(160deg, #ffc36b, #d9731a)',
  'linear-gradient(160deg, #b99bff, #5b3fc4)',
  'linear-gradient(160deg, #6fe0d6, #13868a)',
  'linear-gradient(160deg, #ff9aa8, #c4364f)',
];

// TYPES
type GameTileProps = {
  name: string;
  size: number; // Side in pixels
};

// FUNCTIONS
// Takes up to two initials from the words of a name, ignoring numbers and symbols
function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}]/gu, ''))
    .filter((word) => word.length > 0)
    .map((word) => word[0].toUpperCase());

  return letters.slice(0, 2).join('') || '?';
}

// Picks a stable gradient from the characters of the name
function gradientOf(name: string): string {
  let hash = 0;

  for (const character of name) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0; // Unsigned 32-bit rolling hash
  }

  return TILE_GRADIENTS[hash % TILE_GRADIENTS.length];
}

// ENTRY POINT
// Glossy icon with a game's initials, used until cover art exists
export function GameTile({ name, size }: GameTileProps) {
  return (
    <div
      className="game-tile"
      aria-hidden="true"
      style={{ width: size, height: size, background: gradientOf(name), fontSize: size * 0.36 }}
    >
      <span>{initialsOf(name)}</span>
    </div>
  );
}
