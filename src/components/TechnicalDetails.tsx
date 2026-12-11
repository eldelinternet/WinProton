import { CaretDown } from '@phosphor-icons/react'; // Expand indicator

import { formatSize } from '../format'; // Readable sizes
import { EXISTING_CHANGE_LABELS, FORMAT_LABELS, PROTECTION_LABELS, ROLE_LABELS } from '../labels'; // Readable names for report values
import type { ExecutableReport, ScanReport } from '../types/scan'; // Shape of the scan result

// TYPES
type TechnicalDetailsProps = {
  report: ScanReport;
};

// COMPONENTS
// Facts about the main executable
function MainExecutableFacts({ executable }: { executable: ExecutableReport }) {
  const version = executable.version;
  const versionText = [version?.productName, version?.companyName, version?.fileVersion].filter(Boolean).join(' · ');

  return (
    <section>
      <h3>Ejecutable principal</h3>
      <dl className="facts">
        <dt>Archivo</dt>
        <dd className="path">{executable.path}</dd>

        {versionText && (
          <>
            <dt>Versión</dt>
            <dd>{versionText}</dd>
          </>
        )}

        <dt>Parche de 4 GB</dt>
        <dd>
          {executable.format === 'Win32' ? (executable.largeAddressAware ? 'Ya aplicado' : 'No aplicado') : 'No aplica'}
        </dd>

        <dt>Games for Windows LIVE</dt>
        <dd>{executable.usesGamesForWindowsLive ? 'Sí' : 'No'}</dd>
      </dl>
    </section>
  );
}

// Changes and protection already present in the folder
function FolderFindings({ report }: TechnicalDetailsProps) {
  if (report.existingChanges.length === 0 && report.copyProtection.length === 0) {
    return null;
  }

  return (
    <section>
      <h3>Encontrado en la carpeta</h3>
      <ul className="plain-list">
        {report.existingChanges.map((change) => (
          <li key={change.path}>
            {EXISTING_CHANGE_LABELS[change.kind]} · <span className="path">{change.path}</span>
          </li>
        ))}
        {report.copyProtection.map((finding) => (
          <li key={finding.path + finding.evidence}>
            {PROTECTION_LABELS[finding.protection]} · <span className="path">{finding.path}</span>{' '}
            <span className="muted">({finding.evidence})</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Every executable found, with its role
function ExecutableTable({ report }: TechnicalDetailsProps) {
  return (
    <section>
      <h3>Ejecutables ({report.executables.length})</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">Archivo</th>
            <th scope="col">Tipo</th>
            <th scope="col">Formato</th>
            <th scope="col">Tamaño</th>
          </tr>
        </thead>
        <tbody>
          {report.executables.map((executable) => (
            <tr key={executable.path}>
              <td>
                <span className="path">{executable.path}</span>
                {executable.path === report.mainExecutable && <span className="main-tag">Principal</span>}
              </td>
              <td>{ROLE_LABELS[executable.role]}</td>
              <td>{FORMAT_LABELS[executable.format]}</td>
              <td className="number">{formatSize(executable.sizeBytes)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {report.skipped.length > 0 && (
        <p className="muted">
          No se pudieron leer {report.skipped.length} archivos: {report.skipped.map((file) => file.path).join(', ')}
        </p>
      )}
    </section>
  );
}

// ENTRY POINT
// Technical scan report, collapsed until the user asks for it
export function TechnicalDetails({ report }: TechnicalDetailsProps) {
  const main = report.executables.find((executable) => executable.path === report.mainExecutable);

  return (
    <details className="details">
      <summary>
        Detalles técnicos
        <CaretDown className="caret" size={18} weight="bold" aria-hidden="true" />
      </summary>
      <div className="details-body">
        {main && <MainExecutableFacts executable={main} />}
        <FolderFindings report={report} />
        <ExecutableTable report={report} />
      </div>
    </details>
  );
}
