'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { TooltipProvider } from './ui/tooltip';
import TopBar from './TopBar';
import Toolbar from './Toolbar';
import ServiceRail from './ServiceRail';
import Attention from './Attention';
import Figures from './Figures';
import TrendPanel from './TrendPanel';
import Breakdown from './Breakdown';
import DataNotes from './DataNotes';
import { longDate } from '@/lib/format';
import { spanInDays } from '@/lib/dates';

export default function Dashboard({ meta, initialMetrics, initialWindow, services }) {
  const blank = { service: null, ...initialWindow };

  const [filters, setFilters] = useState(blank);
  const [metrics, setMetrics] = useState(initialMetrics);
  const [search, setSearch] = useState('');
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
    <TooltipProvider delayDuration={200}>
      <TopBar coverage={meta.quality} />

      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-5 sm:px-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
              {service ?? 'Service usage'}
            </h1>
            <p className="mt-0.5 text-[13px] text-muted">
              {longDate(from)} to {longDate(to)}, compared with the {days} days before it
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
            className="mb-4 rounded-md border border-crit/40 bg-crit-wash px-3 py-2 text-[13px] text-crit"
          >
            {notice}
          </p>
        ) : null}

        <div className="grid items-start gap-4 lg:grid-cols-[292px_minmax(0,1fr)]">
          <ServiceRail
            roster={metrics.roster}
            selected={service}
            onSelect={selectService}
            search={search}
            onSearch={setSearch}
          />

          <motion.div
            animate={{ opacity: busy && !still ? 0.55 : 1 }}
            transition={{ duration: 0.15 }}
            className="flex min-w-0 flex-col gap-4"
          >
            <Attention insights={metrics.insights} onSelect={selectService} />
            <Figures kpis={metrics.kpis} comparedTo={`vs previous ${days} days`} />
            <TrendPanel series={metrics.series} insights={metrics.insights} expected={expected} />
            <Breakdown
              breakdown={metrics.breakdown}
              windowDays={metrics.window.days}
              selected={service}
              onSelect={selectService}
            />
            <DataNotes quality={meta.quality} />
          </motion.div>
        </div>

        <footer className="mt-6 text-[12px] text-faint">
          {services.length} services, {meta.dateRange.from} to {meta.dateRange.to}. Figures are read
          from the file as supplied; nothing is imputed.
        </footer>
      </main>
    </TooltipProvider>
  );
}
