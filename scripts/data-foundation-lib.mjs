import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { parse as parseYaml } from 'yaml';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DATA_DIR = path.join(ROOT, 'data', 'models');
export const CARDS_DIR = path.join(DATA_DIR, 'cards');
export const RAW_DIR = path.join(ROOT, 'data', 'raw');
export const SCHEMA_DIR = path.join(ROOT, 'schemas');
export const SOURCES_PATH = path.join(ROOT, 'sources.yaml');

export const COMMERCIAL_MODE_ENV = 'COMMERCIAL_MODE';

export const COMMERCIAL_SOURCE_IDS = [
  'models_dev',
  'openrouter',
  'litellm_prices',
  'artificial_analysis',
  'modeldial_radar',
  'arena_ai',
  'livebench',
  'epoch_ai',
  'ai_decathlon',
  'arenagalleri',
  'swebench',
];
export const BLOCKED_SOURCE_IDS = ['modeldial_live_status', 'benchlm', 'aiping', 'datalearner', 'superclue'];
export const ALL_SOURCE_IDS = [...COMMERCIAL_SOURCE_IDS, ...BLOCKED_SOURCE_IDS];
export const FETCHED_SOURCE_IDS = [
  'models_dev',
  'openrouter',
  'litellm_prices',
  'artificial_analysis',
  'modeldial_radar',
  'arena_ai',
  'livebench',
  'epoch_ai',
  'ai_decathlon',
];
export const HISTORICAL_SOURCE_IDS = ['swebench'];
export const BLOCKED_URL_FRAGMENTS = [
  'benchlm.ai',
  'modeldial.com/api/status/summary',
  'aiping.cn',
  'datalearner.com',
  'superclueai.com',
];

export const THINKING_TIERS = ['none', 'low', 'medium', 'high', 'xhigh', 'max', 'default'];
export const NORMALIZATION_DIMENSIONS = [
  'reasoning',
  'coding_tools',
  'language_instruction',
  'multimodal',
  'effective_context',
  'reliability',
  'speed',
  'value',
];
export const PRESET_IDS = ['balanced', 'coding', 'writing', 'long_context'];

/** Dimensions tracked in the data but never drawn as radar axes (服务在线率 = spec/cost). */
export const RADAR_EXCLUDED_DIMENSIONS = ['reliability'];

/** Radar axes: every normalization dimension except the excluded spec/cost ones. */
export const RADAR_AXIS_DIMENSIONS = NORMALIZATION_DIMENSIONS.filter(
  (key) => !RADAR_EXCLUDED_DIMENSIONS.includes(key)
);

export const SCHEMA_FILES = {
  model_card: 'model-card.schema.json',
  radar_metrics: 'radar-metrics.schema.json',
  tool_item: 'tool-item.schema.json',
  perk_item: 'perk-item.schema.json',
  news_item: 'news-item.schema.json',
  affiliate_link: 'affiliate-link.schema.json',
};

export function round(value, digits = 4) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
}

export function isPositiveNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function nullableNumber(value, { positive = false } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (positive && value <= 0) return null;
  return value;
}

export function sha256(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

export async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, 'utf8'));
}

export async function writeJson(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export async function readText(filePath) {
  return fs.readFile(filePath, 'utf8');
}

export async function loadSources({ validate = true } = {}) {
  const doc = parseYaml(await readText(SOURCES_PATH));
  if (validate) validateSourcesDoc(doc);
  return doc;
}

export function validateSourcesDoc(doc) {
  if (!doc || typeof doc !== 'object') throw new Error('sources.yaml must be an object');
  if (doc.commercial_mode_default !== true) throw new Error('sources.yaml commercial_mode_default must be true');
  const sources = Array.isArray(doc.sources) ? doc.sources : [];
  if (sources.length !== 16) throw new Error(`sources.yaml must list 16 sources, got ${sources.length}`);
  const ids = sources.map((source) => source.id);
  if (new Set(ids).size !== ids.length) throw new Error('sources.yaml contains duplicate source ids');
  for (const id of ALL_SOURCE_IDS) {
    if (!ids.includes(id)) throw new Error(`sources.yaml is missing ${id}`);
  }
  const commercial = sources.filter((source) => source.commercial_ok === true);
  const blocked = sources.filter((source) => source.commercial_ok === false);
  if (commercial.length !== 11) throw new Error(`expected 11 commercial_ok sources, got ${commercial.length}`);
  if (blocked.length !== 5) throw new Error(`expected 5 blocked sources, got ${blocked.length}`);
  for (const id of BLOCKED_SOURCE_IDS) {
    const source = sources.find((item) => item.id === id);
    if (source.commercial_ok !== false) throw new Error(`${id} must stay commercial_ok:false`);
  }
  for (const id of COMMERCIAL_SOURCE_IDS) {
    const source = sources.find((item) => item.id === id);
    if (source.commercial_ok !== true) throw new Error(`${id} must stay commercial_ok:true`);
    if (/NC|NonCommercial|No-Commercial/i.test(source.license || '')) {
      throw new Error(`${id} is commercial_ok with a non-commercial licence`);
    }
  }
  const live = sources.find((source) => source.id === 'modeldial_live_status');
  if (!String(live.endpoints?.live_status || '').includes('/api/status/summary')) {
    throw new Error('modeldial_live_status must record /api/status/summary');
  }
  const aa = sources.find((source) => source.id === 'artificial_analysis');
  if (!String(aa.auth || '').includes('x-api-key')) throw new Error('artificial_analysis must use x-api-key');
  if (!String(aa.deprecated_do_not_use || '').includes('/api/data/v1/')) {
    throw new Error('artificial_analysis must mark /api/data/v1/* deprecated');
  }
  if (!aa.api_key_env || aa.on_missing_key !== null) {
    throw new Error('artificial_analysis must degrade to null when its key env is missing');
  }
  const superclue = sources.find((source) => source.id === 'superclue');
  if (superclue.access !== 'web_reference') throw new Error('superclue must stay link-only web_reference');
  const gallery = sources.find((source) => source.id === 'arenagalleri');
  if (gallery.tier !== 'P2' || gallery.commercial_ok !== true) {
    throw new Error('arenagalleri must stay P2 commercial_ok demo link-out');
  }
  const swebench = sources.find((source) => source.id === 'swebench');
  if (swebench.tier !== 'P3' || swebench.commercial_ok !== true || !/Verified/.test(swebench.caveat || '')) {
    throw new Error('swebench must stay P3 historical-only with Verified excluded');
  }
  return true;
}

export function createAjv() {
  return new Ajv2020({
    allErrors: true,
    strict: false,
    allowUnionTypes: true,
    formats: { date: /^\d{4}-\d{2}-\d{2}$/ },
  });
}

const ajv = createAjv();
const compiled = new Map();

export function schemaPath(name) {
  const file = SCHEMA_FILES[name];
  if (!file) throw new Error(`unknown schema: ${name}`);
  return path.join(SCHEMA_DIR, file);
}

export async function compileSchema(name) {
  if (!compiled.has(name)) {
    const schema = await readJson(schemaPath(name));
    compiled.set(name, ajv.compile(schema));
  }
  return compiled.get(name);
}

export function formatAjvErrors(errors) {
  return (errors || [])
    .map((error) => `${error.instancePath || '/'} ${error.message}`.trim())
    .join('; ');
}

export async function validateWithSchemaAsync(name, value) {
  const validate = await compileSchema(name);
  if (!validate(value)) {
    throw new Error(`${name} schema validation failed: ${formatAjvErrors(validate.errors)}`);
  }
  return true;
}

export function validateWithSchema(name, value) {
  const validate = compiled.get(name);
  if (!validate) throw new Error(`schema ${name} is not compiled yet`);
  if (!validate(value)) {
    throw new Error(`${name} schema validation failed: ${formatAjvErrors(validate.errors)}`);
  }
  return true;
}

export async function compileAllSchemas() {
  for (const name of Object.keys(SCHEMA_FILES)) await compileSchema(name);
}

export function sourceMap(sourcesDoc) {
  return new Map(sourcesDoc.sources.map((source) => [source.id, source]));
}

export function sourceEndpoint(source, key) {
  if (!source) throw new Error('unknown source');
  const endpoints = source.endpoints;
  if (Array.isArray(endpoints)) {
    const found = endpoints.find((item) => item.id === key);
    if (!found) throw new Error(`source ${source.id} has no endpoint ${key}`);
    return found.url;
  }
  const url = endpoints?.[key];
  if (!url) throw new Error(`source ${source.id} has no endpoint ${key}`);
  return url;
}

export function assertCommercialMode(sourcesDoc, env = process.env) {
  const envValue = env[COMMERCIAL_MODE_ENV];
  if (envValue !== undefined && String(envValue).toLowerCase() !== 'true') {
    throw new Error(`${COMMERCIAL_MODE_ENV}=${envValue} is not allowed; commercial mode must stay true`);
  }
  if (sourcesDoc.commercial_mode_default !== true && sourcesDoc.commercial_mode !== true) {
    throw new Error('sources.yaml must default to commercial mode');
  }
  return true;
}

export function assertFetchableSource(source) {
  if (!source) throw new Error('unknown source');
  if (source.commercial_ok !== true) throw new Error(`source ${source.id} is not commercial_ok and must never be fetched`);
  if (BLOCKED_SOURCE_IDS.includes(source.id)) throw new Error(`source ${source.id} is blocked`);
  if (HISTORICAL_SOURCE_IDS.includes(source.id)) throw new Error(`source ${source.id} is historical-only`);
  if (source.access === 'web_reference') throw new Error(`source ${source.id} is link-only and must not be fetched`);
  return true;
}

export function assertUrlAllowed(url) {
  const lowered = String(url).toLowerCase();
  for (const fragment of BLOCKED_URL_FRAGMENTS) {
    if (lowered.includes(fragment)) throw new Error(`blocked URL: ${url}`);
  }
  return true;
}

// alternate_source rows are added by hand from verified snapshots, so a fetch cannot rebuild them.
export function alternateRowsToCarry(fetchedRows, previousRows) {
  const key = (row) => `${row.model_key}|${row.metric}`;
  const fetched = new Set(fetchedRows.map(key));
  return previousRows.filter((row) => row.source_record?.alternate_source === true && !fetched.has(key(row)));
}

export function sortByModelKey(rows) {
  return [...rows].sort((a, b) =>
    String(a.model_key || a.canonical_model_id).localeCompare(String(b.model_key || b.canonical_model_id)),
  );
}

export function parseReasoningTier(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim().toLowerCase();
  if (!text) return null;
  if (text === 'x-high' || text === 'xhigh') return 'xhigh';
  if (text === 'max' || text === 'maximum') return 'max';
  if (text === 'high') return 'high';
  if (text === 'medium' || text === 'med') return 'medium';
  if (text === 'low') return 'low';
  if (text === 'none') return 'none';
  if (text === 'default') return 'default';
  return null;
}

export function tierFromParenthetical(name) {
  const match = String(name || '').match(/\((none|low|medium|high|xhigh|x-high|max|default)\)\s*$/i);
  return match ? parseReasoningTier(match[1]) : null;
}

export function normalizeModelName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, '');
}

export function unique(values) {
  return [...new Set(values.filter((value) => value !== null && value !== undefined && value !== ''))];
}
