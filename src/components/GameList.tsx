import type { Game } from '../types/library'; // Shape of a registered game

// TYPES
type GameListProps = {
  games: Game[];
  selectedId: number | null;
  onSelect: (game: Game) => void;
};

// ENTRY POINT
// Registered games, one row per game
export function GameList({ games, selectedId, onSelect }: GameListProps) {
  if (games.length === 0) {
    return <p className="muted empty-list">Todavía no hay juegos. Arrastra la carpeta de un juego o su .exe.</p>;
  }

  return (
    <ul className="game-list">
      {games.map((game) => (
        <li key={game.id}>
          <button
            type="button"
            className={game.id === selectedId ? 'game-row selected' : 'game-row'}
            onClick={() => onSelect(game)}
          >
            <span className="game-name">{game.name}</span>
            <span className="path muted">{game.installPath}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
