'use client';

import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CircleAlert, Info } from 'lucide-react';
import { Panel, PanelHeader } from './ui/panel';
import { cn } from '@/lib/utils';

const STYLE = {
  critical: { edge: 'bg-crit', icon: CircleAlert, ink: 'text-crit' },
  warning: { edge: 'bg-warn', icon: AlertTriangle, ink: 'text-warn' },
  info: { edge: 'bg-rule-strong', icon: Info, ink: 'text-muted' },
};

const WORDS = ['no', 'one', 'two', 'three', 'four'];

export default function Attention({ insights, onSelect }) {
  const still = useReducedMotion();

  // One row per service. Two findings about `search` are one problem with
  // `search`, and stacking them as separate cards buries the other services.
  const groups = useMemo(() => {
    const byService = new Map();
    for (const insight of insights) {
      const group = byService.get(insight.service) ?? { service: insight.service, items: [] };
      group.items.push(insight);
      byService.set(insight.service, group);
    }
    return [...byService.values()];
  }, [insights]);

  const acting = groups.filter((group) => group.items[0].severity !== 'info');

  return (
    <Panel>
      <PanelHeader
        title="Needs attention"
        caption={
          acting.length
            ? `${acting.length === 1 ? 'One service has' : `${WORDS[acting.length] ?? acting.length} services have`} moved enough to look at`
            : 'Read from the window you have selected'
        }
      />

      {groups.length === 0 ? (
        <p className="px-4 py-6 text-[13px] text-muted">
          Nothing moved enough to flag in this window. Widen the dates to look for a slower drift.
        </p>
      ) : (
        <ul>
          {groups.map((group, index) => {
            const [primary, ...rest] = group.items;
            const style = STYLE[primary.severity] ?? STYLE.info;
            const Icon = style.icon;
            const headline = rest.length
              ? `${group.service} is worse on ${WORDS[group.items.length] ?? group.items.length} measures`
              : primary.headline;

            return (
              <motion.li
                key={group.service}
                initial={still ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: still ? 0 : index * 0.06, ease: [0.32, 0.72, 0, 1] }}
                className="relative border-t border-rule first:border-t-0"
              >
                <span className={cn('absolute inset-y-0 left-0 w-[3px]', style.edge)} />
                <button
                  type="button"
                  onClick={() => onSelect(group.service)}
                  className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-sunk/60"
                >
                  <Icon className={cn('mt-px size-4 shrink-0', style.ink)} />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium text-ink">{headline}</span>
                    {group.items.map((item) => (
                      <span
                        key={item.metric}
                        className="mt-1 block max-w-[86ch] text-[12.5px] leading-relaxed text-muted"
                      >
                        {item.detail}
                      </span>
                    ))}
                  </span>
                </button>
              </motion.li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
