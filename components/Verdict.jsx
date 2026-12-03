'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { AlertMark, SteadyMark } from './icons';
import { formatValue } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * The one thing worth reading first.
 *
 * Earlier this was a list of findings at equal weight, which made the reader do
 * the ranking. The page has already ranked them, so it says the top one out
 * loud and keeps the rest to a line each.
 */
export default function Verdict({ insights, selected, onSelect }) {
  const still = useReducedMotion();
  const acting = insights.filter((insight) => insight.severity !== 'info');
  const lead = acting[0] ?? null;
  const leadService = lead?.service;
  const supporting = insights.filter((insight) => insight.service !== leadService);
  const alsoOnLead = acting.filter(
    (insight) => insight.service === leadService && insight !== lead,
  );

  return (
    <section
      className={cn(
        'relative flex flex-col overflow-hidden rounded-2xl border bg-surface',
        lead ? 'border-crit/35' : 'border-line',
      )}
    >
      {lead ? (
        <motion.span
          aria-hidden
          initial={still ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-x-0 top-0 h-[3px] origin-left bg-crit"
        />
      ) : null}

      <div
        className={cn(
          'flex flex-1 flex-col gap-5 p-5',
          // With no second finding to list, the panel would otherwise stretch to
          // the wall's height and leave its verdict stranded at the top.
          supporting.length === 0 && 'justify-center',
        )}
      >
        <p className="flex items-center gap-2 text-[13px] font-medium text-muted">
          {lead ? (
            <AlertMark className="size-4 text-crit" />
          ) : (
            <SteadyMark className="size-4 text-good" />
          )}
          {lead ? 'Needs you this morning' : 'Nothing needs you this morning'}
        </p>

        {lead ? (
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="font-mono text-[26px] font-medium leading-none tracking-tight text-ink">
                {lead.service}
              </h2>
              <p className="mt-2 text-[17px] leading-snug text-ink">
                {describe(lead)}
              </p>
            </div>

            <dl className="flex flex-col gap-2">
              <Movement insight={lead} />
              {alsoOnLead.map((insight) => (
                <Movement key={insight.metric} insight={insight} />
              ))}
            </dl>

            <button
              type="button"
              onClick={() => onSelect(selected === lead.service ? null : lead.service)}
              className="self-start rounded-lg bg-accent px-3 py-2 text-[13px] font-medium text-surface transition-opacity hover:opacity-90"
            >
              {selected === lead.service
                ? `Show every service again`
                : `Show only ${lead.service}`}
            </button>
          </div>
        ) : (
          <p className="max-w-[46ch] text-[17px] leading-snug text-ink">
            No service moved enough to flag across these dates. Widen the window to look for a
            slower drift.
          </p>
        )}
      </div>

      {supporting.length ? (
        <ul className="border-t border-line">
          {supporting.map((insight) => (
            <li key={`${insight.service}-${insight.metric}`}>
              <button
                type="button"
                onClick={() => onSelect(insight.service)}
                className="flex w-full items-center gap-2.5 px-5 py-2.5 text-left transition-colors hover:bg-raised"
              >
                <span
                  className={cn(
                    'size-1.5 shrink-0 rounded-full',
                    insight.severity === 'critical' && 'bg-crit',
                    insight.severity === 'warning' && 'bg-warn',
                    insight.severity === 'info' && 'bg-line-strong',
                  )}
                />
                <span className="font-mono text-[12.5px] text-ink">{insight.service}</span>
                <span className="truncate text-[12.5px] text-muted">
                  {insight.severity === 'info' ? 'steady, and slow' : insight.movement}
                </span>
                <span className="ml-auto shrink-0 font-sans text-[12.5px] text-faint tnum">
                  {formatValue(insight.to, insight.format)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function describe(insight) {
  return insight.metric === 'errorRate'
    ? 'is failing more often than it was a fortnight ago.'
    : insight.metric === 'p95'
      ? 'is answering more slowly than it was a fortnight ago.'
      : 'is costing more than it was a fortnight ago.';
}

function Movement({ insight }) {
  return (
    <div className="flex items-baseline gap-2.5">
      <dt className="w-[86px] shrink-0 text-[12.5px] text-muted">{insight.measure}</dt>
      <dd className="flex items-baseline gap-2">
        <span className="text-[14px] text-faint tnum">
          {formatValue(insight.from, insight.format)}
        </span>
        <span aria-hidden className="text-faint">
          →
        </span>
        <span className="figure text-[19px] font-semibold text-crit">
          {formatValue(insight.to, insight.format)}
        </span>
        <span className="text-[12.5px] text-muted">{insight.movement}</span>
      </dd>
    </div>
  );
}
