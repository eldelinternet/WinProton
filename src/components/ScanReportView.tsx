import {
  EXISTING_CHANGE_LABELS,
  FORMAT_LABELS,
  GRAPHICS_LABELS,
  PROTECTION_LABELS,
  ROLE_LABELS,
  SUGGESTION_LABELS,
} from '../labels'; // Readable names for report values
import type { ExecutableReport, ScanReport } from '../types/scan'; // Shape of the scan result

// CONSTANTS
const BYTES_PER_MEGABYTE = 1024 * 1024;
const BYTES_PER_GIGABYTE = 1024 * 1024 * 1024;

// TYPES
type ScanReportViewProps = {
  report: ScanReport;
};

// FUNCTIONS
// Formats a byte count as gigabytes from 1 GB up, otherwise as megabytes, with one decimal
function formatSize(bytes: number): string {
  if (bytes >= BYTES_PER_GIGABYTE) {
    return `${(bytes / BYTES_PER_GIGABYTE).toFixed(1)} GB`;
  }

  return `${(bytes / BYTES_PER_MEGABYTE).toFixed(1)} MB`;
}

// COMPONENTS
// Name and version text of an executable, when it has them
function VersionLine({ executable }: { executable: ExecutableReport }) {
  const version = executable.version;

  if (!version) {
    return null;
  }

  const parts = [version.productName, version.companyName, version.fileVersion].filter(Boolean);

  if (parts.length === 0) {
    return null;
  }

  return <p className="muted">{parts.join(' · ')}</p>;
}

// Technical details of the main executable, with the size of the whole game folder
function MainExecutable({ executable, report }: { executable: ExecutableReport; report: ScanReport }) {
  return (
    <section className="card">
      <h2>Ejecutable principal</h2>
      <p className="path">{executable.path}</p>
      <VersionLine executable={executable} />

      <dl className="facts">
        <dt>Formato</dt>
        <dd>{FORMAT_LABELS[executable.format]}</dd>

        <dt>Gráficos</dt>
        <dd>
          {executable.graphics.length === 0
            ? 'No detectados'
            : executable.graphics
                .map((usage) => GRAPHICS_LABELS[usage.api] + (usage.source === 'Reference' ? ' (carga dinámica)' : ''))
                .join(', ')}
        </dd>

        <dt>Parche de 4 GB</dt>
        <dd>{executable.format === 'Win32' ? (executable.largeAddressAware ? 'Ya aplicado' : 'No aplicado') : 'No aplica'}</dd>

        <dt>Games for Windows LIVE</dt>
        <dd>{executable.usesGamesForWindowsLive ? 'Sí' : 'No'}</dd>

        <dt>Tamaño</dt>
        <dd>
          {formatSize(report.totalSizeBytes)} ({report.fileCount.toLocaleString('es-MX')} archivos)
        </dd>
      </dl>
    </section>
  );
}

// Recommendations for the main executable
function Suggestions({ report }: ScanReportViewProps) {
  if (report.suggestions.length === 0) {
    return null;
  }

  return (
    <section className="card">
      <h2>Sugerencias</h2>
      <ul className="list">
        {report.suggestions.map((suggestion) => (
          <li key={suggestion.kind} className={suggestion.kind === 'CopyProtection' ? 'warning' : undefined}>
            {SUGGESTION_LABELS[suggestion.kind]}
            {suggestion.alreadyApplied && <span className="badge">Ya aplicado</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

// Changes and protection already present in the folder
function FolderFindings({ report }: ScanReportViewProps) {
  if (report.existingChanges.length === 0 && report.copyProtection.length === 0) {
    return null;
  }

  return (
    <section className="card">
      <h2>Encontrado en la carpeta</h2>
      <ul className="list">
        {report.existingChanges.map((change) => (
          <li key={change.path}>
            {EXISTING_CHANGE_LABELS[change.kind]} <span className="path">{change.path}</span>
          </li>
        ))}
        {report.copyProtection.map((finding) => (
          <li key={finding.path + finding.evidence} className="warning">
            {PROTECTION_LABELS[finding.protection]} <span className="path">{finding.path}</span>{' '}
            <span className="muted">({finding.evidence})</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Every executable found, with its role
function ExecutableTable({ report }: ScanReportViewProps) {
  return (
    <section className="card">
      <h2>Ejecutables ({report.executables.length})</h2>
      <table>
        <thead>
          <tr>
            <th>Archivo</th>
            <th>Tipo</th>
            <th>Formato</th>
            <th>Tamaño</th>
          </tr>
        </thead>
        <tbody>
          {report.executables.map((executable) => (
            <tr key={executable.path} className={executable.path === report.mainExecutable ? 'main' : undefined}>
              <td className="path">{executable.path}</td>
              <td>{ROLE_LABELS[executable.role]}</td>
              <td>{FORMAT_LABELS[executable.format]}</td>
              <td>{formatSize(executable.sizeBytes)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {report.skipped.length > 0 && (
        <details>
          <summary>No se pudieron leer {report.skipped.length} archivos</summary>
          <ul className="list">
            {report.skipped.map((file) => (
              <li key={file.path}>
                <span className="path">{file.path}</span> <span className="muted">{file.reason}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

// ENTRY POINT
// Full scan report of a folder or executable
export function ScanReportView({ report }: ScanReportViewProps) {
  const main = report.executables.find((executable) => executable.path === report.mainExecutable);

  return (
    <div className="report">
      <p className="path root">{report.root}</p>
      {main ? (
        <MainExecutable executable={main} report={report} />
      ) : (
        <section className="card warning">No se encontró un ejecutable de juego en esta carpeta.</section>
      )}
      <Suggestions report={report} />
      <FolderFindings report={report} />
      <ExecutableTable report={report} />
    </div>
  );
}
