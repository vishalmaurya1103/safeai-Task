'use client';

import { useState } from 'react';
import Chart from './Chart';
import { Panel, PanelHeader } from './ui/panel';
import { Segmented } from './ui/segmented';

const METRICS = [
  { value: 'requests', label: 'Requests', format: 'count', caption: 'Total across the current filter' },
  { value: 'errorRate', label: 'Errors', format: 'percent', caption: 'Failed requests as a share of all requests' },
  { value: 'p95', label: 'Latency', format: 'ms', caption: 'p95, weighted by request volume' },
  { value: 'cost', label: 'Spend', format: 'currency', caption: 'Days with an unusable cost are left out' },
];

/**
 * One large chart with a metric switch, rather than four small ones. At this
 * size a fortnight's shape is legible; at a quarter of it, it is decoration.
 */
export default function TrendPanel({ series, insights, expected }) {
  const [metric, setMetric] = useState('requests');
  const config = METRICS.find((entry) => entry.value === metric);

  const alarm = insights.find(
    (insight) => insight.metric === metric && insight.severity !== 'info',
  );
  const tone = alarm ? (alarm.severity === 'critical' ? 'crit' : 'warn') : 'plot';

  const points = series.map((point) => ({
    date: point.date,
    value: point[metric],
    services: point.services,
    expected,
    partial: point.services < expected,
  }));

  return (
    <Panel className="flex flex-col">
      <PanelHeader title="Day by day" caption={config.caption}>
        <Segmented value={metric} onChange={setMetric} options={METRICS} idPrefix="metric" />
      </PanelHeader>

      <div className="flex-1 px-3 pb-2 pt-3">
        {points.length ? (
          <Chart
            points={points}
            format={config.format}
            tone={tone}
            label={`${config.label} by day`}
          />
        ) : (
          <p className="px-2 py-20 text-center text-[13px] text-muted">
            No day in this range has a record. Pick dates inside the month the file covers.
          </p>
        )}
      </div>

      {points.some((point) => point.partial) ? (
        <p className="border-t border-line px-5 py-2.5 text-[11.5px] text-muted">
          Shaded columns are days where a service did not report. Nothing is interpolated across
          them.
        </p>
      ) : null}
    </Panel>
  );
}
