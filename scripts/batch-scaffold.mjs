#!/usr/bin/env node
/**
 * Batch generation scaffold for Triss-Tools Astro pSEO site.
 *
 * Current mode: PENDING_SEO_DATA_V1_CONTRACT.
 * - Reads cached JSON files from ./data/seo_data_cache (if present).
 * - Enforces affiliate_ref compliance (`config_key | null` only) across every raw JSON file.
 * - Never prints document payloads or secrets to logs.
 * - Emits ./data/manifest.json consumed by Astro's getStaticPaths().
 *   While v1 contract is pending, rankingPages/pricingPages stay empty and Astro
 *   falls back to skeleton wireframe fixtures when ALLOW_SKELETON_PREVIEW !== 'false'.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AFFILIATE_CONFIG_KEY_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const FORBIDDEN_AFFILIATE_FRAGMENTS = [
  'http://',
  'https://',
  '//',
  'www.',
  '?',
  '=',
  '&',
  '/',
  'utm_',
  'bearer ',
  'sk-',
  'ghp_',
];

export function isValidAffiliateRef(value) {
  if (value === null) return true;
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed !== value || trimmed.length === 0) return false;
  const lower = trimmed.toLowerCase();
  for (const frag of FORBIDDEN_AFFILIATE_FRAGMENTS) {
    if (lower.includes(frag)) return false;
  }
  if (/\.(com|net|org|io|co|ai|dev|app|gg|ly|to|me|xyz|cn|global)$/i.test(lower)) {
    return false;
  }
  return AFFILIATE_CONFIG_KEY_RE.test(trimmed);
}

/**
 * #246 batch plan validation (mirrors src/lib/batch-plan.ts).
 * Checks capacity ranges, priority order, unique slugs and alphabetical
 * canonical compare slugs. Returns a list of problems (empty = valid).
 */
export function validateBatchPlanShape(plan) {
  const errors = [];
  if (!plan || typeof plan !== 'object' || !plan.templates) {
    return ['batch plan is missing a templates object'];
  }
  const { C, B, A } = plan.templates;
  if (!C || !B || !A) {
    return ['batch plan needs templates C, B and A'];
  }
  if (C.priority !== 1 || B.priority !== 2 || A.priority !== 3) {
    errors.push('Template priority must be C=1, B=2, A=3');
  }
  const checkCapacity = (label, count, capacity) => {
    if (!capacity || typeof capacity.min !== 'number' || typeof capacity.max !== 'number') {
      errors.push(`${label} capacity range is missing`);
      return;
    }
    if (count < capacity.min || count > capacity.max) {
      errors.push(`${label} count ${count} outside capacity ${capacity.min}-${capacity.max}`);
    }
  };
  const providers = Array.isArray(C.providers) ? C.providers : [];
  const alternatives = Array.isArray(B.alternatives) ? B.alternatives : [];
  const compare = Array.isArray(A.compare) ? A.compare : [];
  checkCapacity('providers', providers.length, C.capacity);
  checkCapacity('alternatives', alternatives.length, B.capacity);
  checkCapacity('compare', compare.length, A.capacity);

  const checkUnique = (label, list) => {
    const seen = new Set();
    for (const entry of list) {
      if (!entry || typeof entry.slug !== 'string') {
        errors.push(`${label} entry is missing a slug`);
        continue;
      }
      if (seen.has(entry.slug)) errors.push(`Duplicate ${label} slug: ${entry.slug}`);
      seen.add(entry.slug);
    }
  };
  checkUnique('provider', providers);
  checkUnique('alternatives', alternatives);
  checkUnique('compare', compare);

  for (const entry of compare) {
    const slug = entry && entry.slug;
    if (typeof slug !== 'string') continue;
    const parts = slug.split('-vs-');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      errors.push(`Compare slug must look like a-vs-b: ${slug}`);
      continue;
    }
    const [a, b] = parts;
    if (a >= b) {
      errors.push(`Compare slug is not alphabetical canonical: ${slug}`);
    }
    if (entry.toolA && entry.toolB) {
      const expected = `${String(entry.toolA).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-vs-${String(entry.toolB)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}`;
      if (expected !== slug) {
        errors.push(`Compare slug ${slug} does not match tools ${entry.toolA} vs ${entry.toolB}`);
      }
    }
  }

  const published = (list) => list.filter((entry) => entry && entry.status === 'published').length;
  if (published(providers) < 8) errors.push('Template C needs 8-10 published provider pages');
  if (published(alternatives) < 1) errors.push('Template B needs at least one published skeleton page');
  if (published(compare) < 1) errors.push('Template A needs at least one published skeleton page');

  /* ----- v2: 90-day rollout + per-entry phase metadata ----- */
  validateRollout(plan.rollout, errors);
  for (const entry of providers) validateEntryMeta('provider', entry, errors);
  for (const entry of alternatives) validateEntryMeta('alternatives', entry, errors);
  for (const entry of compare) validateEntryMeta('compare', entry, errors);

  const countPhase = (list, phase) => list.filter((entry) => entry && entry.phase === phase).length;
  if (countPhase(providers, 2) !== providers.length) {
    errors.push('Template C provider pages all belong to rollout phase 2');
  }
  const bPhase2 = countPhase(alternatives, 2);
  const bPhase3 = countPhase(alternatives, 3);
  if (bPhase2 < 3 || bPhase2 > 5) {
    errors.push(`Template B needs 3-5 alternatives pages in phase 2, got ${bPhase2}`);
  }
  if (bPhase2 + bPhase3 < 8 || bPhase2 + bPhase3 > 10) {
    errors.push(`Template B needs 8-10 planned alternatives pages across phases 2-3, got ${bPhase2 + bPhase3}`);
  }
  const aPhase3 = countPhase(compare, 3);
  if (aPhase3 < 8 || aPhase3 > 12) {
    errors.push(`Template A needs 8-12 compare pages in phase 3, got ${aPhase3}`);
  }

  const seeds = plan.keywordSeeds;
  if (!seeds || typeof seeds !== 'object') {
    errors.push('Batch plan is missing the v2 keywordSeeds block');
  } else {
    if (seeds.file !== 'data/keyword-seeds.json') {
      errors.push(`keywordSeeds.file must be data/keyword-seeds.json, got ${seeds.file}`);
    }
    if (seeds.count !== 10) errors.push(`keywordSeeds.count must be 10, got ${seeds.count}`);
    const phaseTotal = Object.values(seeds.phases ?? {}).reduce((sum, n) => sum + Number(n), 0);
    if (phaseTotal !== seeds.count) {
      errors.push(`keywordSeeds phase counts (${phaseTotal}) must add up to ${seeds.count}`);
    }
    if (seeds.phases?.['1'] !== 5 || seeds.phases?.['2'] !== 3 || seeds.phases?.['3'] !== 2) {
      errors.push('keywordSeeds phases must be 5 / 3 / 2 for phases 1 / 2 / 3');
    }
    if (seeds.evidenceStatus !== 'pending-google-verification') {
      errors.push('keywordSeeds.evidenceStatus must be pending-google-verification');
    }
    if (!seeds.evidenceLabel || !seeds.evidenceLabel.includes('待 Google 排名与搜索量复核')) {
      errors.push('keywordSeeds.evidenceLabel must state 待 Google 排名与搜索量复核');
    }
  }
  return errors;
}

export const ROLLOUT_EXPECTED_PHASES = [
  { phase: 1, days: '1-14', weeks: 'W1-W2' },
  { phase: 2, days: '15-45', weeks: 'W3-W6' },
  { phase: 3, days: '46-90', weeks: 'W7-W13' },
];
export const PLANNED_WEEK_RE = /^W([1-9]|1[0-3])$/;

function validateRollout(rollout, errors) {
  if (!rollout || typeof rollout !== 'object') {
    errors.push('Batch plan is missing the v2 rollout block');
    return;
  }
  if (rollout.totalDays !== 90) {
    errors.push(`Rollout totalDays must be 90, got ${rollout.totalDays}`);
  }
  if (!Array.isArray(rollout.phases) || rollout.phases.length !== ROLLOUT_EXPECTED_PHASES.length) {
    errors.push('Rollout must define exactly three phases');
    return;
  }
  ROLLOUT_EXPECTED_PHASES.forEach((expected, idx) => {
    const phase = rollout.phases[idx];
    if (!phase || phase.phase !== expected.phase) {
      errors.push(`Rollout phase ${expected.phase} is missing or out of order`);
      return;
    }
    if (phase.days !== expected.days) {
      errors.push(`Rollout phase ${phase.phase} days must be ${expected.days}, got ${phase.days}`);
    }
    if (phase.weeks !== expected.weeks) {
      errors.push(`Rollout phase ${phase.phase} weeks must be ${expected.weeks}, got ${phase.weeks}`);
    }
    const target = phase.targetPages;
    if (
      !target ||
      typeof target.min !== 'number' ||
      typeof target.max !== 'number' ||
      target.min > target.max ||
      target.min <= 0
    ) {
      errors.push(`Rollout phase ${phase.phase} has an invalid targetPages range`);
    } else if (
      typeof phase.plannedPages === 'number' &&
      (phase.plannedPages < target.min || phase.plannedPages > target.max)
    ) {
      errors.push(
        `Rollout phase ${phase.phase} plannedPages ${phase.plannedPages} outside ${target.min}-${target.max}`
      );
    }
    if (!phase.weeklyPace || !phase.scope || !phase.completeWhen) {
      errors.push(`Rollout phase ${phase.phase} needs weeklyPace, scope and completeWhen`);
    }
  });
  if (typeof rollout.maxIndexablePages !== 'number' || rollout.maxIndexablePages < 1) {
    errors.push('Rollout needs a positive maxIndexablePages cap');
  }
  if (!Array.isArray(rollout.rules) || rollout.rules.length < 3) {
    errors.push('Rollout needs at least three explicit rules');
  }
}

function validateEntryMeta(label, entry, errors) {
  const id = `${label} ${entry && entry.slug ? entry.slug : '<no-slug>'}`;
  if (!entry || typeof entry !== 'object') {
    errors.push(`${label} entry is not an object`);
    return;
  }
  if (entry.indexable !== false) {
    errors.push(`${id}: indexable must be false during the 90-day rollout`);
  }
  if (typeof entry.tested !== 'boolean') {
    errors.push(`${id}: tested must be a boolean`);
  }
  if (entry.searchDemand !== 'pending-google' && entry.searchDemand !== 'unknown') {
    errors.push(`${id}: searchDemand must be pending-google or unknown`);
  }
  const phase = entry.phase;
  if (phase !== null && phase !== 1 && phase !== 2 && phase !== 3) {
    errors.push(`${id}: phase must be 1, 2, 3 or null`);
  }
  if (phase === null) {
    if (entry.plannedWeek !== null) errors.push(`${id}: unplanned entry must have plannedWeek null`);
    if (entry.status !== 'reserved') errors.push(`${id}: entry without a phase must stay reserved`);
  } else if (typeof entry.plannedWeek !== 'string' || !PLANNED_WEEK_RE.test(entry.plannedWeek)) {
    errors.push(`${id}: phase ${phase} entry needs a plannedWeek like W3 (got ${entry.plannedWeek})`);
  }
}

/**
 * v2 keyword seed validation (mirrors the seed shape in data/keyword-seeds.json).
 * Evidence is a non-Google approximation, so every seed must carry the
 * pending-Google label and stay non-indexable.
 */
export function validateKeywordSeeds(data) {
  const errors = [];
  if (!data || typeof data !== 'object') return ['keyword seeds file is not an object'];
  if (data.schemaVersion !== 'pseo-keyword-seeds-v1') {
    errors.push(`keyword seeds schemaVersion must be pseo-keyword-seeds-v1, got ${data.schemaVersion}`);
  }
  const evidence = data.evidence || {};
  if (evidence.status !== 'pending-google-verification') {
    errors.push('keyword seeds evidence.status must be pending-google-verification');
  }
  if (!String(evidence.label || '').includes('待 Google 排名与搜索量复核')) {
    errors.push('keyword seeds evidence.label must state 待 Google 排名与搜索量复核');
  }
  const seeds = Array.isArray(data.seeds) ? data.seeds : [];
  if (seeds.length !== 10) errors.push(`keyword seeds must contain 10 entries, got ${seeds.length}`);

  const phaseCounts = { 1: 0, 2: 0, 3: 0 };
  const templateCounts = { C: 0, A: 0, 'free-tier': 0 };
  const ids = new Set();
  for (const seed of seeds) {
    const id = seed && seed.id ? seed.id : '<no-id>';
    if (!seed || typeof seed !== 'object') {
      errors.push('keyword seed entry is not an object');
      continue;
    }
    if (ids.has(seed.id)) errors.push(`duplicate keyword seed id: ${seed.id}`);
    ids.add(seed.id);
    if (seed.indexable !== false) errors.push(`${id}: keyword seed must stay non-indexable`);
    if (seed.searchDemand !== 'pending-google') {
      errors.push(`${id}: searchDemand must be pending-google`);
    }
    if (![1, 2, 3].includes(seed.phase)) {
      errors.push(`${id}: phase must be 1, 2 or 3`);
    } else {
      phaseCounts[seed.phase] += 1;
    }
    if (!['C', 'A', 'free-tier'].includes(seed.template)) {
      errors.push(`${id}: template must be C, A or free-tier`);
    } else {
      templateCounts[seed.template] += 1;
    }
    /* 2026-12-30 new-route build: C -> /models/<slug>/, free-tier -> /perks/ */
    const routePrefix = seed.template === 'C' ? '/models/' : seed.template === 'A' ? '/compare/' : '/perks/';
    if (typeof seed.route !== 'string' || !seed.route.startsWith(routePrefix)) {
      errors.push(`${id}: route ${seed.route} must start with ${routePrefix}`);
    }
    const summaryLength = String(seed.summary || '').trim().length;
    if (summaryLength < 120 || summaryLength > 220) {
      errors.push(`${id}: summary length ${summaryLength} outside 120-220`);
    }
    if (!Array.isArray(seed.faq) || seed.faq.length < 3 || seed.faq.length > 5) {
      errors.push(`${id}: faq must contain 3-5 items`);
    }
    if (!Array.isArray(seed.relatedLinks) || seed.relatedLinks.length < 4 || seed.relatedLinks.length > 6) {
      errors.push(`${id}: relatedLinks must contain 4-6 items`);
    }
    if (!Array.isArray(seed.models) || seed.models.length < 2) {
      errors.push(`${id}: models must contain at least 2 price rows`);
    } else {
      for (const row of seed.models) {
        if (!/^https:\/\/[^\s]+$/.test(String(row.sourceUrl || ''))) {
          errors.push(`${id}: model row ${row.model} needs an https sourceUrl`);
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(row.checkedAt || ''))) {
          errors.push(`${id}: model row ${row.model} needs a YYYY-MM-DD checkedAt`);
        }
      }
    }
    const log = Array.isArray(seed.priceChangeLog) ? seed.priceChangeLog : [];
    if (seed.priceChangeLogStatus === 'bound') {
      if (log.length < 1) errors.push(`${id}: bound price change log needs at least one entry`);
      for (const entry of log) {
        if (!entry || !entry.date || !entry.oldPrice || !entry.newPrice) {
          errors.push(`${id}: price change log entry needs date, oldPrice and newPrice`);
        }
        if (!/^https:\/\/[^\s]+$/.test(String(entry && entry.sourceUrl))) {
          errors.push(`${id}: price change log entry needs an https sourceUrl`);
        }
      }
    } else if (seed.priceChangeLogStatus !== 'pending') {
      errors.push(`${id}: priceChangeLogStatus must be pending or bound`);
    }
    const hidden = seed.hiddenCosts || {};
    for (const key of ['cacheBilling', 'batchDiscount', 'minimumSpend', 'fxTaxNote', 'rpmTpmLimits']) {
      if (!hidden[key] || String(hidden[key]).trim().length < 10) {
        errors.push(`${id}: hiddenCosts.${key} is missing`);
      }
    }
    const monthly = seed.monthlyCostExample || {};
    if (monthly.billScreenshotStatus !== 'pending') {
      errors.push(`${id}: monthlyCostExample.billScreenshotStatus must be pending`);
    }
    if (!monthly.billScreenshotSlot) {
      errors.push(`${id}: monthlyCostExample.billScreenshotSlot is missing`);
    }
    if (seed.affiliateRef !== null && !isValidAffiliateRef(seed.affiliateRef)) {
      errors.push(`${id}: affiliateRef must be null or a config_key`);
    }
  }
  if (phaseCounts[1] !== 5 || phaseCounts[2] !== 3 || phaseCounts[3] !== 2) {
    errors.push(
      `keyword seed phases must be 5 / 3 / 2, got ${phaseCounts[1]} / ${phaseCounts[2]} / ${phaseCounts[3]}`
    );
  }
  if (templateCounts.C !== 7 || templateCounts.A !== 2 || templateCounts['free-tier'] !== 1) {
    errors.push(
      `keyword seed templates must be 7 C / 2 A / 1 free-tier, got ${templateCounts.C} / ${templateCounts.A} / ${templateCounts['free-tier']}`
    );
  }
  return errors;
}

export function loadBatchPlan(planPath = path.resolve(process.cwd(), 'data/batch-plan.json')) {
  const raw = fs.readFileSync(planPath, 'utf-8');
  const plan = JSON.parse(raw);
  const errors = validateBatchPlanShape(plan);
  if (errors.length > 0) {
    throw new Error(`Invalid batch plan (${path.basename(planPath)}): ${errors.join('; ')}`);
  }
  return plan;
}

export function validateRawAffiliateRefs(node, currentPath = '$') {
  if (Array.isArray(node)) {
    node.forEach((item, idx) => validateRawAffiliateRefs(item, `${currentPath}[${idx}]`));
    return;
  }
  if (node && typeof node === 'object') {
    for (const [key, val] of Object.entries(node)) {
      const nextPath = `${currentPath}.${key}`;
      if (key === 'affiliate_ref') {
        if (!isValidAffiliateRef(val)) {
          throw new Error(
            `Compliance violation at ${nextPath}: affiliate_ref must be config_key | null`
          );
        }
      } else {
        validateRawAffiliateRefs(val, nextPath);
      }
    }
  }
}

function parseArgs(argv) {
  const args = {
    inputDir: path.resolve(process.cwd(), 'data/seo_data_cache'),
    outputManifest: path.resolve(process.cwd(), 'data/manifest.json'),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '--input-dir' && argv[i + 1]) args.inputDir = path.resolve(argv[++i]);
    else if (tok === '--out' && argv[i + 1]) args.outputManifest = path.resolve(argv[++i]);
  }
  return args;
}

export function runBatchScaffold({ inputDir, outputManifest }) {
  const files = fs.existsSync(inputDir)
    ? fs.readdirSync(inputDir).filter((f) => f.endsWith('.json')).sort()
    : [];

  let inspectedCount = 0;
  let pendingContractCount = 0;

  for (const filename of files) {
    const fullPath = path.join(inputDir, filename);
    const bytes = fs.readFileSync(fullPath);
    const parsed = JSON.parse(bytes.toString('utf-8'));

    // Universal compliance check runs even before v1 field contract is bound
    validateRawAffiliateRefs(parsed, filename);
    inspectedCount += 1;
    pendingContractCount += 1;

    // Safe log: metadata only, never raw document body
    console.info(
      `scaffold INSPECT file=${filename} bytes=${bytes.length} status=PENDING_SEO_DATA_V1_CONTRACT`
    );
  }

  const planPath = path.resolve(process.cwd(), 'data/batch-plan.json');
  const plan = fs.existsSync(planPath) ? loadBatchPlan(planPath) : null;
  const seedsPath = path.resolve(process.cwd(), 'data/keyword-seeds.json');
  let keywordSeedCount = 0;
  if (fs.existsSync(seedsPath)) {
    const seedsData = JSON.parse(fs.readFileSync(seedsPath, 'utf-8'));
    const seedErrors = validateKeywordSeeds(seedsData);
    if (seedErrors.length > 0) {
      throw new Error(`Invalid keyword seeds (keyword-seeds.json): ${seedErrors.join('; ')}`);
    }
    keywordSeedCount = seedsData.seeds.length;
    console.info(
      `scaffold KEYWORDS ok seeds=${keywordSeedCount} evidence=${seedsData.evidence.status} indexable=0`
    );
  }
  if (plan) {
    const phaseCounts = { '1': 0, '2': 0, '3': 0, unplanned: 0 };
    for (const entry of [
      ...plan.templates.C.providers,
      ...plan.templates.B.alternatives,
      ...plan.templates.A.compare,
    ]) {
      const key = entry.phase === null || entry.phase === undefined ? 'unplanned' : String(entry.phase);
      phaseCounts[key] = (phaseCounts[key] ?? 0) + 1;
    }
    const summary = {
      providers: plan.templates.C.providers.length,
      alternatives: plan.templates.B.alternatives.length,
      compare: plan.templates.A.compare.length,
      publishedProviders: plan.templates.C.providers.filter((p) => p.status === 'published').length,
      publishedAlternatives: plan.templates.B.alternatives.filter((p) => p.status === 'published').length,
      publishedCompare: plan.templates.A.compare.filter((p) => p.status === 'published').length,
      keywordSeeds: keywordSeedCount,
      phases: phaseCounts,
    };
    console.info(
      `scaffold PLAN ok providers=${summary.providers}/${summary.publishedProviders} alternatives=${summary.alternatives}/${summary.publishedAlternatives} compare=${summary.compare}/${summary.publishedCompare} phases=p1:${phaseCounts['1']},p2:${phaseCounts['2']},p3:${phaseCounts['3']},none:${phaseCounts.unplanned} keywords=${keywordSeedCount}`
    );
  }

  const planPhaseCounts = plan
    ? {
        '1': [...plan.templates.C.providers, ...plan.templates.B.alternatives, ...plan.templates.A.compare].filter((e) => e.phase === 1).length,
        '2': [...plan.templates.C.providers, ...plan.templates.B.alternatives, ...plan.templates.A.compare].filter((e) => e.phase === 2).length,
        '3': [...plan.templates.C.providers, ...plan.templates.B.alternatives, ...plan.templates.A.compare].filter((e) => e.phase === 3).length,
        unplanned: [...plan.templates.C.providers, ...plan.templates.B.alternatives, ...plan.templates.A.compare].filter((e) => e.phase === null || e.phase === undefined).length,
      }
    : { '1': 0, '2': 0, '3': 0, unplanned: 0 };

  const manifest = {
    contractStatus: 'pending_v1',
    generatedAt: new Date().toISOString(),
    sourceBucket: 'seo_data',
    rankingPages: [],
    pricingPages: [],
    providerPages: [],
    alternativesPages: [],
    comparePages: [],
    batchPlan: plan
      ? {
          providers: plan.templates.C.providers.length,
          alternatives: plan.templates.B.alternatives.length,
          compare: plan.templates.A.compare.length,
          keywordSeeds: keywordSeedCount,
          phases: planPhaseCounts,
        }
      : { providers: 0, alternatives: 0, compare: 0, keywordSeeds: 0, phases: { '1': 0, '2': 0, '3': 0, unplanned: 0 } },
  };

  fs.mkdirSync(path.dirname(outputManifest), { recursive: true });
  fs.writeFileSync(outputManifest, `${JSON.stringify(manifest, null, 2)}\n`, 'utf-8');

  console.info(
    `scaffold COMPLETE inspected=${inspectedCount} pending_v1=${pendingContractCount} ranking_pages=0 pricing_pages=0 manifest=${outputManifest}`
  );
  return manifest;
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  const args = parseArgs(process.argv.slice(2));
  try {
    runBatchScaffold(args);
  } catch (err) {
    console.error(`scaffold ERROR: ${err instanceof Error ? err.message : 'Unexpected error'}`);
    process.exit(1);
  }
}
