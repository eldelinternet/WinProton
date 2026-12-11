// TYPES
type ActionPanelProps = {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
  message: string | null; // Last error, if any
};

// ENTRY POINT
// Panel for an action item such as "Agregar juego": what it does and a button to do it
export function ActionPanel({ title, description, actionLabel, onAction, message }: ActionPanelProps) {
  return (
    <aside className="side-panel" aria-label={title}>
      <h2>{title}</h2>
      <p className="muted">{description}</p>
      <button type="button" className="button-primary" onClick={onAction}>
        {actionLabel}
      </button>
      <p className="muted hint">También puedes presionar Enter.</p>
      {message && (
        <p className="error-text" role="alert">
          {message}
        </p>
      )}
    </aside>
  );
}
