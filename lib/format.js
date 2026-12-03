export function formatValue(value, format) {
  if (value === null || value === undefined) return '—';

  switch (format) {
    case 'count':
      return value.toLocaleString('en-US');
    case 'percent':
      return `${value.toFixed(2)}%`;
    case 'ms':
      return `${Math.round(value).toLocaleString('en-US')} ms`;
    case 'currency':
      return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    default:
      return String(value);
  }
}

/**
 * The same number, split so a readout can set the figure in tabular mono and
 * the unit quietly beside it instead of leaving a mono-width gap before "ms".
 */
export function formatParts(value, format) {
  if (value === null || value === undefined) return { prefix: '', figure: '—', unit: '' };

  switch (format) {
    case 'count':
      return { prefix: '', figure: value.toLocaleString('en-US'), unit: '' };
    case 'percent':
      return { prefix: '', figure: value.toFixed(2), unit: '%' };
    case 'ms':
      return { prefix: '', figure: Math.round(value).toLocaleString('en-US'), unit: 'ms' };
    case 'currency':
      return {
        prefix: '$',
        figure: value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        unit: '',
      };
    default:
      return { prefix: '', figure: String(value), unit: '' };
  }
}

export function formatAxis(value, format) {
  switch (format) {
    case 'count':
    case 'ms':
      return compact(value);
    case 'percent':
      return `${trimZeros(value)}%`;
    case 'currency':
      return `$${compact(value)}`;
    default:
      return String(value);
  }
}

function compact(value) {
  if (Math.abs(value) >= 1_000_000) return `${trimZeros(value / 1_000_000)}M`;
  if (Math.abs(value) >= 1_000) return `${trimZeros(value / 1_000)}k`;
  return trimZeros(value);
}

function trimZeros(value) {
  return Number(value.toFixed(2)).toString();
}

export function shortDate(date) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function longDate(date) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function severityWeight(severity) {
  return { critical: 3, warning: 2, info: 1 }[severity] ?? 0;
}

export function issueLabel(type) {
  return {
    conflict: 'Conflicting record',
    duplicate: 'Duplicate record',
    'missing-days': 'Missing day',
    'missing-latency': 'Missing latency',
    'missing-cost': 'Missing cost',
    'negative-cost': 'Negative cost',
    'service-alias': 'Service name',
    implausible: 'Implausible numbers',
    rejected: 'Unusable record',
  }[type] ?? type;
}
