import { useEffect, useState } from 'react'; // Current time and the update timer

// CONSTANTS
const LOCALE = 'es-MX';
const UPDATE_INTERVAL_MS = 15_000; // Minutes are shown, so a few updates per minute are enough

// ENTRY POINT
// Date and time in the top corner
export function Clock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), UPDATE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="clock">
      <span>{now.toLocaleDateString(LOCALE, { day: 'numeric', month: 'numeric' })}</span>
      <span>{now.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' })}</span>
    </div>
  );
}
