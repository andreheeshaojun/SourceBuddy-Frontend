/**
 * Returns a Tailwind text color class based on metric polarity and value.
 * Higher-is-better: green if positive/above threshold, red if negative/below
 * Lower-is-better: green if below threshold, red if above
 */

type ColorClass = 'text-emerald-600' | 'text-amber-600' | 'text-red-600' | 'text-gray-700';

export function getMetricColor(metric: string, value: number | undefined, dataset?: number[]): ColorClass {
  if (value === undefined || value === null) return 'text-gray-700';

  // Specific threshold metrics
  switch (metric) {
    case 'cashConversion':
      return value >= 80 ? 'text-emerald-600' : value >= 50 ? 'text-amber-600' : 'text-red-600';
    case 'ndr':
      return value >= 110 ? 'text-emerald-600' : value >= 100 ? 'text-amber-600' : 'text-red-600';
    case 'gdr':
      return value >= 90 ? 'text-emerald-600' : value >= 80 ? 'text-amber-600' : 'text-red-600';
    case 'ruleOf40':
      return value >= 40 ? 'text-emerald-600' : value >= 25 ? 'text-amber-600' : 'text-red-600';
    case 'costToIncome':
      return value < 50 ? 'text-emerald-600' : value <= 65 ? 'text-amber-600' : 'text-red-600';
    case 'nplRatio':
      return value < 2 ? 'text-emerald-600' : value <= 5 ? 'text-amber-600' : 'text-red-600';
    case 'combinedRatio':
    case 'lossRatio':
      return value < 95 ? 'text-emerald-600' : value <= 100 ? 'text-amber-600' : 'text-red-600';
    // Growth rates: positive = green, negative = red
    case 'revenueGrowth':
    case 'ebitdaGrowth':
    case 'grossProfitGrowth':
    case 'arrGrowth':
    case 'aumGrowth':
    case 'enrolmentGrowth':
    case 'lflGrowth':
      return value > 0 ? 'text-emerald-600' : value < 0 ? 'text-red-600' : 'text-gray-700';
    // FCF: positive = green
    case 'fcf':
      return value > 0 ? 'text-emerald-600' : 'text-red-600';
    // Higher-is-better with quartile shading
    default:
      if (dataset && dataset.length > 3) {
        const sorted = [...dataset].sort((a, b) => a - b);
        const q1 = sorted[Math.floor(sorted.length * 0.25)];
        const q3 = sorted[Math.floor(sorted.length * 0.75)];
        if (value >= q3) return 'text-emerald-600';
        if (value <= q1) return 'text-red-600';
        return 'text-amber-600';
      }
      return 'text-gray-700';
  }
}

export function getMetricBgColor(metric: string, value: number | undefined): string {
  const textColor = getMetricColor(metric, value);
  switch (textColor) {
    case 'text-emerald-600': return 'bg-emerald-50 text-emerald-700';
    case 'text-amber-600': return 'bg-amber-50 text-amber-700';
    case 'text-red-600': return 'bg-red-50 text-red-700';
    default: return 'bg-gray-100 text-gray-700';
  }
}

export function getBgMetricColor(metric: string, value: number | undefined): string {
  const textColor = getMetricColor(metric, value);
  switch (textColor) {
    case 'text-emerald-600': return 'bg-emerald-50';
    case 'text-amber-600': return 'bg-amber-50';
    case 'text-red-600': return 'bg-red-50';
    default: return '';
  }
}
