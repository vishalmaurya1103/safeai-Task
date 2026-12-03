'use client';

import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FindMark } from './icons';
import { Tooltip } from './ui/tooltip';
import { HEAT_STEPS, heatStep } from '@/lib/health';
import { formatValue, longDate } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Every service against every day in the window, shaded by the share of
 * requests that failed.
 *
 * This replaced a dropdown and then a list, because neither answered the
 * question the reader actually arrives with — not "which service?" but "where
 * did it go wrong, and when?". Clicking a row filters the page to that service,
 * so the thing you scan is also the thing you choose with.
 */
export default function StatusWall({ roster, selected, onSelect }) {
  const [search, setSearch] = useState('');
  const still = useReducedMotion();

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return needle
      ? roster.filter((entry) => entry.service.toLowerCase().includes(needle))
      : roster;
  }, [roster, search]);

  const dates = roster[0]?.cells.map((cell) => cell.date) ?? [];

  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Where failures landed</h2>
          <p className="text-[12.5px] text-muted">
            One cell per service per day, shaded by the share of requests that failed
          </p>
        </div>

        <label className="relative">
          <span className="sr-only">Find a service</span>
          <FindMark className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Find a service"
            className="h-9 w-44 rounded-lg border border-line bg-raised pl-8 pr-3 text-[13px] text-ink transition-colors placeholder:text-faint hover:border-line-strong focus:border-accent"
          />
        </label>
      </header>

      {visible.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-separate border-spacing-0">
            <caption className="sr-only">
              Daily error rate for each service, {longDate(dates[0])} to{' '}
              {longDate(dates.at(-1))}
            </caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Service</th>
                {dates.map((date) => (
                  <th key={date} scope="col">
                    {longDate(date)}
                  </th>
                ))}
                <th scope="col">Requests</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((entry, row) => (
                <tr key={entry.service} className="group">
                  <th scope="row" className="py-0 pl-5 pr-3 text-left font-normal">
                    <button
                      type="button"
                      aria-pressed={selected === entry.service}
                      onClick={() =>
                        onSelect(selected === entry.service ? null : entry.service)
                      }
                      className="flex w-full items-center gap-2 py-1.5"
                    >
                      {entry.status ? (
                        <span
                          className={cn(
                            'size-1.5 shrink-0 rounded-full',
                            entry.status === 'critical' && 'bg-crit',
                            entry.status === 'warning' && 'bg-warn',
                            entry.status === 'info' && 'bg-line-strong',
                          )}
                        />
                      ) : (
                        <span className="size-1.5 shrink-0" />
                      )}
                      <span
                        className={cn(
                          'truncate font-mono text-[12.5px] transition-colors',
                          selected === entry.service
                            ? 'text-ink'
                            : 'text-muted group-hover:text-ink',
                        )}
                      >
                        {entry.service}
                      </span>
                    </button>
                  </th>

                  {entry.cells.map((cell, column) => (
                    <Cell
                      key={cell.date}
                      cell={cell}
                      service={entry.service}
                      dim={selected !== null && selected !== entry.service}
                      delay={still ? 0 : (row * 0.012) + (column * 0.016)}
                      still={still}
                    />
                  ))}

                  <td className="py-0 pl-3 pr-5 text-right align-middle">
                    <span className="text-[12px] text-faint tnum">
                      {formatValue(entry.requests, 'count')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-5 py-10 text-center text-[13px] text-muted">
          No service here is called “{search.trim()}”. Clear the box to see all{' '}
          {roster.length}.
        </p>
      )}

      <Legend dates={dates} />
    </section>
  );
}

function Cell({ cell, service, dim, delay, still }) {
  const step = heatStep(cell.errorRate);
  const missing = step === null;

  const label = missing
    ? `${service}, ${longDate(cell.date)}: no record`
    : `${service}, ${longDate(cell.date)}: ${formatValue(cell.errorRate, 'percent')} of ${formatValue(cell.requests, 'count')} requests failed`;

  // Not focusable: fourteen days across eight services is a hundred and twelve
  // cells, and making each one a tab stop would bury every control after it.
  // The reading is in the cell's own text for a screen reader, in the tooltip
  // for a pointer, and in full in the table below.
  return (
    <td className="px-[1.5px] py-[2.5px] align-middle">
      <span className="sr-only">{label}</span>
      <Tooltip label={label}>
        <motion.span
          aria-hidden
          initial={still ? false : { opacity: 0, scaleY: 0.3 }}
          animate={{ opacity: dim ? 0.3 : 1, scaleY: 1 }}
          transition={{ duration: still ? 0 : 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            'block h-5 w-full min-w-[9px] rounded-[3px] transition-[filter] hover:brightness-125',
            missing && 'border border-dashed border-line-strong bg-transparent',
          )}
          style={missing ? undefined : { background: `var(--heat-${step})` }}
        />
      </Tooltip>
    </td>
  );
}

function Legend({ dates }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line px-5 py-3">
      <p className="font-mono text-[11.5px] text-faint">
        {dates[0]} → {dates.at(-1)}
      </p>

      <div className="flex items-center gap-2">
        <span className="text-[11.5px] text-muted">Requests failed</span>
        <span className="flex items-center gap-[3px]">
          {HEAT_STEPS.map((step, index) => (
            <Tooltip key={step.label} label={step.label}>
              <span
                aria-label={step.label}
                className="block h-3 w-5 rounded-[2px]"
                style={{ background: `var(--heat-${index})` }}
              />
            </Tooltip>
          ))}
        </span>
        <span className="text-[11.5px] text-faint">0 to 5%+</span>
        <span className="ml-2 flex items-center gap-1.5 text-[11.5px] text-faint">
          <span className="block h-3 w-5 rounded-[2px] border border-dashed border-line-strong" />
          not reported
        </span>
      </div>
    </div>
  );
}
