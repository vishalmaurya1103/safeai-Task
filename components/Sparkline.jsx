import { continuousRuns } from '@/lib/scale';

/**
 * A shape, not a chart: no axes, no labels. It exists so a name in the roster
 * carries the month's outline next to its number.
 */
export default function Sparkline({ values, width = 68, height = 20, className = '' }) {
  const points = values.map((value) => ({ value }));
  const readings = values.filter((value) => value !== null);
  if (readings.length < 2) return <svg width={width} height={height} aria-hidden />;

  const min = Math.min(...readings);
  const max = Math.max(...readings);
  const span = max - min || 1;
  const step = values.length > 1 ? width / (values.length - 1) : 0;

  const x = (index) => index * step;
  const y = (value) => height - 1.5 - ((value - min) / span) * (height - 3);

  return (
    <svg width={width} height={height} className={className} aria-hidden>
      {continuousRuns(points).map((run, index) => (
        <polyline
          key={index}
          points={run.map((point) => `${x(point.index)},${y(point.value)}`).join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
