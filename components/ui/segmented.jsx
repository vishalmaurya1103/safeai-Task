'use client';

import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

/**
 * A metric switch. The active pill is a shared element, so switching slides it
 * rather than redrawing it — motion that answers the click.
 */
export function Segmented({ value, onChange, options, idPrefix = 'seg', className }) {
  return (
    <div
      role="tablist"
      className={cn('inline-flex items-center gap-0.5 rounded-md bg-sunk p-0.5', className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative rounded-[5px] px-2.5 py-1 text-[12px] font-medium transition-colors',
              active ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            {active ? (
              <motion.span
                layoutId={`${idPrefix}-active`}
                transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                className="absolute inset-0 rounded-[5px] border border-rule bg-panel"
              />
            ) : null}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
