'use client';

import { ArrowUpRight } from 'lucide-react';
import { Panel, PanelHeader } from './ui/panel';
import { formatValue } from '@/lib/format';
import { cn } from '@/lib/utils';

const COLUMNS = [
  { key: 'requests', label: 'Requests', format: 'count' },
  { key: 'errorRate', label: 'Errors', format: 'percent', trend: 'errorRateTrend' },
  { key: 'p95', label: 'p95', format: 'ms', trend: 'p95Trend' },
  { key: 'cost', label: 'Spend', format: 'currency' },
];

export default function Breakdown({ breakdown, windowDays, selected, onSelect }) {
  const busiest = breakdown.reduce((most, row) => Math.max(most, row.requests), 0);

  return (
    <Panel>
      <PanelHeader
        title="By service"
        caption={`${breakdown.length} ${breakdown.length === 1 ? 'service' : 'services'} over ${windowDays} days, busiest first`}
      />

      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse">
          <thead>
            <tr className="border-b border-rule">
              <th scope="col" className="px-4 py-2 text-left text-[11px] font-medium text-faint">
                Service
              </th>
              <th scope="col" className="px-2 py-2 text-left text-[11px] font-medium text-faint">
                Days
              </th>
              {COLUMNS.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className="px-4 py-2 text-right text-[11px] font-medium text-faint"
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {breakdown.map((row) => (
              <tr
                key={row.service}
                onClick={() => onSelect(selected === row.service ? null : row.service)}
                className={cn(
                  'cursor-pointer border-b border-rule last:border-b-0 transition-colors',
                  selected === row.service ? 'bg-sunk' : 'hover:bg-sunk/60',
                )}
              >
                <th scope="row" className="px-4 py-2 text-left font-normal">
                  <span className="flex items-center gap-2">
                    <span className="relative h-4 w-1 overflow-hidden rounded-sm bg-plot-wash">
                      <span
                        className="absolute bottom-0 left-0 w-full bg-plot/45"
                        style={{ height: `${busiest ? (row.requests / busiest) * 100 : 0}%` }}
                      />
                    </span>
                    <span className="font-mono text-[13px] text-ink">{row.service}</span>
                  </span>
                </th>

                <td className="px-2 py-2 font-mono text-[12px] tnum">
                  <span className={row.days < windowDays ? 'text-warn' : 'text-faint'}>
                    {row.days < windowDays ? `${row.days}/${windowDays}` : row.days}
                  </span>
                </td>

                {COLUMNS.map((column) => (
                  <td
                    key={column.key}
                    className="px-4 py-2 text-right font-mono text-[13px] text-ink tnum"
                  >
                    <span className="inline-flex items-center justify-end gap-1">
                      {formatValue(row[column.key], column.format)}
                      {column.trend && isRising(row[column.trend]) ? (
                        <ArrowUpRight className="size-3 text-crit" aria-label="rising" />
                      ) : null}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function isRising(trend) {
  return Boolean(trend && trend.ratio >= 1.5);
}
