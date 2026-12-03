# Service usage dashboard

Thirty days of usage data for eight services, on one page an operations lead can read in ten minutes.

## Run it

```bash
npm install && npm run dev
```

Then open http://localhost:3000. Node 20 or newer.

Production build: `npm run build && npm start`. Tests: `npm test` — no install step of their own.

## What you see

The page opens on **the last fourteen days, not the whole file**. That is deliberate: a total with
no period behind it has no direction, and the direction is the part you can act on. Fourteen days
leaves fourteen more in front of it to compare against, so every headline figure arrives with a
move attached. The window control goes to 7 or 30 days, or any range you pick.

**The top of the page answers two questions at once.**

On the left, **the verdict** — the single finding the page ranked highest, said out loud: which
service, what moved, from what to what. An earlier version listed every finding at equal weight,
which left the reader to do the ranking the page had already done. Secondary findings get one line
each underneath.

On the right, **the wall** — every service against every day in the window, one cell each, shaded
by the share of requests that failed. This is the thing an operations lead actually arrives
wanting: not "which service?" but "where did it go wrong, and when?". A service that broke on a
Tuesday has a Tuesday you can see. Clicking a row filters the whole page to that service, so the
thing you scan is also the thing you choose with — which is why there is no separate dropdown.

The wall's colours come from fixed thresholds, not from whatever is on screen. A scale that
restretched itself every time you changed the filter would quietly redefine "bad" under the reader.
The cut points are in `lib/health.js`; a day with no record is drawn hollow, never as a good day.

Below that:

1. **Four figures** — requests, error rate, p95 latency, spend, each against the period immediately
   before the window. A move smaller than 2% (or 0.05 points on a rate) is left uncoloured: it is
   noise, and colouring it trains you to ignore the colour. Traffic is never coloured at all — a
   quiet week is not a win and not a fault.
2. **Day by day** — one chart at a size where a fortnight's shape is legible, with a metric switch,
   rather than four charts at a quarter of the size. The line turns red only when that metric is
   one the page is warning about.
3. **The month in numbers** — the per-service table, busiest first.
4. **What was done with the data** — every decision the cleaner made, in full.

Search narrows the wall in the browser, so typing costs no round trip.

## How it fits together

Next.js (App Router) with React. The data work is kept out of the framework entirely, in plain
modules that know nothing about Next or React:

```
lib/clean.js       parsing, validation and repair, with a report of every decision
lib/metrics.js     aggregation, period comparison, trend detection, the roster
lib/query.js       request validation
lib/dates.js       UTC day arithmetic, shared by metrics and query
lib/scale.js       axis ticks and line geometry
lib/format.js      number and date formatting
lib/dataset.js     reads and cleans the file once per server process
lib/ratelimit.js   per-client request budget, with its own limits written down
lib/severity.js    the one ranking of critical / warning / info, shared by both
lib/health.js      the fixed error-rate thresholds the wall is shaded by

proxy.js           per-request CSP nonce
app/page.js        server component: renders the first view with data in it
app/api/meta       service names, date range, data-quality report
app/api/metrics    headline figures, daily series, breakdown, insights, roster

components/        Dashboard and the panels; components/ui holds the primitives,
                   components/icons.jsx the drawn icon set
```

`clean.js` and `metrics.js` are pure functions over plain arrays that know nothing about Next or
React. That is what makes them worth testing, and it means the page can be restyled, or moved to
another framework, without touching a line of either.

The file is read and cleaned once per server process, not per request — `dataset.js` caches the
promise rather than the result, so two requests arriving together share a single read instead of
racing. Requests then filter the cleaned rows in memory.

The first page load is server-rendered with its figures already in the HTML, so there is no empty
shell that fetches afterwards. Changing the service or the dates goes to `/api/metrics` from the
browser.

### Interface

Tailwind CSS v4 for the token system, Radix for the one control that needs real focus and
dismissal behaviour, Framer Motion for state changes. No icon library: the nine glyphs the page
uses are drawn in `components/icons.jsx`, on one grid at one stroke weight, and none of them is
decoration — each names a measure, a state, or a control. The latency mark is a p95 tail; the spend
mark is a stack of daily cost.

**Type.** Archivo throughout, which is variable on the width axis, so the headline figures are set
wide like a scoreboard while running text stays at normal width — one family doing two jobs rather
than two families competing. JetBrains Mono is reserved for service names and dates, because those
genuinely are machine strings and the fixed width is what lets eight of them line up down a column.

**Colour.** Dark is the first-class theme and light is the daylight version of it, both drawn from
the same cool blue-grey rather than one inverted into the other. The accent is indigo precisely
because it sits outside the traffic-light range: a control can never be mistaken for a health
reading. Green, amber and red are reserved for health and never reused.

The wall's ramp is one hue whose low steps give up their chroma and sit down near the surface, so a
healthy wall reads quiet and only a genuinely raised day takes colour. The steps are evenly spaced
in perceptual lightness (~0.11 OKLab L apart) in both themes, which is what makes the difference
between two adjacent days readable rather than a guess. Error rate is continuous magnitude, so it
gets a sequential ramp; the three status colours stay on findings, where they always ship with an
icon and a label and never carry meaning on their own.

**Motion.** One orchestrated moment on load — the wall fills in on a diagonal sweep, the way a
monitor scans — and after that, motion only answers something you did: the window pill slides, the
chart redraws when you change metric, figures cross-fade to their new value, unselected rows dim
when you filter. `prefers-reduced-motion` turns all of it off.

### API

| Route | Returns |
|---|---|
| `GET /api/meta` | Service names, the date range, and the data-quality report |
| `GET /api/metrics?service=&from=&to=` | Headline figures, daily series, per-service breakdown, insights, roster |

`service` must be a known name, `from` and `to` must be `YYYY-MM-DD`. Anything else is a 400 with a
reason. Unknown query parameters are rejected rather than ignored, so a typo in `service` cannot
quietly return every service.

The roster behind the wall is deliberately computed over the date window only, ignoring the service
filter — the wall is something you scan, not a reflection of what you have already selected.

## Security

There is no login, no database and no user data here — the attack surface is two GET endpoints over
a file that ships with the repository. What that leaves is worth being explicit about.

**Input is allowlisted, not sanitised.** `service` must be one of the names actually present in the
data; `from` and `to` must be real calendar days in ISO form; the range is capped. A parameter that
is not one of those three is refused rather than ignored, so a typo in `service` cannot quietly
return everything. A parameter given twice is also refused rather than silently resolved to the
first value. Every refusal is a 400 that names the problem, with the offending value clipped before
it is echoed.

**Rate limiting** is a fixed window of 120 requests a minute per client, with `429`, `Retry-After`
and `RateLimit-*` headers. Its limits are stated in `lib/ratelimit.js` and worth repeating: the
count lives in the process, so several instances each keep their own, and `x-forwarded-for` is
caller-controlled unless something trusted sets it. It stops one loop, not a flood. A real limit
belongs at the edge.

**Headers.** `Content-Security-Policy` is set per request in `proxy.js` with a nonce, which is
what lets `script-src` avoid `'unsafe-inline'` even though Next streams the page's data through
inline script tags. `'unsafe-eval'` is added under `next dev` and only there, because React uses
`eval` to rebuild server stack traces in the browser; the production policy does not carry it. `style-src` does allow inline, because Framer Motion animates through style
attributes; an injected style cannot execute, which is why that is the one left open. Alongside it:
`nosniff`, `frame-ancestors 'none'` and `X-Frame-Options: DENY`, `no-referrer`, a
`Permissions-Policy` that asks for no device access, and HSTS for once it is behind TLS.
`X-Powered-By` is switched off.

**What is deliberately not here.** No authentication, because the brief describes one operations
lead and a fixed file; anything real would need it, and would need the data to stop being a file in
the repository. No CSRF defence, because nothing accepts a write — the routes answer `GET` and
return `405` to everything else.

**Accessibility** is checked rather than assumed: every control has an accessible name, both tables
use scoped headers and their rows are selected through a real button rather than a click handler on
the `<tr>`, headings run in order, and text meets WCAG AA contrast in both themes. The wall's cells
are deliberately *not* focusable — a hundred and twelve tab stops would bury every control after
them — so each carries its reading as text for a screen reader instead. Motion is removed entirely
under `prefers-reduced-motion`.

## The data had five problems

The brief warned about rough edges. These are the ones I found and what I did about each.

**A duplicate record.** `2026-10-12 / payments-api` appears twice, identical. Deduplicated on date
and service. Left in, it inflated the month by about 681,000 requests.

**Two null latencies.** `media-resize` on 10-05 and `auth-api` on 10-15. The rows are kept and those
days are left out of latency averages. Counting a missing reading as zero would have quietly pulled
p95 down.

**A negative cost.** `search` on 10-09 reads `-130.28`, where the days either side are around `+130`.
It is left out of spend totals and flagged, not flipped to positive. A sign error and a genuine
credit look identical in this file, and I would rather report one day of missing cost than invent a
number.

**A missing day.** `web-gateway` has no record for `2026-10-19` — 29 days, not 30. Nothing is
interpolated. The roster and the table show "13 of 14", and the chart shades that day so the dip in
total traffic is explained rather than mysterious.

**A mislabelled service.** This one is the reason the cleaner is shaped the way it is.

`2026-10-19` carries a record for `Payments-API`, capitalised differently from the `payments-api`
used everywhere else. The obvious fix is to lowercase it and move on. That fix is wrong:

| | requests | p95 | cost |
|---|---|---|---|
| `payments-api` (median) | 82,059 | 180 ms | ~$81 |
| `web-gateway` (median) | 546,868 | 45 ms | ~$132 |
| the `Payments-API` row | 588,035 | 46 ms | $147 |

It is a web-gateway record wearing the wrong name, on the one day web-gateway is missing. And
`2026-10-19` already has a `payments-api` record of its own, so folding it in would have given that
service two entries for one day and multiplied its traffic roughly sevenfold.

So the cleaner normalises case in general, but refuses the merge when the normalised key is already
taken for that date. The record is held out of every total and reported, with the service it most
resembles worked out from the data rather than hardcoded — `clean.js` compares its traffic and
latency against each service's median and only names a match when one is clearly closest.

I have not corrected it. It is a judgement call that belongs to whoever owns the pipeline: if that
reading is right the fix is a relabel, and if it is wrong, silently merging it would corrupt two
services at once.

## Choices worth questioning

**The window opens at fourteen days.** It is a guess at what a morning read wants. Thirty days
shows more and compares against nothing, seven is twitchy. Fourteen is a compromise, and it is the
one number on this page I would most want a real operations lead to argue with.

**p95 is weighted by request volume.** Averaging eight services' p95 values evenly would let
`reports`, at roughly 10,000 requests a day, move the headline as much as `web-gateway` at 546,000.
Weighting is closer to what a user experiences. It is still an approximation — you cannot truly
average percentiles — and the per-service table is the honest view.

**Trends compare the first half of the window against the last.** Simple, and it survives a missing
day without special handling. It is not a regression, so a single bad day near the edge of a short
window can move it. Thresholds are deliberately blunt: a 1.5x move and a floor on the absolute
change, so small services with tiny error counts do not generate noise.

**Nothing is imputed, anywhere.** Missing stays missing and shows as `—`. A dashboard that fills
gaps silently is worse than one that admits them.

## Tests

56 tests over `lib/clean.js`, `lib/metrics.js`, `lib/query.js`, `lib/ratelimit.js`,
`lib/format.js` and `lib/health.js` — the data handling, the request validation, the limiter, the
formatting and the heat scale, which is where the decisions are.

They cover each rough edge above, including that the mislabelled record is *not* merged; the
aggregation rules (nulls skipped rather than zeroed, latency weighting, period comparison, no trend
claims from a short window); the opening window and that it always leaves something to compare
against; the roster, including that a missing day stays a hole rather than becoming a zero; and
every way a request can be refused, including the limiter's window rolling over and
its table of clients staying bounded.

Run `npm test`.

## What I would change with more time

The quarantined record should be a decision the user can make in the page — show the two readings
side by side and let them accept it as web-gateway, accept it as payments-api, or leave it out, with
the headline figures updating to match. Right now the page explains the problem clearly but hands it
back to the reader, and the person best placed to resolve it is the one looking at the screen.

After that: the data is read once at startup, which suits a fixed file and would need a reload path
or a real datastore if the file changed daily.
