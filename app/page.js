import Dashboard from '@/components/Dashboard';
import { dataset, describe, serviceNames } from '@/lib/dataset';
import { buildMetrics, defaultWindow } from '@/lib/metrics';

export const dynamic = 'force-dynamic';

/**
 * Server component. The first view is rendered with data already in it —
 * the browser gets a filled page rather than an empty shell that then fetches.
 * Filter changes after that go through /api/metrics from the client.
 */
export default async function Page() {
  const data = await dataset();
  const meta = describe(data);
  const window = defaultWindow(meta.dateRange);
  const metrics = buildMetrics(data.rows, { service: null, ...window });

  return (
    <Dashboard
      meta={meta}
      initialMetrics={metrics}
      initialWindow={window}
      services={serviceNames(data.rows)}
    />
  );
}
