'use client';

import { useId, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Search } from 'lucide-react';
import Sparkline from './Sparkline';
import { formatValue } from '@/lib/format';
import { cn } from '@/lib/utils';

const DOT = {
  critical: 'bg-crit',
  warning: 'bg-warn',
  info: 'bg-accent',
};

/**
 * The service filter, as a roster rather than a dropdown. A dropdown hides the
 * eight names behind a click; this shows all of them with the month's shape and
 * the morning's flags already attached, which is the thing being chosen between.
 */
export default function ServiceRail({ roster, selected, onSelect, search, onSearch }) {
  const inputId = useId();
  const still = useReducedMotion();

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return needle ? roster.filter((entry) => entry.service.includes(needle)) : roster;
  }, [roster, search]);

  const total = roster.reduce((sum, entry) => sum + entry.requests, 0);

  return (
    <aside className="flex flex-col gap-2 lg:sticky lg:top-[70px] lg:max-h-[calc(100vh-86px)]">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
        <input
          id={inputId}
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Find a service"
          aria-label="Find a service"
          className="h-9 w-full rounded-md border border-rule bg-panel pl-8 pr-3 text-[13px] text-ink placeholder:text-faint transition-colors hover:border-rule-strong"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-[10px] border border-rule bg-panel">
        <Row
          name="All services"
          detail={`${roster.length} in this window`}
          value={formatValue(total, 'count')}
          selected={selected === null}
          onSelect={() => onSelect(null)}
          still={still}
        />

        {visible.map((entry) => (
          <Row
            key={entry.service}
            name={entry.service}
            mono
            detail={
              entry.days < entry.expected
                ? `${entry.days} of ${entry.expected} days`
                : formatValue(entry.errorRate, 'percent') + ' errors'
            }
            incomplete={entry.days < entry.expected}
            value={formatValue(entry.requests, 'count')}
            spark={entry.spark}
            status={entry.status}
            selected={selected === entry.service}
            onSelect={() => onSelect(entry.service)}
            still={still}
          />
        ))}

        {visible.length === 0 ? (
          <p className="px-3 py-6 text-center text-[12px] text-muted">
            No service matches “{search.trim()}”.
          </p>
        ) : null}
      </div>
    </aside>
  );
}

function Row({ name, detail, value, spark, status, selected, onSelect, mono, incomplete, still }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'relative flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors',
        'border-t border-rule first:border-t-0',
        selected ? 'bg-sunk' : 'hover:bg-sunk/60',
      )}
    >
      {selected ? (
        <motion.span
          layoutId="rail-selected"
          transition={still ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 40 }}
          className="absolute inset-y-0 left-0 w-[2px] bg-accent"
        />
      ) : null}

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          {status ? (
            <span className={cn('size-1.5 shrink-0 rounded-full', DOT[status] ?? 'bg-faint')} />
          ) : null}
          <span
            className={cn(
              'truncate text-[13px]',
              mono && 'font-mono',
              selected ? 'font-medium text-ink' : 'text-ink',
            )}
          >
            {name}
          </span>
        </span>
        <span className={cn('block text-[11px]', incomplete ? 'text-warn' : 'text-faint')}>
          {detail}
        </span>
      </span>

      {spark ? <Sparkline values={spark} className="shrink-0 text-faint" /> : null}

      <span className="w-[72px] shrink-0 text-right font-mono text-[12px] text-muted tnum">
        {value}
      </span>
    </button>
  );
}
