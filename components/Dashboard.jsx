'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { TooltipProvider } from './ui/tooltip';
import TopBar from './TopBar';
import Toolbar from './Toolbar';
import Verdict from './Verdict';
import StatusWall from './StatusWall';
import Figures from './Figures';
import TrendPanel from './TrendPanel';
import Breakdown from './Breakdown';
import DataNotes from './DataNotes';
import { longDate } from '@/lib/format';
import { spanInDays } from '@/lib/dates';

export default function Dashboard({ meta, initialMetrics, initialWindow }) {
  const blank = { service: null, ...initialWindow };

  const [filters, setFilters] = useState(blank);
  const [metrics, setMetrics] = useState(initialMetrics);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const first = useRef(true);
  const still = useReducedMotion();

  const { service, from, to } = filters;

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams();
    if (service) params.set('service', service);
    if (from) params.set('from', from);
    if (to) params.set('to', to);

    setBusy(true);

    (async () => {
      try {
        const response = await fetch(`/api/metrics?${params}`, {
          headers: { accept: 'application/json' },
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) throw new Error(payload?.error ?? `Request failed (${response.status}).`);

        setMetrics(payload);
        setNotice(null);
      } catch (error) {
        if (error.name !== 'AbortError') setNotice(error.message);
      } finally {
        setBusy(false);
      }
    })();

    return () => controller.abort();
  }, [service, from, to]);

  const selectService = useCallback(
    (next) => setFilters((current) => ({ ...current, service: next })),
    [],
  );

  const expected = useMemo(
    () => metrics.series.reduce((most, point) => Math.max(most, point.services), 0),
    [metrics.series],
  );

  const days = from && to ? spanInDays(from, to) : metrics.window.days;
  const dirty = service !== null || from !== blank.from || to !== blank.to;

  return (
    <TooltipProvider delayDuration={150}>
      <TopBar coverage={meta.quality} />

      <main className="mx-auto flex max-w-[1400px] flex-col gap-5 px-5 pb-20 pt-6 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-semibold leading-none tracking-tight text-ink">
              {service ? (
                <span className="font-mono text-[25px] font-medium">{service}</span>
              ) : (
                'Good morning'
              )}
            </h1>
            <p className="mt-2 text-[13.5px] text-muted">
              {longDate(from)} to {longDate(to)}, against the {days} days before it
            </p>
          </div>

          <Toolbar
            bounds={meta.dateRange}
            value={filters}
            onChange={setFilters}
            onReset={() => setFilters(blank)}
            dirty={dirty}
          />
        </div>

        {notice ? (
          <p
            role="alert"
            className="rounded-xl border border-crit/40 bg-crit-wash px-4 py-2.5 text-[13px] text-crit"
          >
            {notice}
          </p>
        ) : null}

        <motion.div
          animate={{ opacity: busy && !still ? 0.6 : 1 }}
          transition={{ duration: 0.15 }}
          className="flex flex-col gap-5"
        >
          <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,390px)_minmax(0,1fr)]">
            <Verdict
              insights={metrics.insights}
              selected={service}
              onSelect={selectService}
            />
            <StatusWall
              roster={metrics.roster}
              selected={service}
              onSelect={selectService}
            />
          </div>

          <Figures kpis={metrics.kpis} comparedTo={`vs the ${days} days before`} />

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <TrendPanel
              series={metrics.series}
              insights={metrics.insights}
              expected={expected}
            />
            <Breakdown
              breakdown={metrics.breakdown}
              windowDays={metrics.window.days}
              selected={service}
              onSelect={selectService}
            />
          </div>

          <DataNotes quality={meta.quality} />
        </motion.div>

        <footer className="text-[12px] text-faint">
          {meta.services.length} services, {meta.dateRange.from} to {meta.dateRange.to}. Figures
          are read from the file as supplied; nothing is imputed.
        </footer>
      </main>
    </TooltipProvider>
  );
}
