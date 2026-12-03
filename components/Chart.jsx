'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { formatAxis, formatValue, longDate, shortDate } from '@/lib/format';
import { axisDateIndexes, continuousRuns, nearestIndex, niceScale } from '@/lib/scale';

const PAD = { top: 16, right: 16, bottom: 28, left: 56 };
const HEIGHT = 280;

const TONE = {
  plot: { stroke: 'var(--plot)', glow: 'var(--plot-glow)' },
  warn: { stroke: 'var(--warn)', glow: 'var(--warn-wash)' },
  crit: { stroke: 'var(--crit)', glow: 'var(--crit-wash)' },
};

export default function Chart({ points, format, tone = 'plot', label }) {
  const frame = useRef(null);
  const gradientId = useId();
  const [width, setWidth] = useState(720);
  const [hover, setHover] = useState(null);
  const still = useReducedMotion();
  const colour = TONE[tone] ?? TONE.plot;

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const readings = points.map((point) => point.value).filter((value) => value !== null);
  const plotW = Math.max(120, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const scale = niceScale(
    readings.length ? Math.min(...readings) : 0,
    readings.length ? Math.max(...readings) : 1,
  );

  const x = (index) =>
    PAD.left + (points.length > 1 ? (index / (points.length - 1)) * plotW : plotW / 2);
  const y = (value) =>
    PAD.top + plotH - ((value - scale.min) / (scale.max - scale.min || 1)) * plotH;

  const runs = continuousRuns(points);
  const active = hover === null ? null : points[hover];

  return (
    <div ref={frame} className="relative">
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={label}
        className="block touch-none"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setHover(nearestIndex(event.clientX - box.left, points.length, PAD.left, plotW));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colour.stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={colour.stroke} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={PAD.left + plotW}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--grid)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 10}
              y={y(tick) + 3.5}
              textAnchor="end"
              className="fill-faint text-[10.5px] tnum"
            >
              {formatAxis(tick, format)}
            </text>
          </g>
        ))}

        {points.map((point, index) =>
          point.partial ? (
            <rect
              key={point.date}
              x={x(index) - Math.max(2, plotW / points.length / 2)}
              y={PAD.top}
              width={Math.max(4, plotW / points.length)}
              height={plotH}
              fill="var(--line)"
              opacity="0.5"
            />
          ) : null,
        )}

        <g key={`${label}-${points.length}`}>
          {runs.map((run, index) => (
            <motion.path
              key={`area-${index}`}
              d={`M ${x(run[0].index)} ${PAD.top + plotH} ${run
                .map((point) => `L ${x(point.index)} ${y(point.value)}`)
                .join(' ')} L ${x(run.at(-1).index)} ${PAD.top + plotH} Z`}
              fill={`url(#${gradientId})`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: still ? 0 : 0.45, delay: still ? 0 : 0.15 }}
            />
          ))}
          {runs.map((run, index) => (
            <motion.path
              key={`line-${index}`}
              d={run
                .map((point, i) => `${i ? 'L' : 'M'} ${x(point.index)} ${y(point.value)}`)
                .join(' ')}
              fill="none"
              stroke={colour.stroke}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: still ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: still ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
        </g>

        {active && active.value !== null ? (
          <g>
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={PAD.top}
              y2={PAD.top + plotH}
              stroke="var(--line-strong)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle cx={x(hover)} cy={y(active.value)} r="6" fill={colour.glow} />
            <circle
              cx={x(hover)}
              cy={y(active.value)}
              r="4"
              fill="var(--surface)"
              stroke={colour.stroke}
              strokeWidth="2"
            />
          </g>
        ) : null}

        {axisDateIndexes(points.length).map((index) => (
          <text
            key={index}
            x={x(index)}
            y={HEIGHT - 8}
            textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
            className="fill-faint text-[10.5px]"
          >
            {shortDate(points[index].date)}
          </text>
        ))}
      </svg>

      {active ? (
        <div
          className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-xl border border-line bg-surface px-3 py-2 shadow-lg shadow-black/10"
          style={{ left: Math.min(Math.max(x(hover) - 80, 0), Math.max(0, width - 170)) }}
        >
          <p className="text-[11.5px] text-muted">{longDate(active.date)}</p>
          <p className="figure text-[17px] font-semibold text-ink">
            {formatValue(active.value, format)}
          </p>
          {active.partial ? (
            <p className="mt-0.5 text-[11.5px] text-warn">
              {active.services} of {active.expected} services reported
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
