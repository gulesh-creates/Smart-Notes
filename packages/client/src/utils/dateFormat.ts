/**
 * Unified UI date/time formatting helpers matching Smart Notes Obsidian Forest design system.
 */
export function formatShortDate(timestamp: number | undefined | null): string {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function formatShortDateTime(timestamp: number | undefined | null): string {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const datePart = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  return `${datePart} · ${timePart}`;
}
