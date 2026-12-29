import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  PAIRS,
  CSV_COLUMNS,
  percentile,
  mean,
  parseCsv,
  rowsToObjects,
  parseModelList,
  resolveModelForFamily,
  isDegradedResponse,
  redactText,
  summarizeSide,
  summarizePair,
  validatePromptSet,
  readCsvRows,
  toCsv,
  runBenchmark,
} from './benchmark-pairs.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(__dirname, 'benchmark-pairs.mjs');
const PROMPT_SET = path.join(__dirname, '..', 'data', 'benchmarks', 'prompt-set-v1.json');
const SENTINEL_KEY = 'sk-bench-SENTINEL-9f3a7c2e';

function makeTempDir(prefix = 'benchmark-pairs-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function runCli(args, env = {}) {
  const cleanEnv = { ...process.env };
  delete cleanEnv.OPENORANGE_API_KEY;
  delete cleanEnv.OPENORANGE_BASE_URL;
  delete cleanEnv.OPENORANGE_MODELS_A;
  delete cleanEnv.OPENORANGE_MODELS_B;
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: path.join(__dirname, '..'),
    env: { ...cleanEnv, ...env },
    encoding: 'utf-8',
  });
}

function listFilesRecursive(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full));
    else out.push(full);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* pure functions                                                      */
/* ------------------------------------------------------------------ */

test('prompt set has 30 prompts split 8/8/7/7 with unique ids', () => {
  const doc = JSON.parse(fs.readFileSync(PROMPT_SET, 'utf-8'));
  const result = validatePromptSet(doc);
  assert.equal(result.total, 30);
  assert.deepEqual(result.counts, { summary: 8, code: 8, 'long-form': 7, structured: 7 });
  assert.equal(new Set(doc.prompts.map((p) => p.id)).size, 30);
  assert.throws(() => validatePromptSet({ prompts: [] }), /exactly 30 prompts/);
  assert.throws(
    () => validatePromptSet({ prompts: doc.prompts.map((p, i) => (i === 0 ? { ...p, category: 'code' } : p)) }),
    /category "summary" must have 8/
  );
});

test('percentile computes p50 and p95 with linear interpolation', () => {
  assert.equal(percentile([100, 200, 300, 400, 500], 0.5), 300);
  assert.equal(percentile([100, 200, 300, 400, 500], 0.95), 480);
  assert.equal(percentile([1, 2, 3, 4], 0.5), 2.5);
  assert.equal(percentile([1, 2, 3, 4], 0.95), 3.85);
  assert.equal(percentile([42], 0.95), 42);
  assert.equal(percentile([], 0.5), null);
  assert.equal(percentile(['10', '', null, 30, 20], 0.5), 20);
  assert.equal(mean([10, 20, 30]), 20);
  assert.equal(mean([]), null);
});

test('summarizeSide computes TTFT p50/p95, mean tokens/s and error rate from ok rows only', () => {
  const rows = [
    { status: 'ok', ttft_ms: '100', tokens_per_sec: '10', tokens_estimated: 'false' },
    { status: 'ok', ttft_ms: '200', tokens_per_sec: '20', tokens_estimated: 'true' },
    { status: 'ok', ttft_ms: '300', tokens_per_sec: '30', tokens_estimated: 'false' },
    { status: 'ok', ttft_ms: '400', tokens_per_sec: '40', tokens_estimated: 'false' },
    { status: 'error', ttft_ms: '', tokens_per_sec: '', tokens_estimated: 'false' },
    { status: 'skipped', ttft_ms: '', tokens_per_sec: '', tokens_estimated: 'false' },
  ];
  const stats = summarizeSide(rows);
  assert.equal(stats.rows, 6);
  assert.equal(stats.ok, 4);
  assert.equal(stats.error, 1);
  assert.equal(stats.skipped, 1);
  assert.equal(stats.ttft_ms_p50, 250);
  assert.equal(stats.ttft_ms_p95, 385);
  assert.equal(stats.tokens_per_sec_mean, 25);
  assert.equal(stats.error_rate, 0.2);
  assert.equal(stats.estimated_token_rows, 1);
});

test('summarizePair reports both sides and completeness per prompt', () => {
  const rows = [
    { prompt_id: 'p1', side: 'A', status: 'ok', ttft_ms: '100', tokens_per_sec: '50', tokens_estimated: 'false' },
    { prompt_id: 'p1', side: 'B', status: 'ok', ttft_ms: '200', tokens_per_sec: '40', tokens_estimated: 'false' },
    { prompt_id: 'p2', side: 'A', status: 'ok', ttft_ms: '300', tokens_per_sec: '60', tokens_estimated: 'false' },
    { prompt_id: 'p2', side: 'B', status: 'error', ttft_ms: '', tokens_per_sec: '', tokens_estimated: 'false' },
  ];
  const summary = summarizePair({
    slug: 'chatgpt-vs-claude',
    sideA: 'chatgpt',
    sideB: 'claude',
    modelA: 'gpt-x',
    modelB: 'claude-y',
    rows,
    promptIds: ['p1', 'p2'],
    promptSetId: 'prompt-set-v1',
    dryRun: true,
    generatedAt: '2026-12-29T05:00:00.000Z',
  });
  assert.equal(summary.schema_version, 'benchmark-pair-summary-v1');
  assert.equal(summary.sides.A.family, 'chatgpt');
  assert.equal(summary.sides.A.ttft_ms_p50, 200);
  assert.equal(summary.sides.A.ttft_ms_p95, 290);
  assert.equal(summary.sides.B.error_rate, 0.5);
  assert.equal(summary.sides.B.ttft_ms_p50, 200);
  assert.equal(summary.prompts_ok_both_sides, 1);
  assert.equal(summary.complete, false);
});

test('CSV round-trip escapes commas, quotes and newlines', () => {
  const rows = [
    {
      prompt_id: 'p1',
      category: 'code',
      side: 'A',
      model: 'm1',
      ttft_ms: 100,
      total_ms: 200,
      output_tokens: 10,
      tokens_per_sec: 50,
      status: 'error',
      error: 'HTTP 500: "bad", line1\nline2',
      checked_at: '2026-12-29T05:00:00.000Z',
      tokens_estimated: 'false',
    },
  ];
  const csv = toCsv(rows);
  assert.equal(csv.split('\n')[0], CSV_COLUMNS.join(','));
  const parsed = rowsToObjects(parseCsv(csv));
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].error, rows[0].error);
  assert.equal(parsed[0].ttft_ms, '100');
});

test('model lists support family=model tags and untagged fallback', () => {
  const entries = parseModelList('chatgpt=gpt-5.1, claude=claude-sonnet-4-5 ,gemini/gemini-2.5-pro');
  assert.deepEqual(entries, [
    { family: 'chatgpt', model: 'gpt-5.1' },
    { family: 'claude', model: 'claude-sonnet-4-5' },
    { family: null, model: 'gemini/gemini-2.5-pro' },
  ]);
  assert.equal(resolveModelForFamily(entries, 'chatgpt'), 'gpt-5.1');
  // untagged entry acts as the fallback for any family without a tagged model
  assert.equal(resolveModelForFamily(entries, 'gemini'), 'gemini/gemini-2.5-pro');
  assert.equal(resolveModelForFamily(entries, 'deepseek'), 'gemini/gemini-2.5-pro');
  assert.equal(resolveModelForFamily(parseModelList('only-model'), 'chatgpt'), 'only-model');
  const taggedOnly = parseModelList('chatgpt=gpt-5.1,claude=claude-sonnet-4-5');
  assert.equal(resolveModelForFamily(taggedOnly, 'deepseek'), null);
});

test('degraded detection and redaction helpers', () => {
  assert.equal(isDegradedResponse(503, ''), true);
  assert.equal(isDegradedResponse(500, 'oops'), true);
  assert.equal(isDegradedResponse(200, '{"status":"degraded"}'), true);
  assert.equal(isDegradedResponse(429, 'No capacity available'), true);
  assert.equal(isDegradedResponse(200, '{"data":[]}'), false);
  assert.equal(isDegradedResponse(429, 'rate limit'), false);
  assert.equal(redactText('Bearer sk-secret-123 failed', 'sk-secret-123'), 'Bearer redacted failed');
  assert.equal(redactText('no secret here', ''), 'no secret here');
});

/* ------------------------------------------------------------------ */
/* CLI dry-run                                                         */
/* ------------------------------------------------------------------ */

const fullDryRunDir = makeTempDir();
const fullDryRun = runCli(['--dry-run', '--out-dir', fullDryRunDir], {
  OPENORANGE_API_KEY: SENTINEL_KEY,
  OPENORANGE_MODELS_A: 'chatgpt=gpt-5-dry,claude=claude-dry',
  OPENORANGE_MODELS_B: 'claude=claude-dry,gemini=gemini-dry,deepseek=deepseek-dry',
});

test('dry-run CLI exits 0 and writes CSV + summary for all 4 pairs', () => {
  assert.equal(fullDryRun.status, 0, fullDryRun.stderr);
  assert.equal(PAIRS.length, 4);
  for (const pair of PAIRS) {
    const csvPath = path.join(fullDryRunDir, `${pair.slug}.csv`);
    const summaryPath = path.join(fullDryRunDir, `${pair.slug}.summary.json`);
    assert.ok(fs.existsSync(csvPath), `missing ${csvPath}`);
    assert.ok(fs.existsSync(summaryPath), `missing ${summaryPath}`);

    const raw = fs.readFileSync(csvPath, 'utf-8');
    const lines = raw.trimEnd().split('\n');
    assert.equal(lines[0], CSV_COLUMNS.join(','));
    assert.equal(lines.length, 61, 'header + 30 prompts x 2 sides');
    assert.equal(
      lines.some((l) => /^(summary|p50|p95|mean|total|stats)\b/i.test(l)),
      false,
      'stats must not be mixed into CSV'
    );

    const rows = readCsvRows(csvPath);
    assert.equal(rows.length, 60);
    const seen = new Set();
    for (const row of rows) {
      for (const col of CSV_COLUMNS) assert.ok(col in row, `missing column ${col}`);
      assert.ok(['A', 'B'].includes(row.side));
      assert.ok(['ok', 'error', 'skipped'].includes(row.status));
      assert.ok(!seen.has(`${row.prompt_id}|${row.side}`), 'duplicate prompt/side row');
      seen.add(`${row.prompt_id}|${row.side}`);
      assert.ok(!Number.isNaN(Date.parse(row.checked_at)), 'checked_at must be ISO date');
      if (row.status === 'ok') {
        assert.ok(Number.isFinite(Number(row.ttft_ms)) && Number(row.ttft_ms) > 0);
        assert.ok(Number.isFinite(Number(row.total_ms)) && Number(row.total_ms) >= Number(row.ttft_ms));
        assert.ok(Number.isFinite(Number(row.output_tokens)) && Number(row.output_tokens) > 0);
        assert.ok(Number.isFinite(Number(row.tokens_per_sec)) && Number(row.tokens_per_sec) > 0);
        assert.equal(row.error, '');
        assert.ok(['true', 'false'].includes(row.tokens_estimated));
      } else if (row.status === 'error') {
        assert.ok(row.error.length > 0);
      }
    }
    assert.ok(rows.some((r) => r.status === 'ok'));
    assert.ok(rows.some((r) => r.status === 'error'), 'sample data should exercise error rows');

    const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8'));
    assert.equal(summary.schema_version, 'benchmark-pair-summary-v1');
    assert.equal(summary.slug, pair.slug);
    assert.equal(summary.prompt_set_id, 'prompt-set-v1');
    assert.equal(summary.prompt_count, 30);
    assert.equal(summary.dry_run, true);
    assert.equal(summary.sides.A.family, pair.sideA);
    assert.equal(summary.sides.B.family, pair.sideB);
    for (const side of ['A', 'B']) {
      const s = summary.sides[side];
      assert.equal(s.ok + s.error + s.skipped, 30);
      assert.ok(Number.isFinite(s.ttft_ms_p50));
      assert.ok(Number.isFinite(s.ttft_ms_p95));
      assert.ok(s.ttft_ms_p95 >= s.ttft_ms_p50);
      assert.ok(Number.isFinite(s.tokens_per_sec_mean));
      assert.ok(s.error_rate >= 0 && s.error_rate <= 1);
      assert.ok(Number.isInteger(s.estimated_token_rows));
    }
    // summary numbers match recomputation from CSV
    const recomputedA = summarizeSide(rows.filter((r) => r.side === 'A'));
    assert.equal(summary.sides.A.ttft_ms_p50, recomputedA.ttft_ms_p50);
    assert.equal(summary.sides.A.ttft_ms_p95, recomputedA.ttft_ms_p95);
    assert.equal(summary.sides.A.tokens_per_sec_mean, recomputedA.tokens_per_sec_mean);
    assert.equal(summary.sides.A.error_rate, recomputedA.error_rate);
  }
  assert.equal(fullDryRun.stdout.includes('key=redacted'), true);
  assert.equal(fullDryRun.stdout.includes(SENTINEL_KEY), false);
  assert.equal(fullDryRun.stderr.includes(SENTINEL_KEY), false);
});

test('dry-run resume skips ok rows and retries only error rows', () => {
  const pair = PAIRS[0];
  const csvPath = path.join(fullDryRunDir, `${pair.slug}.csv`);
  const before = readCsvRows(csvPath);
  const okBefore = before.filter((r) => r.status === 'ok');
  const errBefore = before.filter((r) => r.status === 'error');
  assert.ok(errBefore.length > 0);

  const rerun = runCli(['--dry-run', '--pair', pair.slug, '--out-dir', fullDryRunDir], {
    OPENORANGE_API_KEY: SENTINEL_KEY,
  });
  assert.equal(rerun.status, 0, rerun.stderr);
  assert.ok(
    rerun.stdout.includes(`resume_skipped=${okBefore.length}`),
    `expected resume_skipped=${okBefore.length} in:\n${rerun.stdout}`
  );
  assert.ok(rerun.stdout.includes(`attempted=${errBefore.length}`), `expected attempted=${errBefore.length}`);
  const rowLogs = rerun.stdout.split('\n').filter((l) => l.startsWith('benchmark row '));
  assert.equal(rowLogs.length, errBefore.length);

  const after = readCsvRows(csvPath);
  assert.equal(after.length, before.length);
  for (const old of okBefore) {
    const kept = after.find((r) => r.prompt_id === old.prompt_id && r.side === old.side);
    assert.equal(kept.checked_at, old.checked_at, 'ok rows must be kept untouched');
    assert.equal(kept.ttft_ms, old.ttft_ms);
  }
  for (const old of errBefore) {
    const retried = after.find((r) => r.prompt_id === old.prompt_id && r.side === old.side);
    assert.notEqual(retried.checked_at, old.checked_at, 'error rows must be re-attempted');
  }
});

test('existing ok row is preserved while an error row is replaced and summary recomputed', () => {
  const dir = makeTempDir();
  const slug = 'chatgpt-vs-claude';
  const oldOk = {
    prompt_id: 'sum-01',
    category: 'summary',
    side: 'A',
    model: 'manual-model',
    ttft_ms: 12345,
    total_ms: 23456,
    output_tokens: 111,
    tokens_per_sec: 9.87,
    status: 'ok',
    error: '',
    checked_at: '2026-01-01T00:00:00.000Z',
    tokens_estimated: 'false',
  };
  const oldError = {
    prompt_id: 'sum-01',
    category: 'summary',
    side: 'B',
    model: 'manual-model',
    ttft_ms: '',
    total_ms: '',
    output_tokens: '',
    tokens_per_sec: '',
    status: 'error',
    error: 'HTTP 500',
    checked_at: '2026-01-01T00:00:00.000Z',
    tokens_estimated: 'false',
  };
  fs.writeFileSync(path.join(dir, `${slug}.csv`), toCsv([oldOk, oldError]), 'utf-8');

  const res = runCli(['--dry-run', '--pair', slug, '--limit', '1', '--out-dir', dir]);
  assert.equal(res.status, 0, res.stderr);
  const rows = readCsvRows(path.join(dir, `${slug}.csv`));
  assert.equal(rows.length, 2);
  const a = rows.find((r) => r.side === 'A');
  const b = rows.find((r) => r.side === 'B');
  assert.equal(a.ttft_ms, '12345');
  assert.equal(a.checked_at, '2026-01-01T00:00:00.000Z');
  assert.notEqual(b.checked_at, '2026-01-01T00:00:00.000Z');
  assert.equal(b.error === 'HTTP 500', false);
  const summary = JSON.parse(fs.readFileSync(path.join(dir, `${slug}.summary.json`), 'utf-8'));
  assert.equal(summary.sides.A.ok, 1);
  assert.equal(summary.sides.A.ttft_ms_p50, 12345);
});

test('--limit and --pair restrict the run to the selected prompts and pair', () => {
  const dir = makeTempDir();
  const res = runCli(['--dry-run', '--pair', 'claude-vs-deepseek', '--limit', '2', '--out-dir', dir], {
    OPENORANGE_MODELS_A: 'claude=claude-dry',
    OPENORANGE_MODELS_B: 'deepseek=deepseek-dry',
  });
  assert.equal(res.status, 0, res.stderr);
  const files = fs.readdirSync(dir).sort();
  assert.deepEqual(files, ['claude-vs-deepseek.csv', 'claude-vs-deepseek.summary.json']);
  const rows = readCsvRows(path.join(dir, 'claude-vs-deepseek.csv'));
  assert.equal(rows.length, 4);
  assert.deepEqual([...new Set(rows.map((r) => r.prompt_id))].sort(), ['sum-01', 'sum-02'].sort());
  const summary = JSON.parse(fs.readFileSync(path.join(dir, 'claude-vs-deepseek.summary.json'), 'utf-8'));
  assert.equal(summary.dry_run, true);
  assert.equal(summary.sides.A.model, 'claude-dry');
  assert.equal(summary.sides.B.model, 'deepseek-dry');
  assert.equal(summary.complete, false);
});

test('unknown pair and bad flags fail with exit code 1', () => {
  const badPair = runCli(['--dry-run', '--pair', 'nope-vs-nobody']);
  assert.equal(badPair.status, 1);
  assert.match(badPair.stderr, /unknown pair/);
  const badFlag = runCli(['--dry-run', '--wat']);
  assert.equal(badFlag.status, 1);
  assert.match(badFlag.stderr, /unknown argument/);
  const badLimit = runCli(['--dry-run', '--limit', '0']);
  assert.equal(badLimit.status, 1);
  assert.match(badLimit.stderr, /--limit/);
});

/* ------------------------------------------------------------------ */
/* key safety                                                          */
/* ------------------------------------------------------------------ */

test('API key never appears in logs or output artifacts', () => {
  const dir = makeTempDir();
  const res = runCli(['--dry-run', '--pair', 'claude-vs-gemini', '--limit', '3', '--out-dir', dir], {
    OPENORANGE_API_KEY: SENTINEL_KEY,
    OPENORANGE_BASE_URL: 'https://man.openorange.cloud/v1',
    OPENORANGE_MODELS_A: `claude=claude-dry`,
    OPENORANGE_MODELS_B: `gemini=gemini-dry`,
  });
  assert.equal(res.status, 0, res.stderr);
  assert.ok(res.stdout.includes('key=redacted'));
  assert.equal(res.stdout.includes(SENTINEL_KEY), false);
  assert.equal(res.stderr.includes(SENTINEL_KEY), false);
  const files = listFilesRecursive(dir);
  assert.ok(files.length >= 2);
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    assert.equal(content.includes(SENTINEL_KEY), false, `key leaked into ${file}`);
    assert.equal(content.includes('sk-bench-SENTINEL'), false, `key prefix leaked into ${file}`);
  }
});

/* ------------------------------------------------------------------ */
/* health check + stubbed network runs                                 */
/* ------------------------------------------------------------------ */

function stubEnv() {
  return {
    OPENORANGE_API_KEY: SENTINEL_KEY,
    OPENORANGE_BASE_URL: 'https://man.openorange.cloud/v1',
    OPENORANGE_MODELS_A: 'chatgpt=gpt-stub',
    OPENORANGE_MODELS_B: 'claude=claude-stub',
  };
}

function sseResponse(text, usageTokens) {
  const chunks = [
    `data: ${JSON.stringify({ choices: [{ delta: { content: text.slice(0, 3) } }] })}`,
    '',
    `data: ${JSON.stringify({
      choices: [{ delta: { content: text.slice(3) } }],
      ...(usageTokens ? { usage: { completion_tokens: usageTokens } } : {}),
    })}`,
    '',
    'data: [DONE]',
    '',
  ].join('\n');
  return new Response(chunks, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

test('health check 5xx / degraded marks run skipped with exit code 2 and writes nothing', async () => {
  for (const scenario of [
    { status: 503, body: '{"error":"Service Unavailable"}' },
    { status: 200, body: '{"status":"degraded"}' },
    { status: 200, body: 'No capacity for this model pool' },
  ]) {
    const dir = makeTempDir();
    const logs = [];
    let fetchCalls = 0;
    const fetchImpl = async () => {
      fetchCalls += 1;
      return new Response(scenario.body, { status: scenario.status, headers: { 'content-type': 'application/json' } });
    };
    const result = await runBenchmark({
      dryRun: false,
      pairSlug: 'chatgpt-vs-claude',
      limit: 1,
      outDir: dir,
      promptSetPath: PROMPT_SET,
      env: stubEnv(),
      log: (line) => logs.push(line),
      fetchImpl,
    });
    assert.equal(result.exitCode, 2);
    assert.equal(result.skipped, true);
    assert.equal(fetchCalls, 1, 'only the health check should run');
    assert.deepEqual(fs.readdirSync(dir), [], 'no CSV or summary may be written on degraded');
    const joined = logs.join('\n');
    assert.ok(joined.includes('status=skipped'));
    assert.ok(joined.includes('key=redacted'));
    assert.equal(joined.includes(SENTINEL_KEY), false);
  }
});

test('health check 401 returns exit code 1 without writing artifacts', async () => {
  const dir = makeTempDir();
  const logs = [];
  const result = await runBenchmark({
    dryRun: false,
    pairSlug: 'chatgpt-vs-claude',
    limit: 1,
    outDir: dir,
    promptSetPath: PROMPT_SET,
    env: stubEnv(),
    log: (line) => logs.push(line),
    fetchImpl: async () =>
      new Response(`{"error":"invalid api key ${SENTINEL_KEY}"}`, {
        status: 401,
        headers: { 'content-type': 'application/json' },
      }),
  });
  assert.equal(result.exitCode, 1);
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.equal(logs.join('\n').includes(SENTINEL_KEY), false);
});

test('mid-run degraded response stops the run with exit code 2 and writes no error row', async () => {
  const dir = makeTempDir();
  const logs = [];
  const result = await runBenchmark({
    dryRun: false,
    pairSlug: 'chatgpt-vs-claude',
    limit: 1,
    outDir: dir,
    promptSetPath: PROMPT_SET,
    env: stubEnv(),
    log: (line) => logs.push(line),
    fetchImpl: async (url) => {
      if (String(url).endsWith('/models')) {
        return new Response('{"data":[{"id":"gpt-stub"}]}', { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('{"error":"No capacity"}', { status: 503, headers: { 'content-type': 'application/json' } });
    },
  });
  assert.equal(result.exitCode, 2);
  assert.equal(result.skipped, true);
  assert.equal(fs.existsSync(path.join(dir, 'chatgpt-vs-claude.csv')), false, 'no error row should be written');
  assert.ok(logs.join('\n').includes('reason=degraded'));
});

test('real run parses SSE usage, records TTFT and tokens/s, and flags estimated tokens', async () => {
  const dir = makeTempDir();
  const logs = [];
  let calls = 0;
  const result = await runBenchmark({
    dryRun: false,
    pairSlug: 'chatgpt-vs-claude',
    limit: 1,
    outDir: dir,
    promptSetPath: PROMPT_SET,
    env: stubEnv(),
    log: (line) => logs.push(line),
    fetchImpl: async (url, init) => {
      if (String(url).endsWith('/models')) {
        return new Response('{"data":[{"id":"gpt-stub"}]}', { status: 200, headers: { 'content-type': 'application/json' } });
      }
      calls += 1;
      const body = JSON.parse(init.body);
      assert.equal(body.stream, true);
      assert.equal(body.model, calls === 1 ? 'gpt-stub' : 'claude-stub');
      if (calls === 1) return sseResponse('Hello from stub', 12);
      return sseResponse('No usage chunk here', null);
    },
  });
  assert.equal(result.exitCode, 0);
  assert.equal(result.skipped, false);
  const rows = readCsvRows(path.join(dir, 'chatgpt-vs-claude.csv'));
  assert.equal(rows.length, 2);
  const a = rows.find((r) => r.side === 'A');
  const b = rows.find((r) => r.side === 'B');
  assert.equal(a.status, 'ok');
  assert.equal(a.output_tokens, '12');
  assert.equal(a.tokens_estimated, 'false');
  assert.ok(Number(a.ttft_ms) > 0);
  assert.ok(Number(a.total_ms) >= Number(a.ttft_ms));
  assert.equal(b.status, 'ok');
  assert.equal(b.tokens_estimated, 'true');
  assert.ok(Number(b.output_tokens) > 0);
  const csvText = fs.readFileSync(path.join(dir, 'chatgpt-vs-claude.csv'), 'utf-8');
  assert.equal(csvText.includes(SENTINEL_KEY), false);
  const summary = JSON.parse(fs.readFileSync(path.join(dir, 'chatgpt-vs-claude.summary.json'), 'utf-8'));
  assert.equal(summary.dry_run, false);
  assert.equal(summary.sides.A.model, 'gpt-stub');
  assert.equal(summary.sides.B.model, 'claude-stub');
  assert.equal(summary.sides.B.estimated_token_rows, 1);
});

test('real run requires OPENORANGE_API_KEY', async () => {
  const dir = makeTempDir();
  await assert.rejects(
    () =>
      runBenchmark({
        dryRun: false,
        pairSlug: 'chatgpt-vs-claude',
        limit: 1,
        outDir: dir,
        promptSetPath: PROMPT_SET,
        env: { OPENORANGE_MODELS_A: 'gpt-x', OPENORANGE_MODELS_B: 'claude-y' },
        log: () => {},
        fetchImpl: async () => {
          throw new Error('should not fetch');
        },
      }),
    /OPENORANGE_API_KEY is required/
  );
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('real run fails clearly when a pair side has no model configured', async () => {
  const dir = makeTempDir();
  await assert.rejects(
    () =>
      runBenchmark({
        dryRun: false,
        pairSlug: 'claude-vs-deepseek',
        limit: 1,
        outDir: dir,
        promptSetPath: PROMPT_SET,
        env: {
          OPENORANGE_API_KEY: SENTINEL_KEY,
          OPENORANGE_MODELS_A: 'claude=claude-x',
          OPENORANGE_MODELS_B: 'gemini=gemini-x',
        },
        log: () => {},
        fetchImpl: async () =>
          new Response('{"data":[]}', { status: 200, headers: { 'content-type': 'application/json' } }),
      }),
    /missing model for pair claude-vs-deepseek/
  );
});

test('ad-hoc pair spec slug:familyA:familyB runs a pool-limited pair', () => {
  const dir = makeTempDir();
  const res = runCli(['--dry-run', '--pair', 'claude-vs-openai-luna:claude:openai-luna', '--limit', '2', '--out-dir', dir], {
    OPENORANGE_MODELS_A: 'claude=claude-dry',
    OPENORANGE_MODELS_B: 'openai-luna=gpt-luna-dry',
  });
  assert.equal(res.status, 0, res.stderr);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['claude-vs-openai-luna.csv', 'claude-vs-openai-luna.summary.json']);
  const summary = JSON.parse(fs.readFileSync(path.join(dir, 'claude-vs-openai-luna.summary.json'), 'utf-8'));
  assert.equal(summary.slug, 'claude-vs-openai-luna');
  assert.equal(summary.sides.A.family, 'claude');
  assert.equal(summary.sides.B.family, 'openai-luna');
  assert.equal(summary.sides.B.model, 'gpt-luna-dry');
});
test('ad-hoc pair spec without a model for one side still fails clearly', async () => {
  const dir = makeTempDir();
  await assert.rejects(
    () =>
      runBenchmark({
        dryRun: false,
        pairSlug: 'claude-vs-openai-luna:claude:openai-luna',
        limit: 1,
        outDir: dir,
        promptSetPath: PROMPT_SET,
        env: {
          OPENORANGE_API_KEY: SENTINEL_KEY,
          OPENORANGE_MODELS_A: 'claude=claude-x',
          OPENORANGE_MODELS_B: 'gemini=gemini-x',
        },
        log: () => {},
        fetchImpl: async () =>
          new Response('{"data":[]}', { status: 200, headers: { 'content-type': 'application/json' } }),
      }),
    /missing model for pair claude-vs-openai-luna/
  );
});
