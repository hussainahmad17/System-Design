// Read-only load test for https://scalecart.duckdns.org
// Usage: node load.mjs <scenario> <conc1,conc2,...> <seconds>
const BASE = "https://scalecart.duckdns.org";
const CATS = ["leather-jackets", "shoes", "watches", "sunglasses", "clothing"];
const SORTS = ["best-selling", "newest", "price-asc", "price-desc"];

const scenarios = {
  // Nginx only: static index.html
  static: () => "/",
  // Node + Redis: the same cached list every time (best case)
  cached: () => "/api/v1/products?limit=12",
  // Node only (no DB, no Redis): the cost of Node + Nginx itself
  health: () => "/health",
  // Realistic browsing: 20 different first pages (5 categories x 4 sorts) -> mostly cache hits after warm-up
  browse: () =>
    `/api/v1/products?limit=12&category=${CATS[(Math.random() * 5) | 0]}&sort=${SORTS[(Math.random() * 4) | 0]}`,
};

const pct = (a, p) => a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))];

async function stage(pathFn, conc, secs) {
  const lat = [], codes = {}, cache = {}, ups = {};
  let errors = 0;
  const end = Date.now() + secs * 1000;
  async function worker() {
    while (Date.now() < end) {
      const t = performance.now();
      try {
        const r = await fetch(BASE + pathFn(), { signal: AbortSignal.timeout(10_000) });
        await r.arrayBuffer();
        lat.push(performance.now() - t);
        codes[r.status] = (codes[r.status] ?? 0) + 1;
        const c = r.headers.get("x-cache"); if (c) cache[c] = (cache[c] ?? 0) + 1;
        const u = r.headers.get("x-upstream"); if (u) ups[u] = (ups[u] ?? 0) + 1;
        if (r.status >= 500 || r.status === 429) errors++;
      } catch (e) {
        errors++; codes[e.name] = (codes[e.name] ?? 0) + 1;
      }
    }
  }
  const t0 = performance.now();
  await Promise.all(Array.from({ length: conc }, worker));
  const elapsed = (performance.now() - t0) / 1000;
  lat.sort((a, b) => a - b);
  const total = lat.length + (codes.TimeoutError ?? 0) + (codes.TypeError ?? 0);
  const res = {
    conc, rps: +(lat.length / elapsed).toFixed(1), n: total,
    p50: Math.round(pct(lat, 50)), p95: Math.round(pct(lat, 95)), p99: Math.round(pct(lat, 99)), max: Math.round(lat.at(-1) ?? 0),
    errPct: +((errors / Math.max(1, total)) * 100).toFixed(2), codes, cache, ups,
  };
  console.log(JSON.stringify(res));
  return res;
}

const [, , name, concs, secs] = process.argv;
for (const c of concs.split(",").map(Number)) {
  const r = await stage(scenarios[name], c, Number(secs));
  if (r.errPct > 5 || r.p95 > 5000) { console.log(`STOP: limit hit at ${c} concurrent`); break; }
  await new Promise((r) => setTimeout(r, 3000)); // let the server cool down
}
