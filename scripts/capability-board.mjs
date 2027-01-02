// 能力主榜（冻结规则 v1.1）：只做 LiveBench 三项，缺任一项进暂定榜。
import fs from 'node:fs';
import path from 'node:path';

export const CONFIG_PATH = 'data/models/capability-board.json';
export const OUTPUT_PATH = 'data/models/capability.json';

export function loadConfig(root = process.cwd()) {
  return JSON.parse(fs.readFileSync(path.join(root, CONFIG_PATH), 'utf8'));
}

export function assertConfig(config) {
  const total = config.dimensions.reduce((sum, d) => sum + d.weight, 0);
  if (Math.abs(total - 1) > 1e-9) {
    throw new Error(`dimension weights must sum to 1, got ${total}`);
  }
  for (const d of config.dimensions) {
    if (!(d.upper > d.lower)) throw new Error(`invalid scale for ${d.key}`);
    if (!(d.n > 0)) throw new Error(`invalid sample size for ${d.key}`);
  }
  const sim = config.simulation;
  if (!(sim.iterations > 0) || !Number.isInteger(sim.seed)) {
    throw new Error('simulation needs a fixed integer seed and positive iteration count');
  }
  return config;
}

const clamp = (value, low = 0, high = 100) => Math.min(high, Math.max(low, value));

// 单维分：按标尺线性映射后截断到 0–100。
export function dimensionScore(raw, dim) {
  return clamp((100 * (raw - dim.lower)) / (dim.upper - dim.lower));
}

// 单维标准误（原始分口径）：100 × √(max(0.02, p(1−p)) / n)，p = 原始分/100。
export function dimensionStandardError(raw, dim) {
  const p = raw / 100;
  return 100 * Math.sqrt(Math.max(0.02, p * (1 - p)) / dim.n);
}

// 误差按原始分传递，不因截断而变小。
export function dimensionVariance(raw, dim) {
  const scaled = (100 / (dim.upper - dim.lower)) * dimensionStandardError(raw, dim);
  return Math.pow(dim.weight * scaled, 2);
}

export function normalCdf(x) {
  const sign = x < 0 ? -1 : 1;
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return 0.5 * (1 + sign * (1 - poly * Math.exp(-z * z)));
}

export function winProbability(a, b) {
  const denom = Math.sqrt(a.variance + b.variance);
  if (!(denom > 0)) return a.score === b.score ? 0.5 : a.score > b.score ? 1 : 0;
  return normalCdf((a.score - b.score) / denom);
}

export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalDraw(random) {
  let u = random();
  if (u <= Number.EPSILON) u = Number.EPSILON;
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const round1 = (value) => Math.round(value * 10) / 10;
const round2 = (value) => Math.round(value * 100) / 100;

function quantile(sorted, q) {
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const low = Math.floor(pos);
  const high = Math.ceil(pos);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (pos - low);
}

export function evaluateModel(modelKey, values, config, meta = {}) {
  const missing = config.dimensions.filter((d) => typeof values[d.metric] !== 'number');
  const tier = config.tiers.by_model[modelKey] ?? null;
  const reasons = [];
  if (missing.length) reasons.push(`缺测：${missing.map((d) => d.label_zh).join('、')}`);
  if (!tier) reasons.push(`未注明 ${config.tiers.release} 版来源实测档位`);
  if (reasons.length) return { model_key: modelKey, status: 'pending', reasons };

  let score = 0;
  let variance = 0;
  const dims = config.dimensions.map((dim) => {
    const raw = values[dim.metric];
    score += dim.weight * dimensionScore(raw, dim);
    variance += dimensionVariance(raw, dim);
    return {
      key: dim.key,
      label_zh: dim.label_zh,
      metric: dim.metric,
      raw,
      score: round1(dimensionScore(raw, dim)),
      standard_error: round2(dimensionStandardError(raw, dim)),
    };
  });

  return {
    model_key: modelKey,
    status: 'ranked',
    tier,
    tier_source: 'livebench',
    tier_release: config.tiers.release,
    measured_at: meta.measured_at ?? null,
    source_url: meta.source_url ?? null,
    score: round1(score),
    variance,
    standard_error: round2(Math.sqrt(variance)),
    dimensions: dims,
  };
}

// 梯队：按能力分从高到低，当前梯队首位胜过某模型的概率 ≥ 阈值时另开一队。
export function assignTiers(ranked, threshold) {
  const tiers = [];
  let current = [];
  for (const model of ranked) {
    if (!current.length) {
      current = [model];
      continue;
    }
    const leader = current[0];
    if (winProbability(leader, model) >= threshold) {
      tiers.push(current);
      current = [model];
    } else {
      current.push(model);
    }
  }
  if (current.length) tiers.push(current);
  return tiers.map((members, index) => ({
    tier: index + 1,
    label_zh: `第 ${index + 1} 梯队`,
    members: members.map((m) => m.model_key),
  }));
}

// 名次区间：固定种子模拟，只用于区间，不用于分队。
export function rankIntervals(ranked, config) {
  const { seed, iterations, low_quantile: lowQ, high_quantile: highQ } = config.simulation;
  const random = mulberry32(seed);
  const ranks = new Map(ranked.map((m) => [m.model_key, []]));
  const dims = config.dimensions;

  for (let iter = 0; iter < iterations; iter += 1) {
    const draw = ranked.map((model) => {
      let score = 0;
      for (let i = 0; i < dims.length; i += 1) {
        const dim = dims[i];
        const se = dimensionStandardError(model.dimensions[i].raw, dim);
        const scaled = (100 / (dim.upper - dim.lower)) * se;
        score += dim.weight * (dimensionScore(model.dimensions[i].raw, dim) + scaled * normalDraw(random));
      }
      return { key: model.model_key, score };
    });
    draw.sort((a, b) => (b.score - a.score) || a.key.localeCompare(b.key));
    draw.forEach((entry, index) => ranks.get(entry.key).push(index + 1));
  }

  const intervals = {};
  for (const [key, list] of ranks) {
    const sorted = [...list].sort((a, b) => a - b);
    // 分位插值会得到小数，名次是整数：向下/向上取整，区间只会变宽不会漏掉真实名次。
    intervals[key] = {
      low: Math.floor(quantile(sorted, lowQ)),
      high: Math.ceil(quantile(sorted, highQ)),
    };
  }
  return intervals;
}

export function buildCapabilityBoard({ measurements, config, displayNames = {} }) {
  assertConfig(config);
  const byModel = new Map();
  for (const row of measurements.rows) {
    const dim = config.dimensions.find((d) => d.metric === row.metric);
    if (!dim) continue;
    if (!byModel.has(row.canonical_model_id)) byModel.set(row.canonical_model_id, {});
    const bucket = byModel.get(row.canonical_model_id);
    // 同一模型的同名指标出现两次说明数据源重复，按缺测处理而不是取其一。
    bucket[row.metric] = bucket[row.metric] === undefined ? row.value : null;
    if (bucket[`${row.metric}__meta`] === undefined) {
      bucket[`${row.metric}__meta`] = { measured_at: row.measured_at, source_url: row.source_url };
    }
  }

  const primary = config.dimensions[0].metric;
  const evaluated = [...byModel.entries()]
    .map(([modelKey, values]) => evaluateModel(modelKey, values, config, values[`${primary}__meta`] ?? {}))
    .map((entry) => ({ ...entry, display_name: displayNames[entry.model_key] ?? entry.model_key }));

  const ranked = evaluated
    .filter((e) => e.status === 'ranked')
    .sort((a, b) => (b.score - a.score) || a.model_key.localeCompare(b.model_key));

  const intervals = rankIntervals(ranked, config);
  const tiers = assignTiers(ranked, config.tier_threshold);
  const tierOf = new Map();
  for (const tier of tiers) for (const key of tier.members) tierOf.set(key, tier.tier);

  const rows = ranked.map((model, index) => ({
    ...model,
    rank: index + 1,
    rank_low: intervals[model.model_key].low,
    rank_high: intervals[model.model_key].high,
    tier: tierOf.get(model.model_key),
    source_tier: model.tier,
  }));

  const pending = evaluated
    .filter((e) => e.status === 'pending')
    .sort((a, b) => a.model_key.localeCompare(b.model_key));

  return {
    version: config.version,
    rule_version: config.rule_version,
    generated_at: new Date().toISOString(),
    source: config.source,
    tiers_config: config.tiers,
    tier_threshold: config.tier_threshold,
    simulation: config.simulation,
    dimensions: config.dimensions,
    notes: config.notes,
    rows,
    pending,
    tiers,
    summary: {
      ranked: rows.length,
      pending: pending.length,
      tier_sizes: tiers.map((t) => t.members.length),
    },
  };
}

export function loadDisplayNames(root = process.cwd()) {
  const dir = path.join(root, 'data/models/cards');
  const names = {};
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const card = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    if (card.canonical_model_id) names[card.canonical_model_id] = card.display_name;
  }
  return names;
}

export function main(root = process.cwd()) {
  const config = loadConfig(root);
  const measurements = JSON.parse(fs.readFileSync(path.join(root, 'data/models/measurements.json'), 'utf8'));
  const board = buildCapabilityBoard({
    measurements,
    config,
    displayNames: loadDisplayNames(root),
  });
  fs.writeFileSync(path.join(root, OUTPUT_PATH), `${JSON.stringify(board, null, 2)}\n`);
  const sizes = board.summary.tier_sizes.join('/');
  console.log(
    `data:capability OK ranked=${board.summary.ranked} pending=${board.summary.pending} tiers=${sizes}`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
