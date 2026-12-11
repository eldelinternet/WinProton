// CONSTANTS
const BYTES_PER_MEGABYTE = 1024 * 1024;
const BYTES_PER_GIGABYTE = 1024 * 1024 * 1024;
const LOCALE = 'es-MX';

// FUNCTIONS
// Formats a byte count as gigabytes from 1 GB up, otherwise as megabytes, with one decimal
export function formatSize(bytes: number): string {
  if (bytes >= BYTES_PER_GIGABYTE) {
    return `${(bytes / BYTES_PER_GIGABYTE).toFixed(1)} GB`;
  }

  return `${(bytes / BYTES_PER_MEGABYTE).toFixed(1)} MB`;
}

// Formats a count with thousands separators
export function formatCount(count: number): string {
  return count.toLocaleString(LOCALE);
}
