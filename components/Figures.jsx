'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { formatParts } from '@/lib/format';
import { cn } from '@/lib/utils';

// Below these, a move is noise rather than news, and is left uncoloured.
const DEAD_BAND = { relative: 2, points: 0.05 };

export default function Figures({ kpis, comparedTo }) {
  const still = useReducedMotion();

  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-[10px] border border-rule bg-panel lg:grid-cols-4">
      {kpis.map((kpi, index) => {
        const parts = formatParts(kpi.value, kpi.format);

        return (
          <div
            key={kpi.key}
            className={cn(
              'px-4 py-3.5',
              index % 2 === 1 && 'border-l border-rule',
              index > 1 && 'border-t border-rule lg:border-t-0 lg:border-l',
            )}
          >
            <p className="text-[12px] text-muted">{kpi.label}</p>

            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={String(kpi.value)}
                initial={still ? false : { opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5, position: 'absolute' }}
                transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
                className="mt-1 flex items-baseline font-mono text-[25px] font-semibold leading-none tracking-[-0.025em] text-ink tnum"
              >
                {parts.prefix ? <span className="text-faint">{parts.prefix}</span> : null}
                {parts.figure}
                {parts.unit ? (
                  <span className="ml-0.5 font-sans text-[14px] font-medium text-muted">
                    {parts.unit}
                  </span>
                ) : null}
              </motion.p>
            </AnimatePresence>

            <div className="mt-2.5 flex items-center gap-2">
              <Delta delta={kpi.delta} lowerIsBetter={kpi.lowerIsBetter} />
              <p className="truncate text-[11px] text-faint">
                {kpi.delta ? comparedTo : kpi.note || 'No earlier period to compare'}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Delta({ delta, lowerIsBetter }) {
  if (!delta) return <span className="font-mono text-[12px] text-faint">—</span>;

  const quiet = Math.abs(delta.value) < DEAD_BAND[delta.kind];
  const rising = delta.direction === 'up';
  const good = quiet || delta.direction === 'flat' || lowerIsBetter === null ? null : rising !== lowerIsBetter;
  const Icon = delta.direction === 'flat' ? Minus : rising ? ArrowUpRight : ArrowDownRight;

  const magnitude =
    delta.kind === 'points'
      ? `${Math.abs(delta.value).toFixed(2)} pt`
      : `${Math.abs(delta.value).toFixed(1)}%`;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium tnum',
        good === null && 'bg-sunk text-muted',
        good === true && 'bg-ok-wash text-ok',
        good === false && 'bg-crit-wash text-crit',
      )}
    >
      <Icon className="size-3" />
      {delta.value >= 0 ? '+' : '−'}
      {magnitude}
    </span>
  );
}
