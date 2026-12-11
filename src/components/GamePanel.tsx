import type { Icon } from '@phosphor-icons/react'; // Type of a Phosphor icon component
import {
  CheckCircle,
  CircleNotch,
  ClockCounterClockwise,
  Info,
  Lightning,
  LinkBreak,
  Memory,
  MonitorPlay,
  Play,
  Prohibit,
  ShieldWarning,
  Trash,
} from '@phosphor-icons/react'; // Icons for status, fixes and actions

import { formatCount, formatSize } from '../format'; // Readable sizes and counts
import { deriveStatus } from '../gameStatus'; // Status chip from the scan
import type { StatusTone } from '../gameStatus'; // Visual tone of a status
import { FORMAT_LABELS, GRAPHICS_LABELS, SUGGESTION_TEXTS } from '../labels'; // Readable names
import type { GameIcon as GameIconData } from '../types/icons'; // Shape of an extracted icon
import type { Game } from '../types/library'; // Shape of a registered game
import type { ExecutableReport, ScanReport, SuggestionKind } from '../types/scan'; // Shape of the scan result
import { GameIcon } from './GameIcon'; // Executable icon or initials
import { TechnicalDetails } from './TechnicalDetails'; // Collapsed technical report

// CONSTANTS
const SUGGESTION_ICONS: Record<SuggestionKind, Icon> = {
  Dxvk: Lightning,
  DgVoodoo2: MonitorPlay,
  WineVdm: ClockCounterClockwise,
  XLiveLess: LinkBreak,
  LargeAddressAware: Memory,
  OutOfScope: Prohibit,
  CopyProtection: ShieldWarning,
};

const STATUS_ICONS: Record<StatusTone, Icon> = {
  ready: CheckCircle,
  warning: Info,
  blocked: ShieldWarning,
  neutral: Info,
};

// TYPES
type GamePanelProps = {
  game: Game;
  icon: GameIconData | null | undefined;
  report: ScanReport | null; // null while the scan runs
  onRemove: () => void;
};

// FUNCTIONS
// Graphics APIs of the main executable in one line
function graphicsText(executable: ExecutableReport): string {
  if (executable.graphics.length === 0) {
    return 'No detectados';
  }

  return executable.graphics
    .map((usage) => GRAPHICS_LABELS[usage.api] + (usage.source === 'Reference' ? ' (carga dinámica)' : ''))
    .join(', ');
}

// COMPONENTS
// Status of the game as a chip with an icon, so it never relies on color alone
function StatusChip({ report }: { report: ScanReport }) {
  const status = deriveStatus(report);
  const StatusIcon = STATUS_ICONS[status.tone];

  return (
    <span className={`chip ${status.tone}`}>
      <StatusIcon size={16} weight="fill" aria-hidden="true" />
      {status.label}
    </span>
  );
}

// What WinProton will apply when launching, or what blocks the game
function Fixes({ report }: { report: ScanReport }) {
  if (report.suggestions.length === 0) {
    return null;
  }

  return (
    <section className="panel-section">
      <h3>Al jugar, WinProton aplicará</h3>
      <ul className="row-list">
        {report.suggestions.map((suggestion) => {
          const SuggestionIcon = SUGGESTION_ICONS[suggestion.kind];
          const text = SUGGESTION_TEXTS[suggestion.kind];
          const isBlocking = suggestion.kind === 'CopyProtection' || suggestion.kind === 'OutOfScope';

          return (
            <li key={suggestion.kind} className={isBlocking ? 'fix-row blocked' : 'fix-row'}>
              <SuggestionIcon className="fix-icon" size={24} weight="light" aria-hidden="true" />
              <div className="fix-text">
                <strong>
                  {text.title}
                  {suggestion.alreadyApplied && <span className="tag">Ya aplicado</span>}
                </strong>
                <p className="muted">{text.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Key facts as label and value rows
function Information({ game, report }: { game: Game; report: ScanReport }) {
  const main = report.executables.find((executable) => executable.path === report.mainExecutable);

  return (
    <section className="panel-section">
      <h3>Información</h3>
      <dl className="info-rows">
        {main && (
          <>
            <div>
              <dt>Formato</dt>
              <dd>{FORMAT_LABELS[main.format]}</dd>
            </div>
            <div>
              <dt>Gráficos</dt>
              <dd>{graphicsText(main)}</dd>
            </div>
          </>
        )}
        <div>
          <dt>Carpeta</dt>
          <dd className="path">{game.installPath}</dd>
        </div>
      </dl>
    </section>
  );
}

// ENTRY POINT
// Information panel of the selected game
export function GamePanel({ game, icon, report, onRemove }: GamePanelProps) {
  return (
    <aside className="side-panel" aria-label={`Información de ${game.name}`}>
      <header className="panel-header">
        <GameIcon name={game.name} icon={icon} size={88} />
        <div className="panel-title">
          <h2>{game.name}</h2>
          {report ? (
            <>
              <p className="muted">
                {formatSize(report.totalSizeBytes)} · {formatCount(report.fileCount)} archivos
              </p>
              <StatusChip report={report} />
            </>
          ) : (
            <p className="muted loading-line">
              <CircleNotch className="spin" size={18} aria-hidden="true" /> Analizando…
            </p>
          )}
        </div>
      </header>

      <div className="play-block">
        <button type="button" className="button-play" disabled aria-describedby="play-note">
          <Play size={20} weight="fill" aria-hidden="true" />
          Jugar
        </button>
        <p id="play-note" className="muted hint">
          Disponible en la siguiente etapa
        </p>
      </div>

      {report && (
        <>
          <Fixes report={report} />
          <Information game={game} report={report} />
          <TechnicalDetails report={report} />
        </>
      )}

      <footer className="panel-footer">
        <button type="button" className="button-ghost danger" onClick={onRemove}>
          <Trash size={18} aria-hidden="true" />
          Quitar de la biblioteca
        </button>
      </footer>
    </aside>
  );
}
