// CONSTANTS
// Background gradient per month, January first: the color changes through the year
const MONTH_GRADIENTS: Array<[string, string]> = [
  ['#5d6670', '#23282e'], // January: silver
  ['#8a7a2c', '#2f2a10'], // February: gold
  ['#4f7a2e', '#1c2c10'], // March: green
  ['#9a5a7c', '#35192a'], // April: pink
  ['#2f7a52', '#0f2c1d'], // May: emerald
  ['#6a4a9a', '#24183a'], // June: purple
  ['#2a7f86', '#0e2c30'], // July: teal
  ['#2f5fa8', '#0f2040'], // August: blue
  ['#5a3f8f', '#1f1535'], // September: violet
  ['#8a6a2a', '#30240e'], // October: amber
  ['#7a5236', '#2a1b12'], // November: brown
  ['#8f2f36', '#2e0f12'], // December: red
];

// ENTRY POINT
// CSS variables for the current month's background
export function monthBackground(date: Date): Record<string, string> {
  const [top, bottom] = MONTH_GRADIENTS[date.getMonth()];

  return { '--bg-top': top, '--bg-bottom': bottom };
}
