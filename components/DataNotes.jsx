'use client';

import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ExpandMark } from './icons';
import { Panel, PanelHeader } from './ui/panel';
import { Button } from './ui/button';
import { issueLabel } from '@/lib/format';
import { severityRank } from '@/lib/severity';
import { cn } from '@/lib/utils';

const EDGE = {
  critical: 'bg-crit',
  warning: 'bg-warn',
  info: 'bg-line-strong',
};

export default function DataNotes({ quality }) {
  const [open, setOpen] = useState(false);
  const still = useReducedMotion();

  const issues = [...quality.issues].sort(
    (a, b) => severityRank(b.severity) - severityRank(a.severity),
  );
  const serious = issues.filter((issue) => issue.severity !== 'info');

  return (
    <Panel>
      <PanelHeader
        title="What was done with the data"
        caption={`${quality.received} records arrived. ${quality.kept} are in use, ${quality.dropped} dropped as a duplicate, ${quality.quarantined} held back. Nothing was invented to fill a gap.`}
      >
        <Button variant="ghost" size="sm" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Hide' : `Show all ${issues.length}`}
          <ExpandMark className="size-3.5" open={open} />
        </Button>
      </PanelHeader>

      <ul className="grid lg:grid-cols-2">
        {(open ? issues : serious).map((issue, index) => (
          <Note key={`${issue.type}-${issue.service}-${issue.date}-${index}`} issue={issue} />
        ))}
      </ul>

      <AnimatePresence initial={false}>
        {!open && issues.length > serious.length ? (
          <motion.p
            initial={still ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="border-t border-line px-4 py-2 text-[12px] text-muted"
          >
            {issues.length - serious.length} further notes recorded, none of which changes a figure.
          </motion.p>
        ) : null}
      </AnimatePresence>
    </Panel>
  );
}

function Note({ issue }) {
  return (
    <li className="relative border-t border-line px-5 py-3.5 pl-6 lg:[&:nth-child(2n)]:border-l">
      <span className={cn('absolute inset-y-0 left-0 w-[3px]', EDGE[issue.severity])} />
      <p className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
        <span className="font-medium text-ink">{issueLabel(issue.type)}</span>
        {issue.service ? (
          <span className="font-mono text-[12px] text-muted">{issue.service}</span>
        ) : null}
        {issue.date ? (
          <span className="font-mono text-[12px] text-faint tnum">{issue.date}</span>
        ) : null}
      </p>
      <p className="mt-1 max-w-[62ch] text-[12.5px] leading-relaxed text-muted">{issue.detail}</p>
      <p className="mt-1 max-w-[62ch] text-[12.5px] leading-relaxed text-muted">{issue.action}</p>
    </li>
  );
}
