// Lab 10, rozszerzenie: pomiar wydajności na LOKALNEJ bazie testowej shop_test.
//
//   npm run build        # część B mierzy zbudowaną aplikację (next start)
//   npm run bench        # albo: npm run bench -- --skip-http
//
// Część A (warstwa danych, w procesie): repozytorium katalogu przez PrismaPg + pg.Pool
//   dla różnych `max` puli. Pierwsze zapytanie (zimne: nowa pula, pierwsze połączenie,
//   inicjalizacja klienta) osobno, potem kolejne rundy przy stałej współbieżności.
//   Zużycie puli: totalCount (otwarte połączenia) i waitingCount (żądania czekające
//   na wolne połączenie) próbkowane co 2 ms.
// Część B (HTTP): `next start` na porcie 3100 z DATABASE_URL = shop_test i
//   application_name=lab10-bench; pierwsze żądanie po starcie serwera osobno, potem
//   rundy współbieżnych żądań do katalogu, szczegółów i /api/products. Liczba połączeń
//   serwera odczytywana z pg_stat_activity (po stronie bazy).
//
// Nigdy nie łączy się z Production: wymaga TEST_DATABASE_URL wskazującego shop_test
// na localhost. Wyniki: stdout + docs/bench-results.json.
import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import os from "node:os";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client.ts";
import { createPrismaProductRepository } from "../lib/products/prisma-repository.ts";
import { seedCatalog } from "../prisma/seed-catalog.ts";

const APP_NAME = "lab10-bench";
const PORT = 3100;

function testUrl(): string {
  const raw = process.env.TEST_DATABASE_URL;
  if (!raw) throw new Error("Brak TEST_DATABASE_URL w .env.");
  const url = new URL(raw);
  if (url.pathname !== "/shop_test" || !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("Pomiar tylko na lokalnej bazie shop_test (TEST_DATABASE_URL).");
  }
  return raw;
}

function withAppName(raw: string): string {
  const url = new URL(raw);
  url.searchParams.set("application_name", APP_NAME);
  return url.toString();
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function stats(samples: number[]) {
  const s = [...samples].sort((a, b) => a - b);
  const q = (p: number) => s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
  const avg = s.reduce((a, b) => a + b, 0) / s.length;
  const r = (x: number) => Math.round(x * 10) / 10;
  return { n: s.length, min: r(s[0]), p50: r(q(50)), p95: r(q(95)), max: r(s[s.length - 1]), avg: r(avg) };
}

/** `total` zadań przy stałej współbieżności `concurrency`. */
async function runConcurrent(total: number, concurrency: number, task: (i: number) => Promise<void>) {
  const times: number[] = [];
  let next = 0;
  const started = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < total) {
        const i = next++;
        const t0 = performance.now();
        await task(i);
        times.push(performance.now() - t0);
      }
    })
  );
  const wall = performance.now() - started;
  return { ...stats(times), rps: Math.round((total / wall) * 1000) };
}

// ------------------------------------------------------------------ część A
async function benchDataLayer(url: string) {
  const rounds = 3;
  const total = 200;
  const concurrency = 20;
  const results = [];
  for (const max of [1, 3, 10]) {
    const pool = new pg.Pool({ connectionString: url, max, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 10_000 });
    const prisma = new PrismaClient({ adapter: new PrismaPg(pool, { disposeExternalPool: true }) });
    const repo = createPrismaProductRepository(prisma);
    let maxTotal = 0;
    let maxWaiting = 0;
    const sampler = setInterval(() => {
      maxTotal = Math.max(maxTotal, pool.totalCount);
      maxWaiting = Math.max(maxWaiting, pool.waitingCount);
    }, 2);

    const t0 = performance.now();
    await repo.getProducts({ sort: "name" });
    const first = Math.round((performance.now() - t0) * 10) / 10;

    const criteria = [{ sort: "name" as const }, { type: "cpu" as const, sort: "newest" as const }, { stock: "available" as const }];
    const roundStats = [];
    for (let r = 1; r <= rounds; r++) {
      roundStats.push(
        await runConcurrent(total, concurrency, async (i) => {
          if (i % 4 === 3) await repo.getProductById((i % 100) + 1);
          else await repo.getProducts(criteria[i % 3]);
        })
      );
    }
    clearInterval(sampler);
    await prisma.$disconnect();
    results.push({ poolMax: max, firstMs: first, rounds: roundStats, maxOpenConnections: maxTotal, maxWaiting });
  }
  return { total, concurrency, rounds, results };
}

// ------------------------------------------------------------------ część B
async function waitForServer(child: ChildProcess, base: string) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error("next start zakończył się przedwcześnie.");
    try {
      const res = await fetch(`${base}/about`);
      if (res.ok) return;
    } catch {
      /* jeszcze nie słucha */
    }
    await sleep(100);
  }
  throw new Error("Serwer nie wystartował w 30 s.");
}

async function benchHttp(url: string) {
  const poolMax = 3;
  const base = `http://127.0.0.1:${PORT}`;
  const child = spawn("npx", ["--no-install", "next", "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    env: { ...process.env, DATABASE_URL: withAppName(url), DB_POOL_MAX: String(poolMax), NODE_ENV: "production" },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr?.on("data", (d) => (stderr += d));

  const observer = new pg.Client({ connectionString: url });
  await observer.connect();
  const connCount = async () => {
    const { rows } = await observer.query(
      "select count(*)::int n from pg_stat_activity where datname = current_database() and application_name = $1",
      [APP_NAME]
    );
    return rows[0].n as number;
  };

  try {
    const t0 = performance.now();
    await waitForServer(child, base);
    const serverReadyMs = Math.round(performance.now() - t0);

    // pierwsze żądanie z bazą po starcie procesu: ładowanie modułów, nowa pula, 1. połączenie
    const t1 = performance.now();
    const firstRes = await fetch(`${base}/product-list`);
    await firstRes.text();
    const firstMs = Math.round((performance.now() - t1) * 10) / 10;
    if (!firstRes.ok) throw new Error(`/product-list -> ${firstRes.status}`);

    const paths = ["/product-list", "/product-list?type=gpu&sort=newest", "/product-list/42", "/api/products?type=ram"];
    const total = 200;
    const concurrency = 10;
    const rounds = [];
    let maxConn = 0;
    let errors = 0;
    for (let r = 1; r <= 3; r++) {
      const sampler = setInterval(() => connCount().then((n) => (maxConn = Math.max(maxConn, n))).catch(() => {}), 25);
      rounds.push(
        await runConcurrent(total, concurrency, async (i) => {
          const res = await fetch(base + paths[i % paths.length]);
          await res.arrayBuffer();
          if (!res.ok) errors++;
        })
      );
      clearInterval(sampler);
    }
    await sleep(6_000); // > idleTimeoutMillis (5 s)
    const connAfterIdle = await connCount();
    return { poolMax, serverReadyMs, firstMs, total, concurrency, paths, rounds, maxConn, connAfterIdle, errors };
  } catch (e) {
    console.error(stderr.slice(-2000));
    throw e;
  } finally {
    child.kill("SIGTERM");
    await observer.end();
  }
}

// ------------------------------------------------------------------ main
const url = testUrl();
const skipHttp = process.argv.includes("--skip-http");

// Dane testowe: katalog w shop_test (upsert; konta i koszyki bez zmian).
{
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool, { disposeExternalPool: true }) });
  const raw = JSON.parse(await readFile(new URL("../data/products.json", import.meta.url), "utf8"));
  await seedCatalog(prisma, raw);
  const n = await prisma.product.count();
  await prisma.$disconnect();
  if (n !== 100) throw new Error(`shop_test: oczekiwano 100 produktów, jest ${n}.`);
}

const pgVersion = await (async () => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  const { rows } = await c.query("select current_setting('server_version') v, current_setting('max_connections') m");
  await c.end();
  return rows[0] as { v: string; m: string };
})();

const conditions = {
  date: new Date().toISOString(),
  node: process.version,
  cpu: os.cpus()[0]?.model,
  cores: os.cpus().length,
  postgres: pgVersion.v,
  maxConnections: Number(pgVersion.m),
  database: "shop_test (Docker, 127.0.0.1:5433), 100 produktów",
};
console.log("Warunki:", conditions);

const dataLayer = await benchDataLayer(url);
console.log("\nA. Warstwa danych (repozytorium Prisma):");
console.log(`   ${dataLayer.rounds} rundy x ${dataLayer.total} zapytań, współbieżność ${dataLayer.concurrency}`);
for (const r of dataLayer.results) {
  console.log(`   pool max=${r.poolMax}: pierwsze ${r.firstMs} ms; max otwartych ${r.maxOpenConnections}, max czekających ${r.maxWaiting}`);
  r.rounds.forEach((s, i) => console.log(`     runda ${i + 1}: p50 ${s.p50} ms, p95 ${s.p95} ms, max ${s.max} ms, ${s.rps} zapytań/s`));
}

let http = null;
if (!skipHttp) {
  http = await benchHttp(url);
  console.log(`\nB. HTTP (next start, DB_POOL_MAX=${http.poolMax}):`);
  console.log(`   start serwera ${http.serverReadyMs} ms; pierwsze żądanie /product-list ${http.firstMs} ms`);
  console.log(`   3 rundy x ${http.total} żądań, współbieżność ${http.concurrency}, ścieżki: ${http.paths.join(", ")}`);
  http.rounds.forEach((s, i) => console.log(`     runda ${i + 1}: p50 ${s.p50} ms, p95 ${s.p95} ms, max ${s.max} ms, ${s.rps} req/s`));
  console.log(`   połączenia serwera z bazą: max ${http.maxConn}; po 6 s bezczynności ${http.connAfterIdle}; błędy HTTP ${http.errors}`);
}

await writeFile(new URL("../docs/bench-results.json", import.meta.url), JSON.stringify({ conditions, dataLayer, http }, null, 2) + "\n");
console.log("\nZapisano docs/bench-results.json");
