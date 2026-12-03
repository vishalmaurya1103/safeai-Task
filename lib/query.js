import { spanInDays } from './dates.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_WINDOW_DAYS = 400;

export class BadRequest extends Error {
  constructor(message) {
    super(message);
    this.name = 'BadRequest';
    this.status = 400;
  }
}

export function parseQuery(params, catalogue) {
  const seen = new Set();

  for (const key of params.keys()) {
    if (!['service', 'from', 'to'].includes(key)) {
      throw new BadRequest(`Unknown parameter "${clip(key)}".`);
    }
    // ?service=a&service=b would otherwise silently use the first and discard
    // the second, which is how two systems end up disagreeing about what was
    // asked for. Say no instead of guessing.
    if (seen.has(key)) {
      throw new BadRequest(`"${key}" was given more than once.`);
    }
    seen.add(key);
  }

  const service = readService(params.get('service'), catalogue.services);
  const from = readDate(params.get('from'), 'from');
  const to = readDate(params.get('to'), 'to');

  if (from && to && from > to) {
    throw new BadRequest('"from" is later than "to".');
  }

  if (from && to && spanInDays(from, to) > MAX_WINDOW_DAYS) {
    throw new BadRequest(`Date range is longer than ${MAX_WINDOW_DAYS} days.`);
  }

  return { service, from, to };
}

function readService(value, services) {
  if (value === null || value === '' || value === 'all') return null;
  if (!services.includes(value)) {
    throw new BadRequest(`Unknown service "${clip(value)}".`);
  }
  return value;
}

function readDate(value, label) {
  if (value === null || value === '') return null;
  if (!ISO_DATE.test(value)) {
    throw new BadRequest(`"${label}" must be a date in YYYY-MM-DD form.`);
  }

  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new BadRequest(`"${label}" is not a real date.`);
  }

  return value;
}

function clip(value) {
  return value.length > 40 ? `${value.slice(0, 40)}…` : value;
}
