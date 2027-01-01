import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_MODEL,
  loadConfig,
  main,
  parseArgs,
  redact,
  runAssist,
  summaryLine,
  validateTasks,
  writeResult,
} from './deepseek-assist.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.join(HERE, 'deepseek-assist.mjs');
const FAKE_SECRET = 'sk-test-secret-123456';

async function makeTmpDir(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'deepseek-assist-test-'));
  t.after(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });
  return dir;
}

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
    body: { cancel: async () => {} },
  };
}

function okPayload(content, usage = { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }) {
  return { choices: [{ index: 0, message: { role: 'assistant', content } }], usage };
}

function captureLog() {
  const lines = [];
  return { lines, log: (line) => lines.push(line) };
}

function testEnv(extra = {}) {
  return {
    DEEPSEEK_API_KEY: FAKE_SECRET,
    DEEPSEEK_BASE_URL: 'https://api.deepseek.com/',
    ...extra,
  };
}

function captureCli() {
  const out = [];
  const err = [];
  return {
    out,
    err,
    stdout: (line) => out.push(line),
    stderr: (line) => err.push(line),
  };
}

async function writeTasks(dir, tasks) {
  const file = path.join(dir, 'tasks.json');
  await fs.writeFile(file, JSON.stringify(tasks), 'utf8');
  return file;
}

// ---------------------------------------------------------------------------
// 1. Missing key: graceful skip, exit 0, no request, clear metadata
// ---------------------------------------------------------------------------
test('missing key: graceful skip with exit 0, skipped metadata and zero requests', async (t) => {
  const dir = await makeTmpDir(t);
  const input = await writeTasks(dir, [{ id: 'a', prompt: 'hello' }]);
  const output = path.join(dir, 'out', 'result.json');
  const caps = captureCli();
  let fetchCalls = 0;
  const code = await main(['--input', input, '--output', output], {
    env: { DEEPSEEK_API_KEY: '' },
    fetchImpl: async () => {
      fetchCalls += 1;
      throw new Error('must not be called');
    },
    stdout: caps.stdout,
    stderr: caps.stderr,
  });
  assert.equal(code, 0);
  assert.equal(fetchCalls, 0);
  const result = JSON.parse(await fs.readFile(output, 'utf8'));
  assert.equal(result.status, 'skipped');
  assert.equal(result.reason, 'missing_api_key');
  assert.equal(result.calls, 0);
  assert.equal(result.tasks_total, 1);
  assert.equal(result.tasks_ok, 0);
  assert.deepEqual(result.results, [{ id: 'a', status: 'skipped', error: 'missing_api_key', attempts: 0 }]);
  const logged = JSON.parse(caps.out.at(-1));
  assert.equal(logged.status, 'skipped');
  assert.equal(logged.calls, 0);
  assert.ok(caps.err.join('\n').includes('DEEPSEEK_API_KEY'));

  // A real CLI subprocess also exits 0 (no network without a key).
  const env = { ...process.env };
  delete env.DEEPSEEK_API_KEY;
  const child = spawnSync(process.execPath, [CLI, '--input', input, '--output', output], { env, encoding: 'utf8' });
  assert.equal(child.status, 0, child.stderr);
  const fromChild = JSON.parse(await fs.readFile(output, 'utf8'));
  assert.equal(fromChild.status, 'skipped');
  assert.equal(fromChild.reason, 'missing_api_key');
});

// ---------------------------------------------------------------------------
// 2. Normal response: token usage stats + result JSON + request shape
// ---------------------------------------------------------------------------
test('normal response: aggregates token usage and writes result JSON', async (t) => {
  const dir = await makeTmpDir(t);
  const input = await writeTasks(dir, [
    { id: 'map-1', prompt: 'Map field A to schema B', system: 'You are a careful data assistant.' },
    { id: 'map-2', prompt: 'Find duplicate tool names' },
  ]);
  const output = path.join(dir, 'result.json');
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url, headers: init.headers, body: JSON.parse(init.body), method: init.method });
    const idx = requests.length;
    return jsonResponse(200, okPayload(`draft-${idx}`, { prompt_tokens: 100 * idx, completion_tokens: 10 * idx, total_tokens: 110 * idx }));
  };
  const caps = captureCli();
  const code = await main(['--input', input, '--output', output], {
    env: testEnv(),
    fetchImpl,
    stdout: caps.stdout,
    stderr: caps.stderr,
  });
  assert.equal(code, 0);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, 'https://api.deepseek.com/chat/completions');
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].body.model, DEFAULT_MODEL);
  assert.equal(requests[0].body.model, 'deepseek-flash');
  assert.equal(requests[0].body.stream, false);
  assert.deepEqual(requests[0].body.messages, [
    { role: 'system', content: 'You are a careful data assistant.' },
    { role: 'user', content: 'Map field A to schema B' },
  ]);
  assert.equal(requests[1].body.messages.length, 1);
  // No hard-coded token cap unless the optional env var is set.
  assert.equal('max_tokens' in requests[0].body, false);
  assert.equal(requests[0].headers.Authorization, `Bearer ${FAKE_SECRET}`);

  const result = JSON.parse(await fs.readFile(output, 'utf8'));
  assert.equal(result.status, 'ok');
  assert.equal(result.model, 'deepseek-flash');
  assert.equal(result.calls, 2);
  assert.equal(result.tasks_total, 2);
  assert.equal(result.tasks_ok, 2);
  assert.equal(result.prompt_tokens, 300);
  assert.equal(result.completion_tokens, 30);
  assert.equal(result.results[0].id, 'map-1');
  assert.equal(result.results[0].status, 'ok');
  assert.equal(result.results[0].content, 'draft-1');
  assert.deepEqual(result.results[0].usage, { prompt_tokens: 100, completion_tokens: 10, total_tokens: 110 });
  assert.equal(result.results[1].content, 'draft-2');
  assert.equal(result.limits.max_requests, null);
  assert.equal(result.limits.max_tokens, null);
  assert.equal(result.dry_run, false);

  // Summary log line carries exactly the 7 allowed fields.
  const logged = JSON.parse(caps.out.at(-1));
  assert.deepEqual(Object.keys(logged).sort(), [
    'calls',
    'completion_tokens',
    'duration_ms',
    'model',
    'prompt_tokens',
    'run_id',
    'status',
  ]);
  assert.equal(logged.status, 'ok');
  assert.equal(logged.calls, 2);
  assert.equal(logged.prompt_tokens, 300);
  assert.equal(logged.completion_tokens, 30);
  assert.match(logged.run_id, /^ds-\d{14}-[0-9a-f]{6}$/);
});

test('model is overridable at runtime via DEEPSEEK_MODEL and max_tokens via DEEPSEEK_MAX_TOKENS', async (t) => {
  const dir = await makeTmpDir(t);
  const input = await writeTasks(dir, [{ id: 'one', prompt: 'hi' }]);
  const output = path.join(dir, 'result.json');
  let seenBody = null;
  const code = await main(['--input', input, '--output', output], {
    env: testEnv({ DEEPSEEK_MODEL: 'deepseek-reasoner', DEEPSEEK_MAX_TOKENS: '256', DEEPSEEK_BASE_URL: 'https://example.test/v1' }),
    fetchImpl: async (url, init) => {
      assert.equal(url, 'https://example.test/v1/chat/completions');
      seenBody = JSON.parse(init.body);
      return jsonResponse(200, okPayload('ok'));
    },
    stdout: () => {},
    stderr: () => {},
  });
  assert.equal(code, 0);
  assert.equal(seenBody.model, 'deepseek-reasoner');
  assert.equal(seenBody.max_tokens, 256);
  const result = JSON.parse(await fs.readFile(output, 'utf8'));
  assert.equal(result.model, 'deepseek-reasoner');
  assert.equal(result.base_url_host, 'example.test');
});

// ---------------------------------------------------------------------------
// 3. 402 insufficient balance: no retry, graceful degradation
// ---------------------------------------------------------------------------
test('402 insufficient balance: no retry, degrades and aborts remaining tasks', async (t) => {
  const dir = await makeTmpDir(t);
  const input = await writeTasks(dir, [
    { id: 't1', prompt: 'first' },
    { id: 't2', prompt: 'second' },
  ]);
  const output = path.join(dir, 'result.json');
  let fetchCalls = 0;
  let sleeps = 0;
  const code = await main(['--input', input, '--output', output], {
    env: testEnv(),
    fetchImpl: async () => {
      fetchCalls += 1;
      // Error body deliberately echoes the key; it must never be stored or logged.
      return jsonResponse(402, { error: { message: `Insufficient Balance (${FAKE_SECRET})` } });
    },
    sleep: async () => {
      sleeps += 1;
    },
    stdout: () => {},
    stderr: () => {},
  });
  assert.equal(code, 0, 'non-strict mode exits 0 on degradation');
  assert.equal(fetchCalls, 1, '402 must not be retried');
  assert.equal(sleeps, 0);
  const result = JSON.parse(await fs.readFile(output, 'utf8'));
  assert.equal(result.status, 'error');
  assert.equal(result.calls, 1);
  assert.equal(result.tasks_ok, 0);
  assert.equal(result.results[0].status, 'error');
  assert.equal(result.results[0].error, 'http_402');
  assert.equal(result.results[0].attempts, 1);
  assert.equal(result.results[1].status, 'skipped');
  assert.equal(result.results[1].error, 'aborted_after_http_402');
  assert.equal(result.results[1].attempts, 0);
  const text = await fs.readFile(output, 'utf8');
  assert.equal(text.includes(FAKE_SECRET), false);
  assert.equal(text.includes('Insufficient Balance'), false);

  // --strict turns a non-ok run into exit code 1.
  const strictCaps = captureCli();
  const strictCode = await main(['--input', input, '--output', path.join(dir, 'strict.json'), '--strict'], {
    env: testEnv(),
    fetchImpl: async () => jsonResponse(402, { error: { message: 'Insufficient Balance' } }),
    stdout: strictCaps.stdout,
    stderr: strictCaps.stderr,
  });
  assert.equal(strictCode, 1);
});

test('401 unauthorized: no retry, degrades and aborts remaining tasks', async () => {
  const { config } = loadConfig(testEnv());
  let fetchCalls = 0;
  const result = await runAssist({
    tasks: [
      { id: 'a', prompt: 'x' },
      { id: 'b', prompt: 'y' },
    ],
    config,
    fetchImpl: async () => {
      fetchCalls += 1;
      return jsonResponse(401, { error: { message: 'Authentication Fails' } });
    },
    sleep: async () => {},
    log: () => {},
  });
  assert.equal(fetchCalls, 1);
  assert.equal(result.status, 'error');
  assert.equal(result.results[0].error, 'http_401');
  assert.equal(result.results[1].error, 'aborted_after_http_401');
});

// ---------------------------------------------------------------------------
// 4. 429 / 5xx: bounded retry exactly once, recover or degrade
// ---------------------------------------------------------------------------
test('429 then 200: retries once with backoff and recovers', async () => {
  const { config } = loadConfig(testEnv({ DEEPSEEK_RETRY_BASE_MS: '50' }));
  const delays = [];
  let fetchCalls = 0;
  const cap = captureLog();
  const result = await runAssist({
    tasks: [{ id: 'a', prompt: 'hello' }],
    config,
    fetchImpl: async () => {
      fetchCalls += 1;
      if (fetchCalls === 1) return jsonResponse(429, { error: { message: 'rate limited' } });
      return jsonResponse(200, okPayload('recovered', { prompt_tokens: 7, completion_tokens: 3, total_tokens: 10 }));
    },
    sleep: async (ms) => delays.push(ms),
    log: cap.log,
    runId: 'ds-test-429',
  });
  assert.equal(fetchCalls, 2);
  assert.deepEqual(delays, [50]);
  assert.equal(result.status, 'ok');
  assert.equal(result.calls, 2);
  assert.equal(result.results[0].status, 'ok');
  assert.equal(result.results[0].attempts, 2);
  assert.equal(result.results[0].content, 'recovered');
  assert.equal(result.prompt_tokens, 7);
  assert.equal(result.completion_tokens, 3);
  assert.equal(result.run_id, 'ds-test-429');
});

test('500 twice: retries once, then degrades to error after 2 attempts', async () => {
  const { config } = loadConfig(testEnv());
  const delays = [];
  let fetchCalls = 0;
  const cap = captureLog();
  const result = await runAssist({
    tasks: [{ id: 'a', prompt: 'hello' }],
    config,
    fetchImpl: async () => {
      fetchCalls += 1;
      return jsonResponse(500, { error: { message: `internal error ${FAKE_SECRET}` } });
    },
    sleep: async (ms) => delays.push(ms),
    log: cap.log,
  });
  assert.equal(fetchCalls, 2, 'exactly one retry on 5xx');
  assert.deepEqual(delays, [1000]);
  assert.equal(result.status, 'error');
  assert.equal(result.calls, 2);
  assert.equal(result.results[0].status, 'error');
  assert.equal(result.results[0].error, 'http_500');
  assert.equal(result.results[0].attempts, 2);
  assert.equal(JSON.stringify(result).includes(FAKE_SECRET), false);
  assert.equal(cap.lines.join('\n').includes(FAKE_SECRET), false);
});

test('timeout aborts the request and degrades without retry', async () => {
  const { config } = loadConfig(testEnv({ DEEPSEEK_TIMEOUT_MS: '25' }));
  let fetchCalls = 0;
  const result = await runAssist({
    tasks: [{ id: 'a', prompt: 'slow' }],
    config,
    fetchImpl: async (_url, init) => {
      fetchCalls += 1;
      return new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          const error = new Error('This operation was aborted');
          error.name = 'AbortError';
          reject(error);
        });
      });
    },
    sleep: async () => {
      throw new Error('timeout must not be retried');
    },
    log: () => {},
  });
  assert.equal(fetchCalls, 1);
  assert.equal(result.status, 'error');
  assert.equal(result.results[0].error, 'timeout');
  assert.equal(result.results[0].attempts, 1);
});

// ---------------------------------------------------------------------------
// 5. Log & result redaction: no plaintext secret anywhere
// ---------------------------------------------------------------------------
test('redaction: secret echoed in content, errors or network failures never leaks', async (t) => {
  const dir = await makeTmpDir(t);
  const input = await writeTasks(dir, [{ id: 'leak', prompt: 'echo please' }]);
  const output = path.join(dir, 'result.json');
  const caps = captureCli();
  let requestInit = null;
  const code = await main(['--input', input, '--output', output], {
    env: testEnv(),
    fetchImpl: async (_url, init) => {
      requestInit = init;
      return jsonResponse(200, okPayload(`model echoed ${FAKE_SECRET} and Bearer abcdef1234567890`));
    },
    stdout: caps.stdout,
    stderr: caps.stderr,
  });
  assert.equal(code, 0);
  // The Authorization header does carry the key to the API...
  assert.equal(requestInit.headers.Authorization, `Bearer ${FAKE_SECRET}`);
  // ...but nothing printed or written does.
  const logs = `${caps.out.join('\n')}\n${caps.err.join('\n')}`;
  const resultText = await fs.readFile(output, 'utf8');
  for (const text of [logs, resultText]) {
    assert.equal(text.includes(FAKE_SECRET), false, 'must not leak plaintext key');
    assert.equal(text.includes('abcdef1234567890'), false, 'must not leak bearer token');
    assert.equal(text.includes('Authorization'), false, 'must not log headers');
    assert.equal(text.includes('echo please'), false, 'must not log the prompt');
  }
  const result = JSON.parse(resultText);
  assert.equal(result.results[0].content, 'model echoed [REDACTED] and Bearer [REDACTED]');
  assert.equal(result.results[0].status, 'ok');

  // Network-level error whose message contains the key is redacted too.
  const netResult = await runAssist({
    tasks: [{ id: 'net', prompt: 'x' }],
    config: loadConfig(testEnv()).config,
    fetchImpl: async () => {
      throw new Error(`connect failed with header Bearer ${FAKE_SECRET}`);
    },
    sleep: async () => {},
    log: () => {},
  });
  assert.equal(netResult.status, 'error');
  assert.equal(netResult.results[0].error, 'network_error');
  assert.equal(JSON.stringify(netResult).includes(FAKE_SECRET), false);
  assert.equal(netResult.results[0].detail.includes('[REDACTED]'), true);

  // Unit-level redact() sanity.
  assert.equal(redact(`key=${FAKE_SECRET}`, [FAKE_SECRET]), 'key=[REDACTED]');
  assert.equal(redact('Bearer sk-abcdefgh12345678'), 'Bearer [REDACTED]');
});

// ---------------------------------------------------------------------------
// Extra guards: dry-run, optional caps, validation, preserving last good output
// ---------------------------------------------------------------------------
test('dry-run validates input and parameters without calling the API or writing output', async (t) => {
  const dir = await makeTmpDir(t);
  const input = await writeTasks(dir, [{ id: 'a', prompt: 'hello' }]);
  const output = path.join(dir, 'result.json');
  let fetchCalls = 0;
  const caps = captureCli();
  const code = await main(['--input', input, '--output', output, '--dry-run'], {
    env: testEnv(),
    fetchImpl: async () => {
      fetchCalls += 1;
      return jsonResponse(200, okPayload('nope'));
    },
    stdout: caps.stdout,
    stderr: caps.stderr,
  });
  assert.equal(code, 0);
  assert.equal(fetchCalls, 0);
  await assert.rejects(fs.access(output));
  const logged = JSON.parse(caps.out.at(-1));
  assert.equal(logged.status, 'dry-run');
  assert.equal(logged.calls, 0);
});

test('optional DEEPSEEK_MAX_REQUESTS caps HTTP calls and skips remaining tasks', async () => {
  const { config } = loadConfig(testEnv({ DEEPSEEK_MAX_REQUESTS: '1' }));
  let fetchCalls = 0;
  const result = await runAssist({
    tasks: [
      { id: 'a', prompt: 'one' },
      { id: 'b', prompt: 'two' },
    ],
    config,
    fetchImpl: async () => {
      fetchCalls += 1;
      return jsonResponse(200, okPayload('ok'));
    },
    sleep: async () => {},
    log: () => {},
  });
  assert.equal(fetchCalls, 1);
  assert.equal(result.status, 'partial');
  assert.equal(result.calls, 1);
  assert.equal(result.tasks_ok, 1);
  assert.equal(result.results[1].status, 'skipped');
  assert.equal(result.results[1].error, 'max_requests_reached');
  assert.equal(result.limits.max_requests, 1);
});

test('input and config validation errors exit 2 without touching output', async (t) => {
  const dir = await makeTmpDir(t);
  const output = path.join(dir, 'result.json');
  const badInput = await writeTasks(dir, [{ id: 'dup', prompt: 'x' }, { id: 'dup', prompt: '' }]);
  let fetchCalls = 0;
  const caps = captureCli();
  const code = await main(['--input', badInput, '--output', output], {
    env: testEnv(),
    fetchImpl: async () => {
      fetchCalls += 1;
      return jsonResponse(200, okPayload('x'));
    },
    stdout: caps.stdout,
    stderr: caps.stderr,
  });
  assert.equal(code, 2);
  assert.equal(fetchCalls, 0);
  assert.ok(caps.err.some((line) => line.includes('id 重复')));
  await assert.rejects(fs.access(output));

  const goodInput = await writeTasks(dir, [{ id: 'ok', prompt: 'fine' }]);
  const caps2 = captureCli();
  const code2 = await main(['--input', goodInput, '--output', output], {
    env: testEnv({ DEEPSEEK_TIMEOUT_MS: 'abc' }),
    fetchImpl: async () => jsonResponse(200, okPayload('x')),
    stdout: caps2.stdout,
    stderr: caps2.stderr,
  });
  assert.equal(code2, 2);
  assert.ok(caps2.err.some((line) => line.includes('DEEPSEEK_TIMEOUT_MS')));

  assert.deepEqual(validateTasks({ not: 'an array' }).errors.length, 1);
  assert.deepEqual(parseArgs([]), { error: '缺少 --input <path>' });
});

test('a failed run never overwrites a previously valid result file', async (t) => {
  const dir = await makeTmpDir(t);
  const output = path.join(dir, 'result.json');
  const previous = {
    run_id: 'ds-good',
    model: 'deepseek-flash',
    status: 'ok',
    calls: 1,
    tasks_total: 1,
    tasks_ok: 1,
    prompt_tokens: 1,
    completion_tokens: 1,
    duration_ms: 1,
    results: [{ id: 'a', status: 'ok', content: 'good' }],
  };
  const { config } = loadConfig(testEnv());
  const skipped = {
    run_id: 'ds-bad',
    model: config.model,
    status: 'skipped',
    reason: 'missing_api_key',
    calls: 0,
    tasks_total: 1,
    tasks_ok: 0,
    prompt_tokens: 0,
    completion_tokens: 0,
    duration_ms: 1,
    results: [{ id: 'a', status: 'skipped', error: 'missing_api_key', attempts: 0 }],
  };
  await writeResult(previous, output);
  const written = await writeResult(skipped, output);
  assert.equal(written.preserved, path.resolve(output));
  assert.equal(written.written, path.resolve(path.join(dir, 'result.error.json')));
  assert.equal(JSON.parse(await fs.readFile(output, 'utf8')).run_id, 'ds-good');
  const sidecar = JSON.parse(await fs.readFile(path.join(dir, 'result.error.json'), 'utf8'));
  assert.equal(sidecar.status, 'skipped');
  assert.equal(sidecar.reason, 'missing_api_key');
});

test('summaryLine exposes only the 7 whitelisted log fields', () => {
  const line = summaryLine({
    run_id: 'ds-x',
    model: 'deepseek-flash',
    calls: 3,
    prompt_tokens: 12,
    completion_tokens: 34,
    status: 'ok',
    duration_ms: 56,
    apiKey: FAKE_SECRET,
    results: [{ content: FAKE_SECRET }],
  });
  assert.deepEqual(line, {
    run_id: 'ds-x',
    model: 'deepseek-flash',
    calls: 3,
    prompt_tokens: 12,
    completion_tokens: 34,
    status: 'ok',
    duration_ms: 56,
  });
  assert.equal(JSON.stringify(line).includes(FAKE_SECRET), false);
});
