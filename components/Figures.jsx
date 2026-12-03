'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FaultMark, LatencyMark, SpendMark, TrafficMark, TrendMark } from './icons';
import { formatParts } from '@/lib/format';
import { cn } from '@/lib/utils';

// Below these, a move is noise rather than news, and is left uncoloured.
const DEAD_BAND = { relative: 2, points: 0.05 };

const MARKS = {
  requests: TrafficMark,
  errorRate: FaultMark,
  p95: LatencyMark,
  spend: SpendMark,
};

export default function Figures({ kpis, comparedTo }) {
  const still = useReducedMotion();

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi, index) => {
        const parts = formatParts(kpi.value, kpi.format);
        const Mark = MARKS[kpi.key];

        return (
          <motion.article
            key={kpi.key}
            initial={still ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: still ? 0 : 0.05 * index, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-line bg-surface p-4"
          >
            <p className="flex items-center gap-2 text-[12.5px] text-muted">
              <Mark className="size-4 text-faint" />
              {kpi.label}
            </p>

            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={String(kpi.value)}
                initial={still ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6, position: 'absolute' }}
                transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
                className="figure mt-2.5 flex items-baseline text-[32px] font-semibold leading-none text-ink"
              >
                {parts.prefix ? (
                  <span className="mr-0.5 text-[22px] text-faint">{parts.prefix}</span>
                ) : null}
                {parts.figure}
                {parts.unit ? (
                  <span className="ml-1 text-[16px] font-medium text-muted">{parts.unit}</span>
                ) : null}
              </motion.p>
            </AnimatePresence>

            <div className="mt-3 flex items-center gap-2">
              <Delta delta={kpi.delta} lowerIsBetter={kpi.lowerIsBetter} />
              <p className="truncate text-[11.5px] text-faint">
                {kpi.delta ? comparedTo : kpi.note || 'No earlier period to compare'}
              </p>
            </div>
          </motion.article>
        );
      })}
    </div>
  );
}

function Delta({ delta, lowerIsBetter }) {
  if (!delta) return <span className="text-[12px] text-faint">—</span>;

  const quiet = Math.abs(delta.value) < DEAD_BAND[delta.kind];
  const rising = delta.direction === 'up';
  const good =
    quiet || delta.direction === 'flat' || lowerIsBetter === null ? null : rising !== lowerIsBetter;

  const magnitude =
    delta.kind === 'points'
      ? `${Math.abs(delta.value).toFixed(2)} pt`
      : `${Math.abs(delta.value).toFixed(1)}%`;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11.5px] font-medium tnum',
        good === null && 'bg-raised text-muted',
        good === true && 'bg-good-wash text-good',
        good === false && 'bg-crit-wash text-crit',
      )}
    >
      <TrendMark direction={delta.direction} className="size-3" />
      {delta.value >= 0 ? '+' : '−'}
      {magnitude}
    </span>
  );
}
