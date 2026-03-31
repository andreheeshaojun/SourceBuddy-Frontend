/** Format £ value: e.g. 12500 → "£12.5M", 1200 → "£1.2M", 450 → "£450k" */
export function formatCurrency(value: number | undefined, unit: '£000s' | '£M' = '£000s'): string {
  if (value === undefined || value === null) return '—';
  const v = unit === '£000s' ? value : value * 1000;
  // value is in £000s
  if (Math.abs(v) >= 1_000_000) return `£${(v / 1_000_000).toFixed(1)}B`;
  if (Math.abs(v) >= 1_000) return `£${(v / 1_000).toFixed(1)}M`;
  return `£${v.toFixed(0)}k`;
}

/** Format percentage: 12.5 → "12.5%" */
export function formatPct(value: number | undefined, dp = 1): string {
  if (value === undefined || value === null) return '—';
  return `${value.toFixed(dp)}%`;
}

/** Format multiplier: 2.3 → "2.3x" */
export function formatMultiple(value: number | undefined, dp = 1): string {
  if (value === undefined || value === null) return '—';
  return `${value.toFixed(dp)}x`;
}

/** Format number with commas */
export function formatNumber(value: number | undefined): string {
  if (value === undefined || value === null) return '—';
  return value.toLocaleString('en-GB');
}

/** Days since a date string */
export function daysSince(dateStr: string): number {
  const now = new Date();
  const d = new Date(dateStr);
  return Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
}

/** Format date: "12 Mar 2024" */
export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Relative date: "3 days ago", "2 months ago" */
export function formatRelativeDate(dateStr: string): string {
  const days = daysSince(dateStr);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return `${Math.floor(days / 365)} years ago`;
}
