/**
 * Lightweight zero-dependency benchmark comparing cold cache MISS vs warm Redis HIT
 * against GET /api/v1/weather.
 *
 * Usage:
 *   API_BASE_URL=http://localhost:4000 node infrastructure/benchmarks/cache-benchmark.mjs
 */

const baseUrl = (process.env.API_BASE_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
const iterations = Number(process.env.ITERATIONS ?? 25);
const url = `${baseUrl}/api/v1/weather?latitude=6.9271&longitude=79.8612&units=metric&forecastDays=7`;

function percentile(sorted, p) {
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

async function timedGet(targetUrl) {
  const start = performance.now();
  const res = await fetch(targetUrl);
  await res.text();
  const durationMs = Math.round((performance.now() - start) * 10) / 10;
  return {
    status: res.status,
    cache: res.headers.get('x-cache') ?? 'UNKNOWN',
    durationMs,
  };
}

async function main() {
  console.log(`Benchmarking ${url} (${iterations} warm iterations after cold probe)...`);
  const cold = await timedGet(url);
  console.log(`Cold request: status=${cold.status} cache=${cold.cache} latency=${cold.durationMs}ms`);

  const warmLatencies = [];
  let hits = 0;

  for (let i = 0; i < iterations; i += 1) {
    const res = await timedGet(url);
    warmLatencies.push(res.durationMs);
    if (res.cache === 'HIT') hits += 1;
  }

  warmLatencies.sort((a, b) => a - b);
  const p50 = percentile(warmLatencies, 50);
  const p95 = percentile(warmLatencies, 95);
  const hitRate = Math.round((hits / iterations) * 1000) / 10;

  console.log(`Warm p50=${p50}ms p95=${p95}ms hitRate=${hitRate}% (${hits}/${iterations})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
