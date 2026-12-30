import fs from 'node:fs/promises';
import path from 'node:path';
import { parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import { parseCsv, rowsToObjects } from './benchmark-pairs.mjs';
import {
  DATA_DIR,
  RAW_DIR,
  ROOT,
  alternateRowsToCarry,
  assertCommercialMode,
  assertFetchableSource,
  assertUrlAllowed,
  compileAllSchemas,
  isPositiveNumber,
  loadSources,
  nullableNumber,
  parseReasoningTier,
  readJson,
  round,
  sha256,
  sourceEndpoint,
  sourceMap,
  tierFromParenthetical,
  unique,
  writeJson,
} from './data-foundation-lib.mjs';

const CHECKED_AT = '2026-12-29';
const USER_AGENT = 'Triss-Tools-data-bot/1.0 (+https://alexander-fisher114514.github.io/methodology/)';
const CACHE_META_PATH = path.join(RAW_DIR, 'http-cache.json');
const SOURCE_TIMEOUT_MS = 90_000;
const CONCURRENCY = 4;

const LIVEBENCH_COLUMNS = [
  ['coding', 'livebench_coding'],
  ['reasoning', 'livebench_reasoning'],
  ['long_agentic', 'livebench_long_agentic'],
  ['research', 'livebench_research'],
  ['design', 'livebench_design'],
];

function endpointUrl(source, endpointId, replacements = {}) {
  let url = sourceEndpoint(source, endpointId);
  for (const [key, value] of Object.entries(replacements)) {
    url = url.replaceAll(`{${key}}`, encodeURIComponent(value));
  }
  return url;
}

function openRouterEndpointsUrl(source, canonicalModelId) {
  const [author, slug] = String(canonicalModelId).split('/');
  return endpointUrl(source, 'endpoints_tpl', { author, slug });
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

function createHttpClient() {
  let meta = {};
  const statuses = [];

  async function loadMeta() {
    try {
      meta = await readJson(CACHE_META_PATH);
    } catch {
      meta = {};
    }
  }

  async function persistMeta() {
    await writeJson(CACHE_META_PATH, meta);
  }

  async function get(url, { sourceId, endpointId, format = 'json', etag = true, headers = {}, required = true }) {
    assertUrlAllowed(url);
    const slug = `${endpointId || sha256(url).slice(0, 12)}.${format === 'parquet' ? 'parquet' : format === 'csv' ? 'csv' : 'txt'}`;
    const bodyPath = path.join(RAW_DIR, sourceId, slug);
    const cached = meta[url];
    const requestHeaders = {
      'user-agent': USER_AGENT,
      accept: format === 'json' ? 'application/json' : '*/*',
      ...headers,
    };
    if (etag && cached?.etag) requestHeaders['if-none-match'] = cached.etag;

    let response;
    try {
      response = await fetch(url, {
        headers: requestHeaders,
        redirect: 'follow',
        signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS),
      });
    } catch (error) {
      const status = { sourceId, endpointId, url, ok: false, status: 0, error: String(error?.message || error) };
      statuses.push(status);
      if (required) throw new Error(`${sourceId}/${endpointId} fetch failed: ${status.error}`);
      return { ok: false, status: 0, error: status.error };
    }

    if (response.status === 304 && cached?.bodyPath) {
      const buffer = await fs.readFile(path.join(ROOT, cached.bodyPath));
      statuses.push({ sourceId, endpointId, url, ok: true, status: 304, cached: true, bytes: buffer.length, etag: cached.etag });
      return decode(buffer, 304, { cached: true, etag: cached.etag });
    }

    if (!response.ok) {
      const status = {
        sourceId,
        endpointId,
        url,
        ok: false,
        status: response.status,
        error: `HTTP ${response.status}`,
      };
      statuses.push(status);
      if (required) throw new Error(`${sourceId}/${endpointId} returned HTTP ${response.status}`);
      return status;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.mkdir(path.dirname(bodyPath), { recursive: true });
    await fs.writeFile(bodyPath, buffer);
    const relativeBodyPath = path.relative(ROOT, bodyPath);
    const etagValue = response.headers.get('etag') || null;
    meta[url] = {
      etag: etagValue,
      last_modified: response.headers.get('last-modified') || null,
      bodyPath: relativeBodyPath,
      fetched_at: new Date().toISOString(),
      sha256: sha256(buffer),
    };
    statuses.push({
      sourceId,
      endpointId,
      url,
      ok: true,
      status: response.status,
      cached: false,
      bytes: buffer.length,
      etag: etagValue,
      sha256: meta[url].sha256,
    });
    return decode(buffer, response.status, { cached: false, etag: etagValue });
  }

  function decode(buffer, status, extra) {
    return {
      ok: true,
      status,
      buffer,
      text: buffer.toString('utf8'),
      ...extra,
    };
  }

  return { loadMeta, persistMeta, get, statuses };
}

function parseJson(text, label) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${label} is not valid JSON: ${error.message}`);
  }
}

function indexModelsDev(doc) {
  const index = new Map();
  for (const [providerId, provider] of Object.entries(doc || {})) {
    for (const [modelId, model] of Object.entries(provider?.models || {})) {
      const canonical = model.canonical_model_id || `${providerId}/${modelId}`;
      const canonicalProvider = canonical.split('/')[0];
      if (!index.has(canonical) || providerId === canonicalProvider) {
        index.set(canonical, { providerId, modelId, model });
      }
    }
  }
  return index;
}

function indexOpenRouter(doc) {
  const index = new Map();
  for (const model of doc?.data || []) index.set(model.id, model);
  return index;
}

function indexLiteLLM(doc) {
  return doc && typeof doc === 'object' ? new Map(Object.entries(doc)) : new Map();
}

function indexModelDial(doc) {
  const index = new Map();
  for (const entry of doc?.entries || []) {
    const canonical = entry?.model_configuration?.canonical_model_id;
    if (!canonical) continue;
    if (!index.has(canonical)) index.set(canonical, []);
    index.get(canonical).push(entry);
  }
  return index;
}

function indexAIARB(scoresDoc, modelsDoc) {
  const models = new Map((modelsDoc || []).map((model) => [model.id, model]));
  return { scores: scoresDoc?.scores || {}, models };
}

function indexEpoch(rows) {
  return new Map(rows.map((row) => [row.Model, row]));
}

function findLiteLLM(index, registryEntry) {
  const explicit = registryEntry.aliases?.litellm;
  if (explicit && index.has(explicit)) return { key: explicit, value: index.get(explicit) };
  const canonical = registryEntry.canonical_model_id;
  if (index.has(canonical)) return { key: canonical, value: index.get(canonical) };
  const basename = canonical.split('/').pop();
  if (index.has(basename)) return { key: basename, value: index.get(basename) };
  const candidates = [...index.entries()].filter(([key]) => key.endsWith(`/${basename}`));
  if (candidates.length === 0) return null;
  const preferred = candidates.find(([key]) => !/^(azure|bedrock|vertex_ai|openrouter|perplexity|github_copilot|chatgpt|replicate|kyma)\//.test(key));
  return preferred ? { key: preferred[0], value: preferred[1] } : { key: candidates[0][0], value: candidates[0][1] };
}

function litellmPerMtok(value) {
  if (!isPositiveNumber(value)) return null;
  return round(value * 1_000_000, 6);
}

function costFromModelDial(entry) {
  return isPositiveNumber(entry?.estimated_api_cost_usd) ? entry.estimated_api_cost_usd : null;
}

function costFromAIARB(score) {
  const total = score?.cost?.api_usd;
  const tasks = score?.cost?.tasks;
  if (!isPositiveNumber(total) || !isPositiveNumber(tasks)) return null;
  return round(total / tasks, 6);
}

function pickModelDialEntry(entries, primaryTier) {
  if (!entries || entries.length === 0) return null;
  const byTier = entries.find((entry) => entry?.model_configuration?.reasoning_effort === primaryTier);
  return byTier || entries[0];
}

function openRouterStats(model) {
  const endpoints = model?.endpoints || [];
  const ttfts = endpoints
    .map((endpoint) => endpoint.latency_last_30m)
    .filter((value) => isPositiveNumber(value))
    .map((value) => (value <= 10 ? value * 1000 : value));
  const throughputs = endpoints
    .map((endpoint) => endpoint.throughput_last_30m)
    .filter((value) => isPositiveNumber(value));
  const uptimes = endpoints
    .map((endpoint) => endpoint.uptime_last_1d)
    .filter((value) => isPositiveNumber(value));
  return {
    ttft_ms: ttfts.length > 0 ? round(Math.min(...ttfts), 2) : null,
    tps: throughputs.length > 0 ? round(Math.max(...throughputs), 2) : null,
    uptime_pct: uptimes.length > 0 ? round(Math.max(...uptimes), 4) : null,
    provider_count: endpoints.length,
    ttft_samples: ttfts.length,
    tps_samples: throughputs.length,
    uptime_samples: uptimes.length,
  };
}


function normalizeDate(value) {
  if (!value) return null;
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  if (/^\d{4}-\d{2}$/.test(text)) return `${text}-01`;
  if (/^\d{4}$/.test(text)) return `${text}-01-01`;
  return null;
}

function buildCatalogEntry(registryEntry, modelsDev, openRouter, usedSources) {
  const md = modelsDev?.model || {};
  const or = openRouter || {};
  const tiers = new Set(registryEntry.primary_reasoning_tier ? [registryEntry.primary_reasoning_tier] : []);
  for (const option of md.reasoning_options || []) {
    for (const value of option.values || []) {
      const tier = parseReasoningTier(value);
      if (tier) tiers.add(tier);
    }
  }
  for (const value of or.reasoning?.supported_efforts || []) {
    const tier = parseReasoningTier(value);
    if (tier) tiers.add(tier);
  }
  const orderedTiers = ['low', 'medium', 'high', 'xhigh', 'max'].filter((tier) => tiers.has(tier));
  const inputModalities = unique((or.architecture?.input_modalities || md.modalities?.input || ['text']).map(String));
  const outputModalities = unique((or.architecture?.output_modalities || md.modalities?.output || ['text']).map(String));
  const supported = new Set(or.supported_parameters || []);
  const capabilities = {
    reasoning: typeof md.reasoning === 'boolean' ? md.reasoning : typeof or.reasoning?.supported === 'boolean' ? or.reasoning.supported : null,
    tool_calling: typeof md.tool_call === 'boolean' ? md.tool_call : supported.has('tools') ? true : null,
    structured_output: typeof md.structured_output === 'boolean'
      ? md.structured_output
      : supported.has('response_format') || supported.has('structured_outputs')
        ? true
        : null,
    prompt_caching: typeof md.prompt_caching === 'boolean' ? md.prompt_caching : supported.has('cache_control') ? true : null,
    batch_api: typeof md.batch_api === 'boolean' ? md.batch_api : null,
  };
  return {
    canonical_model_id: registryEntry.canonical_model_id,
    display_name: registryEntry.display_name,
    vendor: registryEntry.vendor,
    reasoning_tiers: orderedTiers,
    primary_reasoning_tier: registryEntry.primary_reasoning_tier,
    context_window: nullableNumber(md.limit?.context ?? or.context_length, { positive: true }),
    max_output_tokens: nullableNumber(md.limit?.output ?? or.top_provider?.max_completion_tokens, { positive: true }),
    open_weights: typeof md.open_weights === 'boolean' ? md.open_weights : typeof or.is_open_weight === 'boolean' ? or.is_open_weight : null,
    release_date: normalizeDate(md.release_date),
    knowledge_cutoff: normalizeDate(md.knowledge || or.knowledge_cutoff),
    modalities: {
      input: inputModalities,
      output: outputModalities,
      is_text_only: inputModalities.length === 1 && inputModalities[0] === 'text' && outputModalities.length === 1 && outputModalities[0] === 'text',
    },
    capabilities,
    sources: unique(usedSources),
    commercial_ok: true,
    is_fixture_example: false,
    aliases: registryEntry.aliases || {},
  };
}

function buildMeasurementRow({ registryEntry, metric, value, unit, sourceId, sourceUrl, reasoningTier, measuredAt, sourceRecord, missingReason }) {
  const cleanValue = typeof value === 'number' && Number.isFinite(value) ? value : null;
  return {
    model_key: `${registryEntry.canonical_model_id}@${registryEntry.primary_reasoning_tier}`,
    canonical_model_id: registryEntry.canonical_model_id,
    reasoning_tier: reasoningTier ?? null,
    primary_reasoning_tier: registryEntry.primary_reasoning_tier,
    source_id: sourceId,
    metric,
    value: cleanValue,
    unit,
    measured_at: measuredAt || CHECKED_AT,
    source_url: sourceUrl,
    source_record: sourceRecord ?? null,
    commercial_ok: true,
    is_fixture_example: false,
    missing_reason: cleanValue === null ? missingReason || 'source_value_missing' : null,
  };
}

async function main() {
  await compileAllSchemas();
  const sourcesDoc = await loadSources();
  assertCommercialMode(sourcesDoc);
  const sources = sourceMap(sourcesDoc);
  const registry = await readJson(path.join(DATA_DIR, 'model-registry.json'));
  const http = createHttpClient();
  await http.loadMeta();

  for (const required of ['models_dev', 'openrouter', 'litellm_prices', 'artificial_analysis', 'modeldial_radar', 'arena_ai', 'livebench', 'epoch_ai', 'ai_decathlon']) {
    assertFetchableSource(sources.get(required));
  }

  const modelsDevSource = sources.get('models_dev');
  const openRouterSource = sources.get('openrouter');
  const litellmSource = sources.get('litellm_prices');
  const modelDialSource = sources.get('modeldial_radar');
  const aaSource = sources.get('artificial_analysis');
  const arenaSource = sources.get('arena_ai');
  const livebenchSource = sources.get('livebench');
  const epochSource = sources.get('epoch_ai');
  const aiarbSource = sources.get('ai_decathlon');

  const modelsDevUrl = endpointUrl(modelsDevSource, 'full');
  const openRouterUrl = endpointUrl(openRouterSource, 'models');
  const litellmUrl = endpointUrl(litellmSource, 'prices');
  const modelDialUrl = endpointUrl(modelDialSource, 'latest_snapshot');
  const modelDialIndexUrl = endpointUrl(modelDialSource, 'snapshot_index');
  const arenaUrl = endpointUrl(arenaSource, 'parquet');
  const livebenchUrl = endpointUrl(livebenchSource, 'table');
  const epochUrl = endpointUrl(epochSource, 'notable_models');
  const aiarbScoresUrl = endpointUrl(aiarbSource, 'scores');
  const aiarbModelsUrl = endpointUrl(aiarbSource, 'models');

  const [modelsDevRes, openRouterRes, litellmRes, modelDialRes, modelDialIndexRes, arenaRes, livebenchRes, epochRes, aiarbScoresRes, aiarbModelsRes] =
    await Promise.all([
      http.get(modelsDevUrl, { sourceId: 'models_dev', endpointId: 'full', format: 'json' }),
      http.get(openRouterUrl, { sourceId: 'openrouter', endpointId: 'models', format: 'json' }),
      http.get(litellmUrl, { sourceId: 'litellm_prices', endpointId: 'prices', format: 'json' }),
      http.get(modelDialUrl, { sourceId: 'modeldial_radar', endpointId: 'latest_snapshot', format: 'json' }),
      http.get(modelDialIndexUrl, { sourceId: 'modeldial_radar', endpointId: 'snapshot_index', format: 'json' }),
      http.get(arenaUrl, { sourceId: 'arena_ai', endpointId: 'parquet', format: 'parquet' }),
      http.get(livebenchUrl, { sourceId: 'livebench', endpointId: 'table', format: 'csv' }),
      http.get(epochUrl, { sourceId: 'epoch_ai', endpointId: 'notable_models', format: 'csv' }),
      http.get(aiarbScoresUrl, { sourceId: 'ai_decathlon', endpointId: 'scores', format: 'json' }),
      http.get(aiarbModelsUrl, { sourceId: 'ai_decathlon', endpointId: 'models', format: 'json' }),
    ]);

  const modelsDev = indexModelsDev(parseJson(modelsDevRes.text, 'models.dev'));
  const openRouter = indexOpenRouter(parseJson(openRouterRes.text, 'OpenRouter'));
  const litellm = indexLiteLLM(parseJson(litellmRes.text, 'LiteLLM'));
  const modelDialDoc = parseJson(modelDialRes.text, 'ModelDial snapshot');
  const modelDialIndex = parseJson(modelDialIndexRes.text, 'ModelDial snapshot index');
  const modelDial = indexModelDial(modelDialDoc);
  const arenaRows = (await parquetReadObjects({
    file: arenaRes.buffer.buffer.slice(arenaRes.buffer.byteOffset, arenaRes.buffer.byteOffset + arenaRes.buffer.byteLength),
    compressors,
  })).filter((row) => row.category === 'overall');
  const arena = new Map(arenaRows.map((row) => [row.model_name, row]));
  const livebench = new Map(rowsToObjects(parseCsv(livebenchRes.text)).map((row) => [row.model, row]));
  const epoch = indexEpoch(rowsToObjects(parseCsv(epochRes.text)));
  const aiarb = indexAIARB(parseJson(aiarbScoresRes.text, 'AI-All-Round-Bench scores'), parseJson(aiarbModelsRes.text, 'AI-All-Round-Bench models'));

  const aaModels = new Map();
  let aaStatus = { skipped: true, reason: 'missing_api_key:ARTIFICIAL_ANALYSIS_API_KEY' };
  const aaKey = process.env[aaSource.api_key_env];
  if (aaKey) {
    const aaUrl = endpointUrl(aaSource, 'v2_models');
    const aaRes = await http.get(aaUrl, {
      sourceId: 'artificial_analysis',
      endpointId: 'v2_models',
      format: 'json',
      required: false,
      headers: { 'x-api-key': aaKey },
    });
    if (aaRes.ok) {
      const doc = parseJson(aaRes.text, 'Artificial Analysis');
      for (const model of doc?.data || doc?.models || []) {
        if (model?.slug) aaModels.set(model.slug, model);
        if (model?.name) aaModels.set(model.name, model);
      }
      aaStatus = { skipped: false, ok: true, status: aaRes.status };
    } else {
      aaStatus = { skipped: false, ok: false, status: aaRes.status, reason: aaRes.error || 'non_200' };
    }
  }

  let openRouterZdr = { available: false, status: 0 };
  const zdrRes = await http.get(endpointUrl(openRouterSource, 'zdr'), {
    sourceId: 'openrouter',
    endpointId: 'zdr',
    format: 'json',
    required: false,
  });
  if (zdrRes.ok) {
    const zdrDoc = parseJson(zdrRes.text, 'OpenRouter ZDR');
    const list = zdrDoc?.data?.endpoints || zdrDoc?.data || [];
    openRouterZdr = { available: Array.isArray(list) ? list.length > 0 : Boolean(zdrDoc?.data), status: zdrRes.status };
  }

  const openRouterEndpointData = new Map();
  await mapLimit(registry.models, CONCURRENCY, async (entry) => {
    const endpointsUrl = openRouterEndpointsUrl(openRouterSource, entry.canonical_model_id);
    const endpointsRes = await http.get(endpointsUrl, {
      sourceId: 'openrouter',
      endpointId: `endpoints:${entry.canonical_model_id}`,
      format: 'json',
      required: false,
    });
    let endpointsDoc = null;
    if (endpointsRes.ok) endpointsDoc = parseJson(endpointsRes.text, `OpenRouter endpoints ${entry.canonical_model_id}`);
    openRouterEndpointData.set(entry.canonical_model_id, { endpoints: endpointsDoc, zdr: openRouterZdr });
  });

  const catalog = [];
  const measurements = [];
  const pricing = [];
  const leaderboards = [];

  for (const entry of registry.models) {
    const md = modelsDev.get(entry.canonical_model_id);
    const or = openRouter.get(entry.canonical_model_id);
    const ll = findLiteLLM(litellm, entry);
    const mdEntry = pickModelDialEntry(modelDial.get(entry.aliases?.modeldial || entry.canonical_model_id.replaceAll('.', '-')), entry.primary_reasoning_tier);
    const aiarbScore = aiarb.scores[entry.aliases?.ai_all_round_bench] || null;
    const aiarbModel = entry.aliases?.ai_all_round_bench ? aiarb.models.get(entry.aliases.ai_all_round_bench) : null;
    const arenaRow = entry.aliases?.arena ? arena.get(entry.aliases.arena) : null;
    const livebenchRow = entry.aliases?.livebench ? livebench.get(entry.aliases.livebench) : null;
    const epochRow = entry.aliases?.epoch ? epoch.get(entry.aliases.epoch) : null;
    const endpointData = openRouterEndpointData.get(entry.canonical_model_id) || {};
    const orStats = openRouterStats(endpointData.endpoints?.data);

    const usedSources = ['models_dev'];
    if (or) usedSources.push('openrouter');
    if (ll) usedSources.push('litellm_prices');
    if (mdEntry) usedSources.push('modeldial_radar');
    if (arenaRow) usedSources.push('arena_ai');
    if (livebenchRow) usedSources.push('livebench');
    if (aiarbScore) usedSources.push('ai_decathlon');
    if (epochRow) usedSources.push('epoch_ai');

    catalog.push(buildCatalogEntry(entry, md, or, usedSources));

    const push = (spec) => measurements.push(buildMeasurementRow({ registryEntry: entry, ...spec }));

    push({
      metric: 'arena_elo',
      value: arenaRow ? nullableNumber(arenaRow.rating) : null,
      unit: 'elo',
      sourceId: 'arena_ai',
      sourceUrl: arenaUrl,
      reasoningTier: arenaRow ? tierFromParenthetical(arenaRow.model_name) : null,
      measuredAt: arenaRow?.leaderboard_publish_date || CHECKED_AT,
      sourceRecord: arenaRow || null,
      missingReason: arenaRow ? null : entry.aliases?.arena ? 'model_not_in_latest_arena_snapshot' : 'no_arena_alias',
    });

    for (const [column, metric] of LIVEBENCH_COLUMNS) {
      const raw = livebenchRow ? Number(livebenchRow[column]) : null;
      push({
        metric,
        value: livebenchRow && Number.isFinite(raw) ? raw : null,
        unit: 'score_0_100',
        sourceId: 'livebench',
        sourceUrl: livebenchUrl,
        reasoningTier: null,
        measuredAt: livebenchSource.release ? `${livebenchSource.release.slice(0, 4)}-${livebenchSource.release.slice(4, 6)}-${livebenchSource.release.slice(6, 8)}` : CHECKED_AT,
        sourceRecord: livebenchRow || null,
        missingReason: livebenchRow ? null : entry.aliases?.livebench ? 'model_not_in_livebench_release' : 'no_livebench_alias',
      });
    }

    const aiarbTotal = aiarbScore?.status === 'ranked' ? nullableNumber(aiarbScore.total) : null;
    push({
      metric: 'aiarb_total',
      value: aiarbTotal,
      unit: 'score_0_100',
      sourceId: 'ai_decathlon',
      sourceUrl: aiarbScoresUrl,
      reasoningTier: parseReasoningTier(aiarbModel?.effort),
      measuredAt: aiarbModel?.tested || CHECKED_AT,
      sourceRecord: aiarbScore || null,
      missingReason: aiarbScore ? aiarbScore.status !== 'ranked' ? `source_status_${aiarbScore.status}` : null : 'model_not_in_aiarb_snapshot',
    });

    push({
      metric: 'agent_tps',
      value: isPositiveNumber(aiarbScore?.cost?.tps) ? aiarbScore.cost.tps : null,
      unit: 'tokens_per_second',
      sourceId: 'ai_decathlon',
      sourceUrl: aiarbScoresUrl,
      reasoningTier: parseReasoningTier(aiarbModel?.effort),
      measuredAt: aiarbModel?.tested || CHECKED_AT,
      sourceRecord: aiarbScore?.cost || null,
      missingReason: isPositiveNumber(aiarbScore?.cost?.tps) ? null : 'source_tps_missing',
    });

    push({
      metric: 'ttft_ms',
      value: orStats.ttft_ms,
      unit: 'milliseconds',
      sourceId: 'openrouter',
      sourceUrl: openRouterEndpointsUrl(openRouterSource, entry.canonical_model_id),
      reasoningTier: null,
      measuredAt: CHECKED_AT,
      sourceRecord: { provider_count: orStats.provider_count, ttft_samples: orStats.ttft_samples },
      missingReason: orStats.ttft_ms === null ? 'openrouter_latency_last_30m_null' : null,
    });

    const tpsValue = orStats.tps ?? (isPositiveNumber(aiarbScore?.cost?.tps) ? aiarbScore.cost.tps : null);
    push({
      metric: 'tps',
      value: tpsValue,
      unit: 'tokens_per_second',
      sourceId: orStats.tps !== null ? 'openrouter' : 'ai_decathlon',
      sourceUrl: orStats.tps !== null ? openRouterEndpointsUrl(openRouterSource, entry.canonical_model_id) : aiarbScoresUrl,
      reasoningTier: null,
      measuredAt: CHECKED_AT,
      sourceRecord: orStats.tps !== null ? { provider_count: orStats.provider_count, tps_samples: orStats.tps_samples } : aiarbScore?.cost || null,
      missingReason: tpsValue === null ? 'no_throughput_measurement' : null,
    });

    push({
      metric: 'uptime_pct',
      value: orStats.uptime_pct,
      unit: 'percent',
      sourceId: 'openrouter',
      sourceUrl: openRouterEndpointsUrl(openRouterSource, entry.canonical_model_id),
      reasoningTier: null,
      measuredAt: CHECKED_AT,
      sourceRecord: { provider_count: orStats.provider_count, uptime_samples: orStats.uptime_samples },
      missingReason: orStats.uptime_pct === null ? 'openrouter_uptime_last_1d_null' : null,
    });

    const modelDialCost = costFromModelDial(mdEntry);
    const aiarbCost = costFromAIARB(aiarbScore);
    const costPerTask = modelDialCost ?? aiarbCost;
    push({
      metric: 'cost_per_task_usd',
      value: costPerTask,
      unit: 'usd_per_task',
      sourceId: modelDialCost !== null ? 'modeldial_radar' : 'ai_decathlon',
      sourceUrl: modelDialCost !== null ? modelDialUrl : aiarbScoresUrl,
      reasoningTier: modelDialCost !== null ? parseReasoningTier(mdEntry?.model_configuration?.reasoning_effort) : parseReasoningTier(aiarbModel?.effort),
      measuredAt: modelDialCost !== null ? modelDialDoc.published_at || CHECKED_AT : aiarbModel?.tested || CHECKED_AT,
      sourceRecord: modelDialCost !== null ? { estimated_api_cost_usd: mdEntry.estimated_api_cost_usd } : aiarbScore?.cost || null,
      missingReason: costPerTask === null ? 'no_cost_per_task_measurement' : null,
    });

    const aa = aaModels.get(entry.canonical_model_id) || aaModels.get(entry.display_name);
    const aaIntelligence = nullableNumber(aa?.evaluations?.artificial_analysis_intelligence_index ?? aa?.intelligence_index);
    const aaCoding = nullableNumber(aa?.evaluations?.artificial_analysis_coding_index ?? aa?.coding_index);
    push({
      metric: 'aa_intelligence_index',
      value: aaIntelligence,
      unit: 'index',
      sourceId: 'artificial_analysis',
      sourceUrl: endpointUrl(aaSource, 'v2_models'),
      reasoningTier: null,
      measuredAt: CHECKED_AT,
      sourceRecord: aa ? { slug: aa.slug, name: aa.name } : null,
      missingReason: aaStatus.skipped ? aaStatus.reason : aaStatus.ok ? 'model_not_in_aa_response' : `aa_api_${aaStatus.status || 'error'}`,
    });
    push({
      metric: 'aa_coding_index',
      value: aaCoding,
      unit: 'index',
      sourceId: 'artificial_analysis',
      sourceUrl: endpointUrl(aaSource, 'v2_models'),
      reasoningTier: null,
      measuredAt: CHECKED_AT,
      sourceRecord: aa ? { slug: aa.slug, name: aa.name } : null,
      missingReason: aaStatus.skipped ? aaStatus.reason : aaStatus.ok ? 'model_not_in_aa_response' : `aa_api_${aaStatus.status || 'error'}`,
    });

    const mdCost = md?.model?.cost || null;
    const orPrice = or?.pricing || null;
    const listInput = nullableNumber(mdCost?.input, { positive: true }) ?? (isPositiveNumber(Number(orPrice?.prompt)) ? round(Number(orPrice.prompt) * 1_000_000, 6) : null) ?? litellmPerMtok(ll?.value?.input_cost_per_token);
    const listOutput = nullableNumber(mdCost?.output, { positive: true }) ?? (isPositiveNumber(Number(orPrice?.completion)) ? round(Number(orPrice.completion) * 1_000_000, 6) : null) ?? litellmPerMtok(ll?.value?.output_cost_per_token);
    const listCacheRead = nullableNumber(mdCost?.cache_read, { positive: true }) ?? (isPositiveNumber(Number(orPrice?.input_cache_read)) ? round(Number(orPrice.input_cache_read) * 1_000_000, 6) : null) ?? litellmPerMtok(ll?.value?.cache_read_input_token_cost);
    const listCacheWrite = nullableNumber(mdCost?.cache_write, { positive: true }) ?? (isPositiveNumber(Number(orPrice?.input_cache_write)) ? round(Number(orPrice.input_cache_write) * 1_000_000, 6) : null) ?? litellmPerMtok(ll?.value?.cache_creation_input_token_cost);
    const priceSource = mdCost ? 'models_dev' : orPrice ? 'openrouter' : ll ? 'litellm_prices' : 'models_dev';
    const offers = [];
    if (mdCost) {
      offers.push({
        source_id: 'models_dev',
        provider: md.providerId,
        input_per_mtok: nullableNumber(mdCost.input, { positive: true }),
        output_per_mtok: nullableNumber(mdCost.output, { positive: true }),
        cache_read_per_mtok: nullableNumber(mdCost.cache_read, { positive: true }),
        context_window: nullableNumber(md?.model?.limit?.context, { positive: true }),
        source_url: modelsDevUrl,
      });
    }
    if (orPrice) {
      offers.push({
        source_id: 'openrouter',
        provider: 'openrouter',
        input_per_mtok: isPositiveNumber(Number(orPrice.prompt)) ? round(Number(orPrice.prompt) * 1_000_000, 6) : null,
        output_per_mtok: isPositiveNumber(Number(orPrice.completion)) ? round(Number(orPrice.completion) * 1_000_000, 6) : null,
        cache_read_per_mtok: isPositiveNumber(Number(orPrice.input_cache_read)) ? round(Number(orPrice.input_cache_read) * 1_000_000, 6) : null,
        context_window: nullableNumber(or?.context_length, { positive: true }),
        source_url: openRouterUrl,
      });
    }
    if (ll) {
      offers.push({
        source_id: 'litellm_prices',
        provider: ll.key.split('/')[0],
        input_per_mtok: litellmPerMtok(ll.value?.input_cost_per_token),
        output_per_mtok: litellmPerMtok(ll.value?.output_cost_per_token),
        cache_read_per_mtok: litellmPerMtok(ll.value?.cache_read_input_token_cost),
        context_window: nullableNumber(ll.value?.max_input_tokens ?? ll.value?.max_tokens, { positive: true }),
        source_url: litellmUrl,
      });
    }
    pricing.push({
      canonical_model_id: entry.canonical_model_id,
      source_id: priceSource,
      input_per_mtok: listInput,
      output_per_mtok: listOutput,
      cache_read_per_mtok: listCacheRead,
      cache_write_per_mtok: listCacheWrite,
      context_window: nullableNumber(md?.model?.limit?.context ?? or?.context_length, { positive: true }),
      cost_per_task_usd: costPerTask,
      cost_per_task_source: costPerTask === null ? null : modelDialCost !== null ? 'modeldial_radar' : 'ai_decathlon',
      checked_at: CHECKED_AT,
      source_url: priceSource === 'models_dev' ? modelsDevUrl : priceSource === 'openrouter' ? openRouterUrl : litellmUrl,
      commercial_ok: true,
      is_fixture_example: false,
      offers,
    });

    if (arenaRow) {
      leaderboards.push({
        source_id: 'arena_ai',
        board: 'arena-text-overall',
        metric: 'arena_elo',
        model_name_raw: arenaRow.model_name,
        canonical_model_id: entry.canonical_model_id,
        reasoning_tier: tierFromParenthetical(arenaRow.model_name),
        value: arenaRow.rating,
        unit: 'elo',
        rank: Number.isFinite(Number(arenaRow.rank)) ? Number(arenaRow.rank) : null,
        published_at: arenaRow.leaderboard_publish_date,
        leaderboard_publish_date: arenaRow.leaderboard_publish_date,
        same_date_comparison_required: true,
        source_url: arenaUrl,
        commercial_ok: true,
        is_fixture_example: false,
        missing_reason: null,
        metadata: {
          organization: arenaRow.organization,
          vote_count: arenaRow.vote_count,
          rating_lower: arenaRow.rating_lower,
          rating_upper: arenaRow.rating_upper,
          category: arenaRow.category,
          license: arenaRow.license,
        },
      });
    }
    if (livebenchRow) {
      for (const [column, metric] of LIVEBENCH_COLUMNS) {
        const value = Number(livebenchRow[column]);
        leaderboards.push({
          source_id: 'livebench',
          board: 'livebench-2.0',
          metric,
          model_name_raw: livebenchRow.model,
          canonical_model_id: entry.canonical_model_id,
          reasoning_tier: null,
          value: Number.isFinite(value) ? value : null,
          unit: 'score_0_100',
          rank: null,
          published_at: livebenchSource.release,
          leaderboard_publish_date: null,
          same_date_comparison_required: false,
          source_url: livebenchUrl,
          commercial_ok: true,
          is_fixture_example: false,
          missing_reason: Number.isFinite(value) ? null : 'source_value_missing',
          metadata: { release: livebenchSource.release, column },
        });
      }
    }
    if (aiarbScore) {
      leaderboards.push({
        source_id: 'ai_decathlon',
        board: 'ai-all-round-bench-decathlon',
        metric: 'aiarb_total',
        model_name_raw: aiarbModel?.name || entry.display_name,
        canonical_model_id: entry.canonical_model_id,
        reasoning_tier: parseReasoningTier(aiarbModel?.effort),
        value: aiarbTotal,
        unit: 'score_0_100',
        rank: Number.isFinite(Number(aiarbScore.rank)) && Number(aiarbScore.rank) >= 1 ? Number(aiarbScore.rank) : null,
        published_at: aiarbModel?.tested || null,
        leaderboard_publish_date: null,
        same_date_comparison_required: false,
        source_url: aiarbScoresUrl,
        commercial_ok: true,
        is_fixture_example: false,
        missing_reason: aiarbTotal === null ? `source_status_${aiarbScore.status}` : null,
        metadata: {
          status: aiarbScore.status,
          effort: aiarbModel?.effort || null,
          agent: aiarbModel?.agent || null,
          done_tasks: aiarbScore.done,
          cost_api_usd: aiarbScore.cost?.api_usd ?? null,
          cost_tps: aiarbScore.cost?.tps ?? null,
        },
      });
    }
    if (epochRow) {
      const compute = Number(epochRow['Training compute (FLOP)']);
      leaderboards.push({
        source_id: 'epoch_ai',
        board: 'epoch-notable-models',
        metric: 'training_compute_flop',
        model_name_raw: epochRow.Model,
        canonical_model_id: entry.canonical_model_id,
        reasoning_tier: null,
        value: Number.isFinite(compute) && compute > 0 ? compute : null,
        unit: 'flop',
        rank: null,
        published_at: epochRow['Publication date'] || null,
        leaderboard_publish_date: null,
        same_date_comparison_required: false,
        source_url: epochUrl,
        commercial_ok: true,
        is_fixture_example: false,
        missing_reason: Number.isFinite(compute) && compute > 0 ? null : 'epoch_training_compute_not_published',
        metadata: {
          organization: epochRow.Organization,
          model_accessibility: epochRow['Model accessibility'],
          domain: epochRow.Domain,
          citation_bibtex: epochSource.citation?.bibtex || null,
        },
      });
    }
  }

  const previousMeasurements = await readJson(path.join(DATA_DIR, 'measurements.json')).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return { rows: [] };
  });
  measurements.push(...alternateRowsToCarry(measurements, previousMeasurements.rows));

  const generatedAt = new Date().toISOString();
  const catalogDoc = {
    schema_version: 1,
    generated_at: generatedAt,
    checked_at: CHECKED_AT,
    commercial_mode: true,
    models: catalog,
  };
  const measurementDoc = {
    schema_version: 1,
    generated_at: generatedAt,
    checked_at: CHECKED_AT,
    commercial_mode: true,
    rows: measurements,
  };
  const pricingDoc = {
    schema_version: 1,
    generated_at: generatedAt,
    checked_at: CHECKED_AT,
    commercial_mode: true,
    currency: 'USD',
    unit: 'per_million_tokens',
    rows: pricing,
  };
  const leaderboardDoc = {
    schema_version: 1,
    generated_at: generatedAt,
    checked_at: CHECKED_AT,
    commercial_mode: true,
    citations: {
      'epoch_ai': epochSource.citation || null,
      'modeldial_radar': {
        text: modelDialSource.attribution,
        batch_id: modelDialDoc.batch_id || null,
        published_at: modelDialDoc.published_at || null,
        license: modelDialSource.license,
      },
    },
    rows: leaderboards,
  };

  await writeJson(path.join(DATA_DIR, 'catalog.json'), catalogDoc);
  await writeJson(path.join(DATA_DIR, 'measurements.json'), measurementDoc);
  await writeJson(path.join(DATA_DIR, 'pricing.json'), pricingDoc);
  await writeJson(path.join(DATA_DIR, 'leaderboards.json'), leaderboardDoc);
  await writeJson(path.join(DATA_DIR, 'fetch-report.json'), {
    schema_version: 1,
    generated_at: generatedAt,
    checked_at: CHECKED_AT,
    commercial_mode: true,
    model_count: catalog.length,
    measurement_rows: measurements.length,
    pricing_rows: pricing.length,
    leaderboard_rows: leaderboards.length,
    modeldial_snapshot: {
      batch_id: modelDialDoc.batch_id || null,
      published_at: modelDialDoc.published_at || null,
      latest_path: modelDialIndex.latest_path || null,
    },
    artificial_analysis: aaStatus,
    endpoints: http.statuses,
  });
  await http.persistMeta();

  const nullCounts = measurements.filter((row) => row.value === null).length;
  console.info(`data:fetch OK models=${catalog.length} measurements=${measurements.length} nulls=${nullCounts} pricing=${pricing.length} leaderboards=${leaderboards.length}`);
}

await main();
