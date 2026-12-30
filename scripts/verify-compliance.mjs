#!/usr/bin/env node
/**
 * Compliance & skeleton verification suite for triss_pseo_astro (#246).
 *
 * Unit tests:
 * 1. affiliate_ref validator strictly enforces `config_key | null`
 * 2. Altare client URL builder, flat filename validator, and safe log formatter
 * 3. Repository static scan for forbidden secrets, hardcoded tokens, or plaintext affiliate URLs
 * 4. Affiliate budget cap (<= 3 per page, null refs never consume budget)
 * 5. Freshness window (checked_at > 30 days -> "Needs Review / 待复核")
 * 6. Forbidden copy guard (absolutist claims + cracked / pirated terms, EN + CN)
 * 7. Compare slug canonicalisation (alphabetical `/compare/a-vs-b`, reverse detection)
 * 8. Weekly price diff + ntfy push (env-only config, redacted logs)
 * 9. Batch plan shape (capacity ranges, priority C->B->A, canonical compare slugs)
 *
 * `--check-dist` assertions:
 * 10. Required static output paths (hubs, template pages, redirect pages, redirect manifests)
 * 11. Universal #246 page rules for every built HTML page:
 *     H1, ~160 char summary, comparison table, FAQ 3-5, JSON-LD, breadcrumbs,
 *     4-6 internal links, updated date, provenance/freshness, sponsored disclosure,
 *     affiliate cap <= 3 with exact rel, zero popups, zero forbidden copy
 * 12. Template-specific checks: C master table (sort + calculator), C provider pages,
 *     B alternatives (missing field + verified-first order), A compare (6 sections +
 *     alphabetical canonical slug), reverse compare 301 redirects + manifests
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildSeoDataUrl,
  formatSafeAuditLog,
  validateSeoDataFilename,
} from './altare-seo-sync.mjs';
import {
  isValidAffiliateRef,
  loadBatchPlan,
  validateBatchPlanShape,
  validateRawAffiliateRefs,
} from './batch-scaffold.mjs';
import {
  DEFAULT_NTFY_BASE_URL,
  diffSnapshots,
  formatNtfyMessage,
  formatSafeNtfyLog,
  normalizeSnapshot,
  pushNtfy,
} from './weekly-price-diff.mjs';
import {
  BANNED_VERDICT_PHRASES,
  FRESHNESS_WINDOW_DAYS,
  FTC_DISCLOSURE_CN,
  MAX_AFFILIATE_SLOTS_PER_PAGE,
  MAX_INDEXNOW_URLS_PER_POST,
  MAX_TEMPLATE_SHARED_SHINGLE_RATIO,
  MIN_PURCHASE_CHANNELS_PER_ITEM,
  MIN_VERIFIED_ALTERNATIVES,
  PAID_LINK_LABEL,
  SPONSORED_DISCLOSURE_REL,
  planAffiliateBudget,
} from '../src/lib/contracts.ts';
import { evaluateFreshness, isoDateDaysAgo } from '../src/lib/freshness.ts';
import { assertCleanCopy, assertScenarioVerdict, findForbiddenTerms } from '../src/lib/content-guard.ts';
import {
  canonicalCompareSlug,
  isCanonicalCompareSlug,
  parseCompareSlug,
  reverseCompareSlug,
} from '../src/lib/compare.ts';
import { validateKeywordSeeds } from './batch-scaffold.mjs';
import {
  buildSitemapIndexXml,
  buildSitemapXml,
  collectIndexablePages,
  resolveLastmod,
} from './sitemap-v2.mjs';
import {
  buildIndexNowPayload,
  chunkUrls,
  extractUrlsFromSitemap,
  formatSafeIndexNowLog,
  pushIndexNow,
} from './indexnow-push.mjs';
import { extractArticleText, sharedRatio, shingles } from './template-similarity.mjs';
import { runA5Checks } from './qa-a5.mjs';
import { partnerGroups } from '../src/lib/partner-groups.ts';

const ROOT = process.cwd();
const checkDist = process.argv.includes('--check-dist');
const warnings = [];

function warn(message) {
  warnings.push(message);
  console.warn(`WARN ${message}`);
}

/* ------------------------------------------------------------------ */
/* 1. affiliate_ref contract                                           */
/* ------------------------------------------------------------------ */
function testAffiliateRefContract() {
  assert.equal(isValidAffiliateRef(null), true);
  assert.equal(isValidAffiliateRef('slot_primary_partner'), true);
  assert.equal(isValidAffiliateRef('partner-a.v1'), true);
  assert.equal(isValidAffiliateRef('tier_01'), true);

  const invalidValues = [
    '',
    ' ',
    'https://partner.example.com/?ref=123',
    'http://partner.example.com',
    '//partner.example.com/go',
    'partner.com',
    'foo?utm_source=x',
    'slot/nested',
    'Bearer secret_token',
    'sk-live-123456',
    'UPPERCASE_KEY',
    123,
    {},
    [],
    undefined,
  ];

  for (const bad of invalidValues) {
    assert.equal(
      isValidAffiliateRef(bad),
      false,
      `Expected affiliate_ref=${JSON.stringify(bad)} to be rejected`
    );
  }

  assert.throws(
    () =>
      validateRawAffiliateRefs({
        entries: [{ affiliate_ref: 'https://affiliate.example.com/click?id=99' }],
      }),
    /Compliance violation/
  );
  validateRawAffiliateRefs({
    hero: { affiliate_ref: 'slot_primary_partner' },
    entries: [{ affiliate_ref: null }, { affiliate_ref: 'slot_secondary_partner' }],
  });
}

/* ------------------------------------------------------------------ */
/* 2. Altare contract + log safety                                     */
/* ------------------------------------------------------------------ */
function testAltareContractAndLogSafety() {
  assert.equal(
    buildSeoDataUrl('https://triss-hub.go.altare.global', null),
    'https://triss-hub.go.altare.global/api/pipeline/seo_data'
  );
  assert.equal(
    buildSeoDataUrl('https://triss-hub.go.altare.global/', 'batch_01.json'),
    'https://triss-hub.go.altare.global/api/pipeline/seo_data/batch_01.json'
  );

  assert.equal(validateSeoDataFilename('2026-12-28-batch.json'), '2026-12-28-batch.json');
  for (const badPath of ['../secret.json', 'sub/item.json', '/abs.json', 'bad.txt', 'a\\b.json']) {
    assert.throws(() => validateSeoDataFilename(badPath), /Invalid seo_data/);
  }

  const logLine = formatSafeAuditLog('GET', 'batch_01.json', 4096, 200);
  assert.equal(logLine, 'altare GET bucket=seo_data path=batch_01.json bytes=4096 status=200');
  assert.equal(logLine.includes('Bearer'), false);
}

/* ------------------------------------------------------------------ */
/* 3. repository scan                                                  */
/* ------------------------------------------------------------------ */
function walkFiles(dir, result = []) {
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.astro', 'data', '.git'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, result);
    else result.push(full);
  }
  return result;
}

function testRepositoryZeroSecretsAndZeroPlaintextAffiliateLinks() {
  const files = walkFiles(ROOT).filter((f) =>
    /\.(astro|ts|mjs|js|json|css|md|example)$/.test(f)
  );
  const secretPatterns = [
    /TRISS_HUB_TOKEN\s*=\s*[^\s#]+/,
    /Authorization:\s*Bearer\s+[A-Za-z0-9._-]{16,}/,
    /\bsk-[A-Za-z0-9]{16,}\b/,
    /\bghp_[A-Za-z0-9]{20,}\b/,
  ];
  // #241 rule: single pSEO landing domain (.loc.cc) must never be hardcoded in templates/src.
  const forbiddenClaimPatterns = [
    /(?<![A-Za-z0-9_-])loc\.cc(?![A-Za-z0-9_-])/i,
    /月内必见钱|月内回本|月入过万|必见钱|保证赚钱|快速回本|月入十万|躺赢/,
  ];

  const selfPath = path.resolve(ROOT, 'scripts/verify-compliance.mjs');

  for (const file of files) {
    if (path.resolve(file) === selfPath) continue;
    const content = fs.readFileSync(file, 'utf-8');
    for (const pattern of secretPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden secret pattern ${pattern} matched in ${path.relative(ROOT, file)}`
      );
    }
    for (const pattern of forbiddenClaimPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden #241 domain/claim pattern ${pattern} matched in ${path.relative(ROOT, file)}`
      );
    }
    if (file.includes(`${path.sep}src${path.sep}`) || file.includes(`${path.sep}config${path.sep}`)) {
      assert.equal(
        /https?:\/\/[^\s"'`>]+[?&](ref|aff|aff_id|partner_id|utm_source)=/i.test(content),
        false,
        `Plaintext affiliate link pattern detected in ${path.relative(ROOT, file)}`
      );
    }
  }
}

/* ------------------------------------------------------------------ */
/* 4. affiliate budget cap (<= 3 per page)                             */
/* ------------------------------------------------------------------ */
function testAffiliateBudgetCap() {
  assert.equal(MAX_AFFILIATE_SLOTS_PER_PAGE, 3);

  const plan = planAffiliateBudget(
    ['slot_a', null, 'slot_b', 'slot_c', 'slot_d', null, 'slot_e'],
    3
  );
  assert.deepEqual(
    plan.map((slot) => slot.ref),
    ['slot_a', null, 'slot_b', 'slot_c', null, null, null]
  );
  assert.deepEqual(
    plan.map((slot) => slot.capped),
    [false, false, false, false, true, false, true]
  );
  assert.equal(plan.filter((slot) => slot.ref !== null).length, 3, 'at most 3 bound slots');
  assert.equal(plan.filter((slot) => slot.capped).length, 2, 'extras degrade to capped');
  // Null refs are neutral listings and never consume budget
  assert.deepEqual(planAffiliateBudget([null, null, null, null, null], 3).map((s) => s.ref), [
    null,
    null,
    null,
    null,
    null,
  ]);
  assert.equal(
    planAffiliateBudget([null, null, null, null, null], 3).filter((s) => s.capped).length,
    0
  );
  // Default max is 3
  assert.equal(planAffiliateBudget(['a', 'b', 'c', 'd']).filter((s) => s.ref !== null).length, 3);
  // Plaintext affiliate URLs are rejected inside the planner
  assert.throws(() => planAffiliateBudget(['https://partner.example.com/go']), /Compliance violation/);
}

/* ------------------------------------------------------------------ */
/* 5. freshness window (30 days)                                       */
/* ------------------------------------------------------------------ */
function testFreshnessWindow() {
  assert.equal(FRESHNESS_WINDOW_DAYS, 30);
  const now = new Date('2026-12-29T00:00:00Z');

  const fresh = evaluateFreshness(isoDateDaysAgo(30, now), now);
  assert.equal(fresh.ageDays, 30);
  assert.equal(fresh.needsReview, false, 'exactly 30 days old is still fresh');
  assert.equal(fresh.status, 'fresh');

  const stale = evaluateFreshness(isoDateDaysAgo(31, now), now);
  assert.equal(stale.ageDays, 31);
  assert.equal(stale.needsReview, true, '31 days old flips to needs-review');
  assert.equal(stale.status, 'needs-review');
  assert.ok(stale.label.includes('待复核'));
  assert.equal(stale.shortLabel, '待复核（超 30 天）');

  const veryStale = evaluateFreshness(isoDateDaysAgo(45, now), now);
  assert.equal(veryStale.needsReview, true);
  assert.equal(veryStale.ageDays, 45);

  assert.throws(() => evaluateFreshness('2026/01/01', now), /Invalid checked_at/);
  assert.throws(() => evaluateFreshness('', now), /Invalid checked_at/);
}

/* ------------------------------------------------------------------ */
/* 6. forbidden copy guard                                             */
/* ------------------------------------------------------------------ */
function testForbiddenCopyGuard() {
  const forbiddenSamples = [
    'the best tool for teams',
    'ranked #1 for speed',
    'a No.1 pick this year',
    'our number one recommendation',
    'a top-rated API',
    '100% uptime on every call',
    'guaranteed savings on every plan',
    '绝对可靠的 API',
    '行业第一的模型',
    '最好用的定价页',
    '最强推理模型',
    '唯一正确的选择',
    '完美适配所有场景',
    '永久免费使用',
    '最佳价格表',
    '顶级厂商名单',
    'crack version download',
    'cracked software bundle',
    'free keygen included',
    'pirated license file',
    'warez mirror',
    '破解版下载',
    '注册机生成器',
    '盗版软件合集',
  ];
  for (const sample of forbiddenSamples) {
    assert.ok(
      findForbiddenTerms(sample).length > 0,
      `Expected forbidden copy to be flagged: ${JSON.stringify(sample)}`
    );
  }

  const cleanSamples = [
    'Sortable per-million-token rate table',
    'Source-stamped pricing with checked_at dates',
    'Verified entries sort ahead of pending ones',
    'Sponsored Disclosure / 推广 at the top of every page',
    'alphabetical canonical URL',
  ];
  for (const sample of cleanSamples) {
    assert.deepEqual(
      findForbiddenTerms(sample),
      [],
      `Expected clean copy to pass: ${JSON.stringify(sample)}`
    );
  }

  assert.throws(() => assertCleanCopy('best API price table', 'unit-test'), /Forbidden copy/);
  assert.doesNotThrow(() => assertCleanCopy('rate slots with source links', 'unit-test'));
}

/* ------------------------------------------------------------------ */
/* 7. compare slug canonicalisation                                    */
/* ------------------------------------------------------------------ */
function testCompareCanonicalSlugs() {
  assert.equal(canonicalCompareSlug('ChatGPT', 'Claude'), 'chatgpt-vs-claude');
  assert.equal(canonicalCompareSlug('Claude', 'ChatGPT'), 'chatgpt-vs-claude');
  assert.equal(canonicalCompareSlug('Claude', 'Gemini'), 'claude-vs-gemini');
  assert.equal(canonicalCompareSlug('Google Gemini', 'Claude'), 'claude-vs-google-gemini');
  assert.equal(canonicalCompareSlug('Claude', 'ChatGPT'), 'chatgpt-vs-claude');

  const reversed = parseCompareSlug('claude-vs-chatgpt');
  assert.equal(reversed.canonical, false);
  assert.equal(reversed.isReversed, true);
  assert.equal(reversed.canonicalSlug, 'chatgpt-vs-claude');

  const canonical = parseCompareSlug('chatgpt-vs-claude');
  assert.equal(canonical.canonical, true);
  assert.equal(canonical.isReversed, false);

  assert.equal(isCanonicalCompareSlug('chatgpt-vs-claude'), true);
  assert.equal(isCanonicalCompareSlug('claude-vs-chatgpt'), false);
  assert.equal(isCanonicalCompareSlug('not-a-compare-slug'), false);

  assert.equal(reverseCompareSlug('chatgpt-vs-claude'), 'claude-vs-chatgpt');
  assert.equal(reverseCompareSlug('claude-vs-chatgpt'), 'chatgpt-vs-claude');
  assert.throws(() => parseCompareSlug('chatgpt'), /Invalid compare slug/);
  assert.throws(() => canonicalCompareSlug('Claude', 'claude'), /must differ/);
}

/* ------------------------------------------------------------------ */
/* 8. weekly price diff + ntfy push                                    */
/* ------------------------------------------------------------------ */
async function testWeeklyPriceDiffAndNtfy() {
  const prev = normalizeSnapshot({
    schema_version: 'price-snapshot-v1',
    generated_at: '2026-12-21',
    rows: [
      { provider: 'openai', model: 'model-a', input_per_million: 1, output_per_million: 2 },
      { provider: 'deepseek', model: 'model-a', input_per_million: 0.2, output_per_million: 0.6 },
    ],
  });
  const next = normalizeSnapshot({
    schema_version: 'price-snapshot-v1',
    generated_at: '2026-12-28',
    rows: [
      { provider: 'openai', model: 'model-a', input_per_million: 1, output_per_million: 2.4 },
      { provider: 'mistral', model: 'model-a', input_per_million: 0.3, output_per_million: 0.9 },
    ],
  });

  const diff = diffSnapshots(prev.rows, next.rows);
  assert.equal(diff.changed.length, 1);
  assert.equal(diff.changed[0].provider, 'openai');
  assert.equal(diff.changed[0].field, 'output_per_million');
  assert.equal(diff.changed[0].from, 2);
  assert.equal(diff.changed[0].to, 2.4);
  assert.equal(diff.changed[0].deltaPercent, 20);
  assert.equal(diff.added.length, 1);
  assert.equal(diff.added[0].provider, 'mistral');
  assert.equal(diff.removed.length, 1);
  assert.equal(diff.removed[0].provider, 'deepseek');
  assert.equal(diff.totalChanges, 3);
  assert.equal(diff.hasChanges, true);

  const identical = diffSnapshots(prev.rows, prev.rows);
  assert.equal(identical.hasChanges, false);
  assert.equal(identical.totalChanges, 0);

  const message = formatNtfyMessage(diff);
  assert.ok(message.title.includes('3'), 'title reports change count');
  assert.ok(message.body.includes('openai'), 'body lists changed provider');
  assert.ok(message.body.includes('+20%'), 'body shows delta percent');

  // ntfy push reads NTFY_TOPIC / NTFY_URL from env only
  let captured = null;
  const fakeFetch = async (url, init) => {
    captured = { url, init };
    return { ok: true, status: 200 };
  };
  const env = { NTFY_TOPIC: 'triss-price-diff-test-topic', NTFY_URL: 'https://ntfy.example' };
  const pushed = await pushNtfy(message, { env, fetchImpl: fakeFetch });
  assert.equal(pushed.status, 200);
  assert.equal(captured.url, 'https://ntfy.example/triss-price-diff-test-topic');
  assert.equal(captured.init.method, 'POST');
  assert.equal(captured.init.body, message.body);

  let capturedDefaultUrl = null;
  await pushNtfy(message, {
    env: { NTFY_TOPIC: 'topic-only' },
    fetchImpl: async (url) => {
      capturedDefaultUrl = url;
      return { ok: true, status: 200 };
    },
  });
  assert.equal(capturedDefaultUrl, `${DEFAULT_NTFY_BASE_URL}/topic-only`);

  await assert.rejects(() => pushNtfy(message, { env: {}, fetchImpl: fakeFetch }), /NTFY_TOPIC/);
  await assert.rejects(
    () => pushNtfy(message, { env: { NTFY_TOPIC: 'bad/topic' }, fetchImpl: fakeFetch }),
    /single topic name/
  );

  // Safe log formatter never leaks topic, body, or secret values
  const logLine = formatSafeNtfyLog('push', 3, 200);
  assert.equal(logLine, 'ntfy PUSH topic=redacted changes=3 status=200');
  assert.equal(logLine.includes('triss-price-diff-test-topic'), false);
  assert.equal(logLine.includes('openai'), false);

  // Normalisation guards
  assert.throws(() => normalizeSnapshot({}), /rows array/);
  assert.throws(
    () => normalizeSnapshot({ rows: [{ provider: 'openai', model: 'a', input_per_million: -1, output_per_million: 1 }] }),
    /non-negative number/
  );
}

/* ------------------------------------------------------------------ */
/* 9. batch plan shape                                                 */
/* ------------------------------------------------------------------ */
function testBatchPlanShape() {
  const plan = loadBatchPlan();
  assert.deepEqual(validateBatchPlanShape(plan), []);
  assert.equal(plan.templates.C.priority, 1, 'Template C ships first');
  assert.equal(plan.templates.B.priority, 2, 'Template B ships second');
  assert.equal(plan.templates.A.priority, 3, 'Template A ships third');

  const { C, B, A } = plan.templates;
  assert.ok(C.providers.length >= C.capacity.min && C.providers.length <= C.capacity.max);
  assert.ok(B.alternatives.length >= B.capacity.min && B.alternatives.length <= B.capacity.max);
  assert.ok(A.compare.length >= A.capacity.min && A.compare.length <= A.capacity.max);

  const publishedProviders = C.providers.filter((p) => p.status === 'published');
  assert.ok(
    publishedProviders.length >= 8 && publishedProviders.length <= 10,
    'Template C publishes 8-10 provider pages'
  );
  assert.ok(B.alternatives.filter((p) => p.status === 'published').length >= 1);
  assert.ok(A.compare.filter((p) => p.status === 'published').length >= 1);

  for (const entry of A.compare) {
    assert.equal(
      isCanonicalCompareSlug(entry.slug),
      true,
      `compare slug must be alphabetical canonical: ${entry.slug}`
    );
  }

  const bad = JSON.parse(JSON.stringify(plan));
  bad.templates.A.compare[0].slug = reverseCompareSlug(bad.templates.A.compare[0].slug);
  delete bad.templates.A.compare[0].toolA;
  delete bad.templates.A.compare[0].toolB;
  const badErrors = validateBatchPlanShape(bad);
  assert.ok(
    badErrors.some((e) => /alphabetical canonical/.test(e)),
    'reverse compare slug must fail batch plan validation'
  );

  const badPriority = JSON.parse(JSON.stringify(plan));
  badPriority.templates.C.priority = 3;
  assert.ok(validateBatchPlanShape(badPriority).some((e) => /priority/.test(e)));
}

/* ------------------------------------------------------------------ */
/* HTML helpers for dist assertions                                    */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* v2 unit tests (red-team hardening, 2026-12-29)                      */
/* ------------------------------------------------------------------ */
function testV2ForbiddenCopy() {
  const samples = [
    'ranked #1 on Google for this keyword',
    'ranked first in search results',
    'guaranteed traffic for every page',
    'get rich with this API',
    'make money fast with AI tools',
    '排名第一的定价页',
    '这个关键词流量大',
    '月入过万的方法',
    '月内必见钱',
    '稳赚的联盟计划',
    '躺赚的副业',
    '包赚不亏',
    '快速致富的捷径',
  ];
  for (const sample of samples) {
    assert.ok(
      findForbiddenTerms(sample).length > 0,
      `Expected v2 forbidden copy to be flagged: ${JSON.stringify(sample)}`
    );
  }
  assert.deepEqual(findForbiddenTerms('待 Google 排名与搜索量复核'), []);
  assert.deepEqual(findForbiddenTerms('I get commissions for purchases made through links in this post.'), []);
}

function testScenarioVerdictGuard() {
  const good = {
    chooseAWhen: [
      'You need the lower per-token price on long outputs.',
      'You already pay for an enterprise plan with invoicing.',
    ],
    chooseBWhen: [
      'You need a China-accessible payment channel today.',
      'You want a free tier to prototype before paying.',
    ],
    summary: 'Pick A for cost, pick B for access.',
  };
  assert.doesNotThrow(() => assertScenarioVerdict(good, 'unit-good'));
  assert.throws(
    () => assertScenarioVerdict({ ...good, summary: 'it depends on what you need' }, 'unit-hedged'),
    /banned fence-sitting/
  );
  assert.throws(
    () => assertScenarioVerdict({ ...good, chooseAWhen: ['Only one situation here.'] }, 'unit-one-sided'),
    /at least 2 concrete/
  );
}

function testKeywordSeeds() {
  const file = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/keyword-seeds.json'), 'utf-8'));
  assert.deepEqual(validateKeywordSeeds(file), []);
  assert.equal(file.seeds.length, 10);
  const templates = {};
  const phases = {};
  for (const seed of file.seeds) {
    templates[seed.template] = (templates[seed.template] ?? 0) + 1;
    phases[seed.phase] = (phases[seed.phase] ?? 0) + 1;
    assert.equal(seed.indexable, false, `keyword seed ${seed.id} must stay noindex until Google evidence is checked`);
    assert.equal(seed.searchDemand, 'pending-google');
    assert.ok(seed.summary.length >= 120 && seed.summary.length <= 220, `seed ${seed.id} summary length`);
    assert.deepEqual(findForbiddenTerms(`${seed.title} ${seed.summary}`), [], `seed ${seed.id} forbidden copy`);
  }
  assert.equal(templates.C, 7);
  assert.equal(templates.A, 2);
  assert.equal(templates['free-tier'], 1);
  assert.equal(phases[1], 5);
  assert.equal(phases[2], 3);
  assert.equal(phases[3], 2);
  const broken = JSON.parse(JSON.stringify(file));
  broken.seeds[0].indexable = true;
  assert.ok(
    validateKeywordSeeds(broken).some((e) => /non-indexable/.test(e)),
    'validateKeywordSeeds must reject indexable=true'
  );
  const broken2 = JSON.parse(JSON.stringify(file));
  broken2.seeds.pop();
  assert.ok(validateKeywordSeeds(broken2).length > 0, 'validateKeywordSeeds must reject a missing seed');
}

function testSitemapV2() {
  const prev = { contentHash: 'abc', lastmod: '2026-12-20' };
  assert.deepEqual(resolveLastmod(prev, 'abc', '2026-12-29'), { lastmod: '2026-12-20', changed: false });
  assert.deepEqual(resolveLastmod(prev, 'def', '2026-12-29'), { lastmod: '2026-12-29', changed: true });
  assert.deepEqual(resolveLastmod(undefined, 'abc', '2026-12-29'), { lastmod: '2026-12-29', changed: true });
  // lastmod comes from the page data date, never from the build clock
  assert.equal(resolveLastmod(undefined, 'xyz', '2025-01-01').lastmod, '2025-01-01');
  assert.throws(() => resolveLastmod(undefined, 'xyz', '29/12/2026'), /YYYY-MM-DD/);
  const xml = buildSitemapXml([{ loc: 'https://example.invalid/about/', lastmod: '2026-12-29' }]);
  assert.ok(xml.includes('<loc>https://example.invalid/about/</loc>'));
  assert.ok(xml.includes('<lastmod>2026-12-29</lastmod>'));
  assert.equal(xml.includes('changefreq'), false);
  assert.equal(xml.includes('priority'), false);
  assert.throws(() => buildSitemapXml([{ loc: 'https://example.invalid/x/' }]), /lastmod/);
  const index = buildSitemapIndexXml(['https://example.invalid/sitemap-0.xml']);
  assert.ok(index.includes('<sitemapindex'));
  assert.ok(index.includes('<loc>https://example.invalid/sitemap-0.xml</loc>'));
}

async function testIndexNow() {
  assert.equal(MAX_INDEXNOW_URLS_PER_POST, 10000);
  const many = Array.from({ length: 10001 }, (_, i) => `https://example.invalid/p/${i}/`);
  const chunks = chunkUrls(many);
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].length, 10000);
  assert.equal(chunks[1].length, 1);
  assert.deepEqual(chunkUrls([], 10), []);
  const urls = extractUrlsFromSitemap(
    '<urlset><url><loc>https://example.invalid/a/</loc></url><url><loc>https://example.invalid/b/</loc></url></urlset>'
  );
  assert.deepEqual(urls, ['https://example.invalid/a/', 'https://example.invalid/b/']);
  const payload = buildIndexNowPayload({
    host: 'example.invalid',
    key: 'unit-key-123',
    keyLocation: 'https://example.invalid/unit-key-123.txt',
    urlList: ['https://example.invalid/a/'],
  });
  assert.deepEqual(Object.keys(payload).sort(), ['host', 'key', 'keyLocation', 'urlList']);
  assert.throws(
    () =>
      buildIndexNowPayload({
        host: 'example.invalid',
        key: 'unit-key-123',
        keyLocation: 'https://example.invalid/unit-key-123.txt',
        urlList: many,
      }),
    /10000/
  );
  const log = formatSafeIndexNowLog('push', { urls: 120, chunks: 1, status: 200 });
  assert.equal(log.includes('key=redacted'), true);
  assert.equal(log.includes('unit-key-123'), false);
  assert.equal(log.includes('status=200'), true);

  let called = false;
  const dry = await pushIndexNow(['https://example.invalid/a/'], {
    env: {},
    dryRun: true,
    fetchImpl: () => {
      called = true;
    },
  });
  assert.equal(dry.skipped, true);
  assert.equal(called, false);

  await assert.rejects(
    () => pushIndexNow(['https://example.invalid/a/'], { env: {} }),
    /INDEXNOW_KEY/
  );

  let seenBody = null;
  const res = await pushIndexNow(['https://example.invalid/a/'], {
    env: { INDEXNOW_KEY: 'unit-key-123', SITE_URL: 'https://example.invalid' },
    fetchImpl: async (_url, init) => {
      seenBody = JSON.parse(init.body);
      return { status: 200 };
    },
  });
  assert.equal(res.statuses[0], 200);
  assert.equal(seenBody.key, 'unit-key-123');
  assert.equal(seenBody.urlList.length, 1);
  assert.equal(seenBody.host, 'example.invalid');
}

function testTemplateSimilarity() {
  const a = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu';
  const b = 'one two three four five six seven eight nine ten eleven twelve';
  assert.equal(sharedRatio(a, [a]), 1);
  assert.equal(sharedRatio(a, [b]), 0);
  assert.equal(shingles('A B C', 8).size, 1);
  const html =
    '<article data-article-body="true"><p>Hello <b>world</b></p></article><main>outer</main>';
  assert.equal(extractArticleText(html), 'Hello world');
}

function decodeEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&rarr;/g, '→')
    .replace(/&apos;/g, "'")
    .replace(/&hellip;/g, '…')
    .replace(/&middot;/g, '·')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–');
}

function stripTags(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function countMatches(text, re) {
  const matches = text.match(re);
  return matches ? matches.length : 0;
}

function extractJsonLdBlocks(html) {
  const matches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  return matches.map((m) => JSON.parse(m[1]));
}

function getAttr(tag, name) {
  const m = tag.match(new RegExp(`${name}="([^"]*)"`));
  return m ? decodeEntities(m[1]) : null;
}

function extractBlocks(html, openRe, closeTag) {
  const blocks = [];
  const re = new RegExp(openRe, 'g');
  let match;
  while ((match = re.exec(html)) !== null) {
    const start = match.index;
    const end = html.indexOf(closeTag, start);
    blocks.push({ start, html: end === -1 ? html.slice(start) : html.slice(start, end + closeTag.length) });
    if (end === -1) break;
  }
  return blocks;
}

function walkHtmlFiles(dir, result = []) {
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtmlFiles(full, result);
    else if (entry.name.endsWith('.html')) result.push(full);
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* 10-12. built dist assertions                                        */
/* ------------------------------------------------------------------ */
function testBuiltStaticDist() {
  const distDir = path.resolve(ROOT, 'dist');
  const requiredPaths = [
    'index.html',
    'robots.txt',
    'sitemap-index.xml',
    'rankings/index.html',
    'rankings/skeleton-ranking-sample/index.html',
    'pricing/index.html',
    'pricing/skeleton-pricing-sample/index.html',
    'pricing/llm-api/index.html',
    'alternatives/index.html',
    'alternatives/openai/index.html',
    'alternatives/jasper/index.html',
    'compare/index.html',
    'compare/chatgpt-vs-claude/index.html',
    'compare/claude-vs-gemini/index.html',
    'compare/claude-vs-chatgpt/index.html',
    'compare/gemini-vs-claude/index.html',
    'compare/alibaba-cloud-vs-tencent-cloud/index.html',
    'compare/runpod-vs-vultr/index.html',
    'compare/tencent-cloud-vs-alibaba-cloud/index.html',
    'compare/vultr-vs-runpod/index.html',
    'about/index.html',
    'methodology/index.html',
    'disclosure/index.html',
    'author/triss/index.html',
    /* 2026-12-30 new-route build: 模型库 /models/ + /models/[slug]/ + 福利专区 /perks/ */
    'models/index.html',
    'models/groq-llama-3-3-70b/index.html',
    'models/llama-3-1-8b-instant/index.html',
    'models/cerebras-llama-3-3-70b/index.html',
    'models/together-ai-llama-3-3-70b/index.html',
    'models/groq-gpt-oss-120b/index.html',
    'models/tencent-hunyuan-hy4/index.html',
    'models/vultr-h100/index.html',
    'perks/index.html',
    /* legacy routes kept as GitHub Pages static compatibility redirect pages */
    'pricing/models/groq-llama-3-3-70b/index.html',
    'pricing/models/llama-3-1-8b-instant/index.html',
    'pricing/models/cerebras-llama-3-3-70b/index.html',
    'pricing/models/together-ai-llama-3-3-70b/index.html',
    'pricing/models/groq-gpt-oss-120b/index.html',
    'pricing/models/tencent-hunyuan-hy4/index.html',
    'pricing/models/vultr-h100/index.html',
    'free-tier/amd-token-lab/index.html',
    'ranking/index.html',
    'benchmarks/index.html',
    'price-watch/index.html',
    'go/aliyun/index.html',
    'go/qiniu/index.html',
    'rss.xml',
    'llms.txt',
    '_redirects',
    'redirects.json',
    'compat-redirects.json',
  ];

  for (const rel of requiredPaths) {
    const abs = path.join(distDir, rel);
    assert.equal(fs.existsSync(abs), true, `Missing static output file: dist/${rel}`);
  }

  /* ----- legacy assertions kept for backward compatibility ----- */
  const rankingHtml = fs.readFileSync(
    path.join(distDir, 'rankings/skeleton-ranking-sample/index.html'),
    'utf-8'
  );
  const rankingSchemas = extractJsonLdBlocks(rankingHtml);
  const rankingTypes = rankingSchemas.map((s) => s['@type']);
  assert.equal(rankingTypes.includes('CollectionPage'), true);
  assert.equal(rankingTypes.includes('BreadcrumbList'), true);
  assert.equal(rankingTypes.includes('ItemList'), true);
  assert.equal(rankingTypes.includes('FAQPage'), true);
  assert.equal(rankingHtml.includes('data-affiliate-slot="true"'), true);
  assert.equal(rankingHtml.includes('data-affiliate-ref="slot_primary_partner"'), true);
  assert.equal(rankingHtml.includes('data-affiliate-ref="null"'), true);
  assert.equal(rankingHtml.includes('data-internal-link-slot="ranking-to-pricing"'), true);
  assert.equal(rankingHtml.includes("Triss-Tools"), true);

  const pricingHtml = fs.readFileSync(
    path.join(distDir, 'pricing/skeleton-pricing-sample/index.html'),
    'utf-8'
  );
  const pricingSchemas = extractJsonLdBlocks(pricingHtml);
  const pricingTypes = pricingSchemas.map((s) => s['@type']);
  assert.equal(pricingTypes.includes('WebPage'), true);
  assert.equal(pricingTypes.includes('BreadcrumbList'), true);
  assert.equal(pricingTypes.includes('FAQPage'), true);
  const webPageSchema = pricingSchemas.find((s) => s['@type'] === 'WebPage');
  assert.equal(webPageSchema?.mainEntity?.['@type'], 'OfferCatalog');
  assert.equal(pricingHtml.includes('data-affiliate-slot="true"'), true);
  assert.equal(pricingHtml.includes('data-affiliate-state="placeholder"'), true);
  assert.equal(pricingHtml.includes('data-affiliate-state="none"'), true);
  assert.equal(pricingHtml.includes('data-internal-link-slot="pricing-to-ranking"'), true);

  /* ----- universal #246 checks across every built HTML page ----- */
  const htmlFiles = walkHtmlFiles(distDir);
  assert.ok(htmlFiles.length >= 20, `Expected at least 20 built HTML pages, got ${htmlFiles.length}`);

  const contentKinds = new Set([
    'ranking',
    'pricing',
    'pricing-table',
    'provider-pricing',
    'model-pricing',
    'free-tier',
    'alternatives',
    'compare',
  ]);
  const pageKinds = new Map();
  const providerPages = [];
  const alternativesPages = [];
  const comparePages = [];
  const keywordPages = [];
  const trustPages = [];
  const redirectPages = [];
  const legacyRedirectPages = [];
  const hubs = [];

  for (const file of htmlFiles) {
    const rel = path.relative(distDir, file).split(path.sep).join('/');
    const html = fs.readFileSync(file, 'utf-8');

    /* redirect pages: reverse compare slugs + legacy new-route compatibility redirects */
    if (html.includes('data-redirect-page="true"')) {
      redirectPages.push({ rel, html });
      const to = html.match(/data-redirect-to="([^"]+)"/)?.[1];
      const from = html.match(/data-redirect-from="([^"]+)"/)?.[1];
      const kind = html.match(/data-redirect-kind="([^"]+)"/)?.[1] ?? 'compare';
      assert.ok(from && to, `${rel}: redirect page needs data-redirect-from and data-redirect-to`);
      assert.equal(from, `/${rel.replace(/\/index\.html$/, '')}/`, `${rel}: redirect from must equal its own path`);
      assert.equal(
        html.includes(`content="0; url=${to}"`),
        true,
        `${rel}: meta refresh must target ${to}`
      );
      assert.equal(
        /<link rel="canonical" href="[^"]*"/.test(html),
        true,
        `${rel}: redirect page needs canonical link`
      );
      assert.ok(
        html.match(/<link rel="canonical" href="([^"]*)"/)[1].endsWith(to),
        `${rel}: canonical link must point at ${to}`
      );
      assert.equal(
        html.includes('<meta name="robots" content="noindex, nofollow">'),
        true,
        `${rel}: redirect page must be noindex, nofollow`
      );
      assert.equal(
        html.includes('data-redirect-status="301"'),
        true,
        `${rel}: redirect page must declare data-redirect-status="301"`
      );
      assert.equal(html.includes('data-indexable="true"'), false, `${rel}: redirect page must not be indexable`);
      if (kind === 'legacy') {
        legacyRedirectPages.push({ rel, html, from, to });
        continue;
      }
      const fromSlug = from.replace(/^\/compare\//, '').replace(/\/$/, '');
      const toSlug = to.replace(/^\/compare\//, '').replace(/\/$/, '');
      assert.equal(isCanonicalCompareSlug(fromSlug), false, `${rel}: redirect source must be reversed`);
      assert.equal(isCanonicalCompareSlug(toSlug), true, `${rel}: redirect target must be canonical`);
      assert.equal(reverseCompareSlug(toSlug), fromSlug, `${rel}: redirect must map to reverse slug`);
      continue;
    }

    const mainTag = html.match(/<main\b[^>]*>/)?.[0];
    assert.ok(mainTag, `${rel}: missing <main> element`);
    const pageKind = getAttr(mainTag, 'data-page-kind');
    const updatedAt = getAttr(mainTag, 'data-updated-at');
    const skeletonPreview = getAttr(mainTag, 'data-skeleton-preview');
    assert.ok(pageKind, `${rel}: <main> needs data-page-kind`);
    pageKinds.set(rel, pageKind);

    /* H1: exactly one per page */
    assert.equal(
      countMatches(html, /<h1[\s>]/g),
      1,
      `${rel}: every page needs exactly one <h1>`
    );

    /* 2026-12-30 (boss #452 + #475): the corner disclosure note renders on the
       homepage only, is dismissible with the × button (localStorage), and links
       to /disclosure/. Every other page keeps the footer 推广披露 statement and
       the /disclosure/ link; pages with affiliate slots keep their in-page
       paid-link labels (checked below). */
    if (rel === 'index.html') {
      assert.equal(
        html.includes('data-sponsored-disclosure="true"'),
        true,
        `${rel}: homepage is missing the sponsored disclosure block`
      );
      const disclosureBlock = extractBlocks(html, '<aside[^>]*data-sponsored-disclosure="true"[^>]*>', '</aside>')[0];
      assert.ok(disclosureBlock, `${rel}: disclosure block could not be parsed`);
      const disclosureText = stripTags(disclosureBlock.html);
      assert.ok(
        disclosureText.includes('推广披露') && disclosureText.includes('推广'),
        `${rel}: disclosure must state 推广披露`
      );
      assert.ok(
        disclosureText.includes(FTC_DISCLOSURE_CN),
        `${rel}: disclosure must include the FTC Chinese sentence`
      );
      assert.equal(
        disclosureBlock.html.includes('data-disclosure-variant="corner"'),
        true,
        `${rel}: disclosure must use the corner variant (data-disclosure-variant="corner")`
      );
      assert.equal(
        disclosureBlock.html.includes('data-disclosure-scope="home"'),
        true,
        `${rel}: corner disclosure must declare data-disclosure-scope="home"`
      );
      assert.equal(
        /<a\b[^>]*href="\/disclosure\/"[^>]*>/.test(disclosureBlock.html),
        true,
        `${rel}: disclosure block must link to /disclosure/`
      );
      assert.equal(
        /<button\b[^>]*data-disclosure-close="true"[^>]*>\s*×\s*<\/button>/.test(disclosureBlock.html),
        true,
        `${rel}: corner disclosure needs a × close button (data-disclosure-close="true")`
      );
      const dismissScript =
        [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
          .map((m) => m[1])
          .find((js) => js.includes('data-sponsored-disclosure')) ?? '';
      assert.ok(
        dismissScript.length > 0,
        `${rel}: homepage needs an inline dismiss script for the corner disclosure`
      );
      for (const token of [
        'triss-disclosure-dismissed',
        'localStorage.getItem',
        'localStorage.setItem',
        'data-disclosure-close',
        'bar.hidden = true',
      ]) {
        assert.ok(
          dismissScript.includes(token),
          `${rel}: dismiss script must handle ${token}`
        );
      }
    } else {
      assert.equal(
        html.includes('data-sponsored-disclosure="true"'),
        false,
        `${rel}: corner disclosure note must render on the homepage only`
      );
    }
    const footerDisclosureBlock = html.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? '';
    const footerDisclosureText = stripTags(footerDisclosureBlock);
    assert.ok(
      footerDisclosureText.includes('推广披露'),
      `${rel}: footer must keep the 推广披露 statement`
    );
    assert.ok(
      /<footer[\s\S]*?<a\b[^>]*href="\/disclosure\/"[^>]*>[\s\S]*?<\/footer>/.test(html),
      `${rel}: footer must keep the /disclosure/ link`
    );

    /* v2 byline + AI disclosure on every page */
    const bylineTag = html.match(/<div[^>]*data-byline="true"[^>]*>/)?.[0];
    assert.ok(bylineTag, `${rel}: missing data-byline="true" author byline`);
    assert.equal(
      getAttr(bylineTag, 'data-author-slug'),
      'triss',
      `${rel}: byline must point at the /author/triss/ profile`
    );
    assert.ok(
      /^\d{4}-\d{2}-\d{2}$/.test(getAttr(bylineTag, 'data-last-verified') ?? ''),
      `${rel}: byline needs data-last-verified="YYYY-MM-DD"`
    );
    assert.equal(
      html.includes('data-ai-disclosure="true"'),
      true,
      `${rel}: missing data-ai-disclosure="true" block`
    );

    /* 2026-12-30 (boss #475): with the corner note now homepage-only, any page
       that actually shows an affiliate slot keeps the FTC Chinese sentence in
       its own body (the footer statement alone is not enough there). */
    if (/data-affiliate-state="(?:placeholder|bound)"/.test(html)) {
      assert.ok(
        stripTags(html).includes(FTC_DISCLOSURE_CN),
        `${rel}: pages with an affiliate slot must keep the FTC Chinese sentence in the page body`
      );
    }
    /* v2 paid link label next to any placeholder partner slot */
    if (html.includes('data-affiliate-state="placeholder"')) {
      assert.equal(
        html.includes('data-paid-link-label="true"'),
        true,
        `${rel}: placeholder partner slot must carry the paid link label`
      );
      assert.ok(
        stripTags(html).includes(PAID_LINK_LABEL),
        `${rel}: placeholder partner slot must show "${PAID_LINK_LABEL}"`
      );
    }

    /* zero popups / dialogs and zero external scripts */
    assert.equal(
      /(?:^|[^A-Za-z0-9_$])(alert|confirm|prompt)\s*\(/.test(html),
      false,
      `${rel}: popup script call detected (alert/confirm/prompt)`
    );
    assert.equal(/window\.open\s*\(/.test(html), false, `${rel}: window.open popup detected`);
    assert.equal(
      /<script[^>]+src=["']https?:/.test(html),
      false,
      `${rel}: external script dependency detected`
    );

    /* forbidden copy across visible text, title and meta description */
    const title = decodeEntities(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
    const metaDesc = decodeEntities(
      html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ''
    );
    const visibleText = stripTags(html);
    for (const [label, value] of [
      ['visible text', visibleText],
      ['title', title],
      ['meta description', metaDesc],
    ]) {
      const hits = findForbiddenTerms(value);
      assert.deepEqual(
        hits,
        [],
        `${rel}: forbidden copy in ${label}: ${hits.map((h) => `${h.category}:${h.ruleId}`).join(', ')}`
      );
    }

    /* affiliate compliance: <= 3 buttons, exact rel on slots and links */
    const affiliateSlots = countMatches(html, /data-affiliate-slot="true"/g);
    assert.ok(
      affiliateSlots <= MAX_AFFILIATE_SLOTS_PER_PAGE,
      `${rel}: ${affiliateSlots} affiliate slots exceeds the cap of ${MAX_AFFILIATE_SLOTS_PER_PAGE}`
    );
    for (const tag of html.match(/<[a-z]+[^>]*data-affiliate-rel="[^"]*"[^>]*>/g) ?? []) {
      assert.equal(
        getAttr(tag, 'data-affiliate-rel'),
        SPONSORED_DISCLOSURE_REL,
        `${rel}: affiliate slot rel mismatch`
      );
    }
    for (const tag of html.match(/<a\b[^>]*data-affiliate-link="true"[^>]*>/g) ?? []) {
      assert.equal(
        getAttr(tag, 'rel'),
        SPONSORED_DISCLOSURE_REL,
        `${rel}: affiliate link rel must be exactly "${SPONSORED_DISCLOSURE_REL}"`
      );
      assert.equal(
        getAttr(tag, 'target'),
        '_blank',
        `${rel}: affiliate link must open in a new tab`
      );
      assert.equal(
        /href="https:\/\//.test(tag),
        true,
        `${rel}: bound affiliate link must be an https URL from the external registry`
      );
    }

    /* JSON-LD schema must exist on every page */
    const schemas = extractJsonLdBlocks(html);
    assert.ok(schemas.length > 0, `${rel}: page must ship at least one JSON-LD block`);
    const schemaTypes = schemas.map((s) => s['@type']);

    /* updated date on every page */
    assert.ok(
      updatedAt && /^\d{4}-\d{2}-\d{2}$/.test(updatedAt),
      `${rel}: <main> needs data-updated-at="YYYY-MM-DD"`
    );

    if (pageKind === 'trust') {
      /* v2 trust pages (/about/, /methodology/, /disclosure/, /author/triss/) */
      trustPages.push({ rel, html });
      continue;
    }

    if (!contentKinds.has(pageKind)) {
      /* hub pages: lightweight checks only */
      hubs.push({ rel, html, pageKind });
      continue;
    }

    /* ----- universal content-page contract ----- */
    assert.ok(
      ['WebPage', 'CollectionPage'].some((t) => schemaTypes.includes(t)),
      `${rel}: JSON-LD must include WebPage or CollectionPage`
    );
    assert.equal(
      schemaTypes.includes('BreadcrumbList'),
      true,
      `${rel}: JSON-LD must include BreadcrumbList`
    );
    assert.equal(
      /<nav[^>]*class="[^"]*\bbreadcrumbs\b/.test(html),
      true,
      `${rel}: missing breadcrumb navigation`
    );

    /* ~160 char summary (120-220) */
    const summaryMatch = html.match(/<p[^>]*data-page-summary="true"[^>]*>([\s\S]*?)<\/p>/);
    assert.ok(summaryMatch, `${rel}: missing data-page-summary summary paragraph`);
    const summaryText = stripTags(summaryMatch[1]);
    assert.ok(
      summaryText.length >= 120 && summaryText.length <= 220,
      `${rel}: summary length ${summaryText.length} outside 120-220 chars (target ~160)`
    );

    /* core comparison / parameter table */
    const comparisonTables = countMatches(html, /data-comparison-table="true"/g);
    assert.ok(comparisonTables >= 1, `${rel}: missing data-comparison-table="true" table`);
    const tableBlock = extractBlocks(html, '<table[^>]*data-comparison-table="true"[^>]*>', '</table>')[0];
    assert.ok(tableBlock, `${rel}: comparison table could not be parsed`);
    const tbodyBlock = tableBlock.html.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? '';
    assert.ok(
      countMatches(tbodyBlock, /<tr[\s>]/g) >= 2,
      `${rel}: comparison table needs at least 2 body rows`
    );

    /* FAQ 3-5 items, matching FAQPage schema */
    const faqCount = countMatches(html, /data-faq-item="true"/g);
    assert.ok(faqCount >= 3 && faqCount <= 5, `${rel}: FAQ item count ${faqCount} outside 3-5`);
    const faqSchema = schemas.find((s) => s['@type'] === 'FAQPage');
    assert.ok(faqSchema, `${rel}: JSON-LD must include FAQPage`);
    assert.equal(
      Array.isArray(faqSchema.mainEntity) ? faqSchema.mainEntity.length : 0,
      faqCount,
      `${rel}: FAQPage schema entries must match rendered FAQ items (${faqCount})`
    );

    /* curated internal links 4-6 */
    const internalLinks = countMatches(html, /data-internal-link-item="true"/g);
    assert.ok(
      internalLinks >= 4 && internalLinks <= 6,
      `${rel}: internal link count ${internalLinks} outside 4-6`
    );

    /* freshness badge + stale handling */
    const badgeTag = html.match(/<[a-z]+[^>]*data-freshness-badge="true"[^>]*>/)?.[0];
    assert.ok(badgeTag, `${rel}: missing data-freshness-badge="true"`);
    const checkedAt = getAttr(badgeTag, 'data-checked-at');
    assert.ok(checkedAt, `${rel}: freshness badge needs data-checked-at`);
    const badgeStatus = getAttr(badgeTag, 'data-freshness');
    const freshness = evaluateFreshness(checkedAt);
    if (freshness.needsReview) {
      assert.equal(
        badgeStatus,
        'needs-review',
        `${rel}: stale checked_at (${checkedAt}) must render data-freshness="needs-review"`
      );
      assert.equal(
        visibleText.includes('待复核（超 30 天）'),
        true,
        `${rel}: stale page must display "待复核（超 30 天）"`
      );
      warn(
        `freshness: ${rel} page checked_at=${checkedAt} is ${freshness.ageDays} days old (> ${FRESHNESS_WINDOW_DAYS}) -> marked 待复核（超 30 天）`
      );
    } else {
      assert.equal(
        badgeStatus,
        'fresh',
        `${rel}: fresh page should render data-freshness="fresh" (checked_at=${checkedAt})`
      );
    }

    /* any stale per-row datum must carry the visible review label */
    const checkedDates = [...html.matchAll(/data-(?:cell-)?checked-at="(\d{4}-\d{2}-\d{2})"/g)].map(
      (m) => m[1]
    );
    const staleDates = [...new Set(checkedDates)].filter((d) => evaluateFreshness(d).needsReview);
    if (staleDates.length > 0) {
      assert.equal(
        visibleText.includes('待复核（超 30 天）'),
        true,
        `${rel}: stale row data (${staleDates.join(', ')}) must display "待复核（超 30 天）"`
      );
      warn(
        `freshness: ${rel} has ${staleDates.length} stale row date(s) (${staleDates.join(', ')}) -> 待复核（超 30 天） shown`
      );
    }

    /* ----- template-specific assertions ----- */
    if (pageKind === 'pricing-table') {
      assert.equal(html.includes('data-sortable-table="true"'), true, `${rel}: table must be sortable`);
      assert.ok(
        countMatches(html, /data-sort-trigger="/g) >= 4,
        `${rel}: sortable table needs at least 4 sort triggers`
      );
      assert.equal(
        html.includes('data-cost-calculator="true"'),
        true,
        `${rel}: missing cost calculator`
      );
      assert.equal(
        countMatches(html, /data-calc-input="/g) >= 3,
        true,
        `${rel}: calculator needs input fields`
      );
      assert.equal(
        countMatches(html, /data-calc-output="/g) >= 2,
        true,
        `${rel}: calculator needs output fields`
      );
      const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
      const inlineJs = inlineScripts.join('\n');
      assert.ok(inlineJs.length > 0, `${rel}: master table needs inline native JS`);
      for (const token of ['data-sort-trigger', 'data-calc-input', 'data-calc-output', 'data-input-rate', 'data-output-rate']) {
        assert.ok(inlineJs.includes(token), `${rel}: inline JS must handle ${token}`);
      }
      const rows = extractBlocks(html, '<tr[^>]*data-pricing-row="true"[^>]*>', '</tr>');
      const providerSlugs = new Set(rows.map((row) => getAttr(row.html.match(/<tr[^>]*>/)[0], 'data-provider-slug')));
      assert.ok(
        providerSlugs.size >= 8 && providerSlugs.size <= 10,
        `${rel}: master table must cover 8-10 distinct providers, got ${providerSlugs.size}`
      );
      for (const row of rows) {
        assert.ok(row.html.includes('data-input-rate='), `${rel}: row missing data-input-rate`);
        assert.ok(row.html.includes('data-output-rate='), `${rel}: row missing data-output-rate`);
        assert.ok(/<time datetime="\d{4}-\d{2}-\d{2}"/.test(row.html), `${rel}: row missing checked date`);
      }
    }

    if (pageKind === 'provider-pricing') {
      providerPages.push({ rel, html, skeletonPreview });
      const slugAttr = html.match(/data-provider-slug="([^"]+)"/)?.[1];
      assert.ok(slugAttr, `${rel}: provider page needs data-provider-slug`);
      const dirSlug = rel.split('/')[1];
      assert.equal(slugAttr, dirSlug, `${rel}: data-provider-slug must match route slug ${dirSlug}`);
      assert.equal(
        html.includes('<meta name="robots" content="noindex, nofollow">'),
        true,
        `${rel}: skeleton provider page must be noindex, nofollow`
      );
      assert.equal(skeletonPreview, 'true', `${rel}: skeleton provider page must set data-skeleton-preview="true"`);
      const modelRows = extractBlocks(html, '<tr[^>]*data-model-row="true"[^>]*>', '</tr>');
      assert.ok(modelRows.length >= 1, `${rel}: provider page needs at least one model row`);
      for (const row of modelRows) {
        assert.ok(
          /data-checked-at="\d{4}-\d{2}-\d{2}"/.test(row.html),
          `${rel}: model row must carry data-checked-at provenance`
        );
      }
      assert.equal(
        html.includes('data-provenance="true"'),
        true,
        `${rel}: provider page needs a provenance line with source_url + checked_at`
      );
      /* v2 Template C additions */
      assert.equal(html.includes('data-price-change-log="true"'), true, `${rel}: missing price change log`);
      assert.equal(html.includes('data-hidden-costs="true"'), true, `${rel}: missing hidden cost fields`);
      assert.equal(countMatches(html, /data-hidden-cost="/g), 5, `${rel}: hidden cost block needs 5 fields`);
      assert.equal(html.includes('data-monthly-cost-example="true"'), true, `${rel}: missing monthly cost example`);
      assert.equal(html.includes('data-bill-screenshot-slot="true"'), true, `${rel}: missing redacted bill screenshot slot`);
      const verifiedTags = html.match(/data-verified-on="[^"]*"/g) ?? [];
      assert.ok(
        verifiedTags.length >= 1 && verifiedTags.every((tag) => tag.includes('核验日期')),
        `${rel}: every price row needs a 核验日期：YYYY-MM-DD stamp`
      );
      const changeStatus = html.match(/data-price-change-status="([^"]+)"/)?.[1];
      assert.ok(
        changeStatus === 'pending' || changeStatus === 'bound',
        `${rel}: data-price-change-status must be pending or bound`
      );
    }

    if (pageKind === 'alternatives') {
      alternativesPages.push({ rel, html });
      const items = extractBlocks(html, '<section[^>]*data-alternative-item="true"[^>]*>', '</section>');
      assert.ok(
        items.length >= 5 && items.length <= 10,
        `${rel}: alternatives page must list 5-10 items, got ${items.length}`
      );
      let seenPending = false;
      for (const item of items) {
        const tag = item.html.match(/<section[^>]*>/)[0];
        const status = getAttr(tag, 'data-test-status');
        const name = getAttr(tag, 'data-alternative-name');
        assert.ok(name, `${rel}: alternative item needs data-alternative-name`);
        assert.ok(
          status === 'verified' || status === 'pending',
          `${rel}: alternative ${name} has invalid data-test-status=${status}`
        );
        const missingBlock = item.html.match(/data-missing-field="true"[^>]*>([\s\S]*?)<\/div>/);
        assert.ok(missingBlock, `${rel}: alternative ${name} is missing the mandatory missing field`);
        const missingText = stripTags(missingBlock[1]);
        assert.ok(
          missingText.length >= 20,
          `${rel}: alternative ${name} missing field text too short (${missingText.length} chars)`
        );
        if (status === 'verified') {
          assert.equal(seenPending, false, `${rel}: verified item ${name} sorted after a pending item`);
          assert.ok(
            item.html.includes('已实测'),
            `${rel}: verified item ${name} must be labelled "已实测"`
          );
        } else {
          seenPending = true;
          assert.ok(
            item.html.includes('待实测'),
            `${rel}: pending item ${name} must be labelled "待实测"`
          );
        }
      }
      assert.equal(
        html.includes('data-affiliate-state="capped"'),
        true,
        `${rel}: alternatives page must demonstrate capped partner slots beyond 3`
      );
      assert.equal(
        html.includes('data-comparison-table="true"'),
        true,
        `${rel}: alternatives page needs a comparison matrix`
      );
      /* v2 Template B additions */
      const reasons = extractBlocks(html, '<div[^>]*data-replacement-reason="true"[^>]*>', '</div>');
      assert.ok(reasons.length >= 2, `${rel}: needs at least 2 replacement reasons, got ${reasons.length}`);
      for (const reason of reasons) {
        assert.ok(
          /href="https:\/\//.test(reason.html),
          `${rel}: every replacement reason needs an https source link`
        );
      }
      const signupBlock = extractBlocks(html, '<section[^>]*data-signup-billing="true"[^>]*>', '</section>')[0];
      assert.ok(signupBlock, `${rel}: missing data-signup-billing section`);
      for (const field of ['cardRequired', 'freeQuota', 'cnPayment', 'invoice']) {
        assert.ok(
          signupBlock.html.includes(`data-signup-field="${field}"`),
          `${rel}: signup billing block needs ${field}`
        );
      }
      assert.ok(
        /data-screenshot-slot="true"/.test(signupBlock.html) && /data-screenshot-status="pending"/.test(signupBlock.html),
        `${rel}: signup billing block needs a pending screenshot slot`
      );
      let measuredVerified = 0;
      for (const item of items) {
        const tag = item.html.match(/<section[^>]*>/)[0];
        const status = getAttr(tag, 'data-test-status');
        const name = getAttr(tag, 'data-alternative-name');
        const measured = getAttr(tag, 'data-measured');
        const fitBlock = item.html.match(/<div[^>]*data-fit-for-purpose="true"[^>]*>([\s\S]*?)<\/div>/);
        assert.ok(fitBlock, `${rel}: alternative ${name} needs a fit-for-purpose block`);
        assert.ok(
          /href="https:\/\//.test(fitBlock[1]),
          `${rel}: alternative ${name} fit-for-purpose needs an https source link`
        );
        const channels = item.html.match(/<a[^>]*data-channel-kind="(?:official|marketplace)"[^>]*>/g) ?? [];
        assert.ok(
          channels.length >= MIN_PURCHASE_CHANNELS_PER_ITEM,
          `${rel}: alternative ${name} needs at least ${MIN_PURCHASE_CHANNELS_PER_ITEM} purchase channels`
        );
        assert.ok(
          channels.some((tagHtml) => getAttr(tagHtml, 'data-channel-kind') === 'official'),
          `${rel}: alternative ${name} needs at least one official purchase channel`
        );
        for (const tagHtml of channels) {
          assert.equal(
            tagHtml.includes('data-affiliate-link="true"'),
            false,
            `${rel}: purchase channels must not be affiliate links`
          );
        }
        if (status === 'verified') {
          measuredVerified += 1;
          assert.equal(measured, 'true', `${rel}: verified item ${name} must carry data-measured="true"`);
          assert.ok(item.html.includes('样例数据'), `${rel}: sample measurement must be labelled "样例数据"`);
        } else {
          assert.equal(measured, 'false', `${rel}: pending item ${name} must carry data-measured="false"`);
          assert.ok(item.html.includes('尚未实测'), `${rel}: pending item ${name} must say "尚未实测"`);
        }
      }
      assert.ok(
        measuredVerified >= MIN_VERIFIED_ALTERNATIVES,
        `${rel}: needs at least ${MIN_VERIFIED_ALTERNATIVES} measured candidates, got ${measuredVerified}`
      );
    }

    if (pageKind === 'compare') {
      comparePages.push({ rel, html });
      const sections = [...html.matchAll(/data-compare-section="([^"]+)"/g)].map((m) => m[1]);
      const expectedSections = [
        'verdict',
        'price-table',
        'feature-matrix',
        'china-availability',
        'who-its-for',
        'faq',
      ];
      for (const section of expectedSections) {
        assert.equal(
          sections.filter((s) => s === section).length,
          1,
          `${rel}: compare page must render exactly one "${section}" section`
        );
      }
      assert.equal(sections.length, expectedSections.length, `${rel}: unexpected extra compare sections`);
      assert.ok(comparisonTables >= 2, `${rel}: compare page needs price table + feature matrix`);
      const canonicalSlug = html.match(/data-compare-slug="([^"]+)"/)?.[1];
      const tools = html.match(/data-compare-tools="([^"]+)"/)?.[1];
      assert.ok(canonicalSlug && tools, `${rel}: compare page needs data-compare-slug and data-compare-tools`);
      const [toolA, toolB] = tools.split('|');
      assert.equal(
        canonicalCompareSlug(toolA, toolB),
        canonicalSlug,
        `${rel}: compare slug must be alphabetical canonical for ${toolA} vs ${toolB}`
      );
      const routeSlug = rel.split('/')[1];
      assert.equal(routeSlug, canonicalSlug, `${rel}: route slug must equal canonical slug`);
      assert.equal(html.includes('data-compare-canonical="true"'), true, `${rel}: missing canonical marker`);

      /* v2 Template A additions */
      const gate = html.match(/data-test-gate="([^"]+)"/)?.[1];
      assert.ok(
        gate === 'both-tested' || gate === 'pending',
        `${rel}: data-test-gate must be both-tested or pending, got ${gate}`
      );
      if (gate === 'pending') {
        assert.equal(
          html.includes('<meta name="robots" content="noindex, nofollow">'),
          true,
          `${rel}: a compare page without measured data on both sides must stay noindex`
        );
        assert.ok(html.includes('data-test-gate-note'), `${rel}: pending gate needs an explanatory note`);
      }
      const verdictStart = html.indexOf('data-scenario-verdict');
      const benchmarkStart = html.indexOf('data-benchmark-section');
      assert.ok(verdictStart > -1, `${rel}: missing data-scenario-verdict block`);
      assert.ok(benchmarkStart > verdictStart, `${rel}: benchmark section must follow the scenario verdict`);
      const verdictHtml = html.slice(verdictStart, benchmarkStart);
      const chooseA = verdictHtml.match(/<ul[^>]*data-choose-a-when[^>]*>([\s\S]*?)<\/ul>/);
      const chooseB = verdictHtml.match(/<ul[^>]*data-choose-b-when[^>]*>([\s\S]*?)<\/ul>/);
      assert.ok(chooseA, `${rel}: missing data-choose-a-when list`);
      assert.ok(chooseB, `${rel}: missing data-choose-b-when list`);
      const countLi = (chunk) => (chunk.match(/<li\b/g) ?? []).length;
      assert.ok(countLi(chooseA[1]) >= 2, `${rel}: choose-a-when needs at least 2 concrete situations`);
      assert.ok(countLi(chooseB[1]) >= 2, `${rel}: choose-b-when needs at least 2 concrete situations`);
      const verdictText = stripTags(verdictHtml).toLowerCase();
      for (const phrase of BANNED_VERDICT_PHRASES) {
        assert.equal(
          verdictText.includes(phrase.toLowerCase()),
          false,
          `${rel}: scenario verdict contains banned fence-sitting phrase "${phrase}"`
        );
      }
      assert.ok(html.includes('data-benchmark-section'), `${rel}: missing data-benchmark-section`);
      assert.ok(html.includes('data-protocol-artifacts'), `${rel}: missing data-protocol-artifacts`);
      assert.ok(html.includes('data-task-cost-section'), `${rel}: missing data-task-cost-section`);
      assert.ok(html.includes('data-bill-screenshot-slot="true"'), `${rel}: missing redacted bill screenshot slot`);
      assert.ok(
        html.includes('data-near-recommendation-disclosure="true"'),
        `${rel}: missing near-recommendation FTC disclosure`
      );
      const protocolStart = html.indexOf('data-protocol-artifacts');
      const benchmarkHtml = html.slice(benchmarkStart, protocolStart);
      for (const label of ['首 token 延迟（毫秒）', '输出速度（token/秒）', '错误率（%）', '总耗时 p50（毫秒）', '总耗时 p95（毫秒）']) {
        assert.ok(benchmarkHtml.includes(label), `${rel}: benchmark table missing "${label}"`);
      }
    }

    if (pageKind === 'model-pricing' || pageKind === 'free-tier') {
      /* v2 keyword seed pages */
      keywordPages.push({ rel, html, pageKind });
      assert.equal(html.includes('data-keyword-evidence="true"'), true, `${rel}: missing keyword evidence block`);
      const evidenceIdx = html.indexOf('data-keyword-evidence="true"');
      const tableIdx = html.indexOf('data-comparison-table');
      const evidenceWindow = html.slice(evidenceIdx, tableIdx > evidenceIdx ? tableIdx : evidenceIdx + 4000);
      assert.ok(
        evidenceWindow.includes('待 Google 排名与搜索量复核'),
        `${rel}: keyword evidence must state 待 Google 排名与搜索量复核`
      );
      assert.equal(html.includes('data-price-change-log="true"'), true, `${rel}: missing price change log`);
      const changeStatus = html.match(/data-price-change-status="([^"]+)"/)?.[1];
      assert.ok(
        changeStatus === 'pending' || changeStatus === 'bound',
        `${rel}: data-price-change-status must be pending or bound`
      );
      if (changeStatus === 'bound') {
        const changeRows = html.match(/<tr[^>]*data-price-change-row="true"[^>]*>[\s\S]*?<\/tr>/g) ?? [];
        assert.ok(changeRows.length >= 1, `${rel}: bound price change log needs at least one row`);
        for (const row of changeRows) {
          const rowTag = row.match(/<tr[^>]*>/)[0];
          assert.ok(
            /^\d{4}-\d{2}-\d{2}$/.test(getAttr(rowTag, 'data-change-date') ?? ''),
            `${rel}: price change row needs data-change-date="YYYY-MM-DD"`
          );
          assert.ok(getAttr(rowTag, 'data-old-price'), `${rel}: price change row needs data-old-price`);
          assert.ok(getAttr(rowTag, 'data-new-price'), `${rel}: price change row needs data-new-price`);
          assert.ok(/href="https:\/\//.test(row), `${rel}: price change row needs an https official source link`);
        }
      } else {
        assert.ok(html.includes('价格变更日志待绑定'), `${rel}: pending change log needs its placeholder text`);
      }
      assert.equal(html.includes('data-hidden-costs="true"'), true, `${rel}: missing hidden cost fields`);
      assert.equal(countMatches(html, /data-hidden-cost="/g), 5, `${rel}: hidden cost block needs 5 fields`);
      assert.equal(html.includes('data-monthly-cost-example="true"'), true, `${rel}: missing monthly cost example`);
      assert.equal(html.includes('data-bill-screenshot-slot="true"'), true, `${rel}: missing redacted bill screenshot slot`);
      const verifiedTags = html.match(/data-verified-on="[^"]*"/g) ?? [];
      assert.ok(
        verifiedTags.length >= 1 && verifiedTags.every((tag) => tag.includes('核验日期')),
        `${rel}: every price row needs a 核验日期：YYYY-MM-DD stamp`
      );
      assert.equal(
        html.includes('<meta name="robots" content="noindex, nofollow">'),
        true,
        `${rel}: keyword seed pages stay noindex until Google evidence is checked`
      );
      const expectsDeadline = /tencent-hunyuan-hy4|amd-token-lab|^perks\//.test(rel);
      const deadlineLine = html.match(
        /截止：(\d{4}-\d{2}-\d{2})(?:T[^<]*?)? · 距 2026-12-29 核验还有 (\d+) 天/
      );
      if (expectsDeadline) {
        assert.ok(html.includes('data-deadline-box="true"'), `${rel}: expected a deadline countdown box`);
        assert.ok(deadlineLine, `${rel}: deadline box needs a dated countdown line`);
      } else {
        assert.equal(html.includes('data-deadline-box="true"'), false, `${rel}: unexpected deadline box`);
      }
    }
  }

  /* ----- 2026-12-29 upgrade: ranking / benchmarks / price-watch / go placeholders ----- */
  {
    const homeHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');
    assert.equal(
      homeHtml.includes('data-verified-price-overview="true"'),
      true,
      'homepage must carry the verified price overview table'
    );
    const overviewRows = extractBlocks(homeHtml, '<tr[^>]*data-verified-price-row="true"[^>]*>', '</tr>');
    assert.ok(overviewRows.length >= 8, `homepage overview needs >= 8 verified rows, got ${overviewRows.length}`);
    for (const row of overviewRows) {
      assert.ok(/data-verified-price-row="true"/.test(row.html), 'overview row marker');
      assert.ok(
        /https:\/\//.test(row.html) && /官方来源/.test(row.html),
        'every homepage overview row must link its official source'
      );
      assert.ok(/\d{4}-\d{2}-\d{2}/.test(row.html), 'every homepage overview row must show its checked date');
    }
    for (const href of ['/models/', '/perks/', '/pricing/llm-api/']) {
      assert.equal(homeHtml.includes(`href="${href}"`), true, `homepage must link ${href}`);
    }
    for (const href of ['/ranking/', '/benchmarks/', '/price-watch/', '/pricing/models/', '/free-tier/']) {
      assert.equal(homeHtml.includes(`href="${href}"`), false, `homepage must not link legacy route ${href}`);
    }
    const homeVisible = stripTags(homeHtml);
    for (const banned of ['SKELETON', 'Skeleton Preview', 'config_key', 'affiliate_ref', 'noindex']) {
      assert.equal(homeVisible.includes(banned), false, `homepage visible text must not contain dev jargon: ${banned}`);
    }
  }
  {
    /* Hub pages must show the real verified date, never a date derived from sample/skeleton fixtures. */
    for (const hub of ['index.html', 'pricing/index.html', 'compare/index.html', 'alternatives/index.html', 'rankings/index.html', 'models/index.html']) {
      const html = fs.readFileSync(path.join(distDir, hub), 'utf-8');
      const visible = stripTags(html);
      assert.equal(html.includes('data-updated-at="2026-12-29"'), true, `${hub}: hub data-updated-at must be the verified date 2026-12-29`);
      assert.equal(visible.includes('最后核验 2026-12-29'), true, `${hub}: hub byline must show 最后核验 2026-12-29`);
      assert.equal(visible.includes('最后核验 2026-12-28'), false, `${hub}: hub byline must not show a fixture-derived date`);
    }
  }
  {
    const rankingPage = fs.readFileSync(path.join(distDir, 'models/index.html'), 'utf-8');
    assert.equal(rankingPage.includes('data-ranking-page="true"'), true, '/models/ needs data-ranking-page');
    assert.equal(rankingPage.includes('data-ranking-source-legend="true"'), true, '/ranking/ needs the source legend');
    const rankingText = stripTags(rankingPage);
    assert.ok(rankingText.includes('更新时间'), '/ranking/ must show 更新时间');
    assert.ok(rankingText.includes('更新周期'), '/ranking/ must show 更新周期');
    assert.ok(rankingText.includes('官方目录价') && rankingText.includes('实测数据'), '/ranking/ legend must name both data sources');
    const bmRows = extractBlocks(rankingPage, '<tr[^>]*data-benchmark-row="true"[^>]*>', '</tr>');
    assert.equal(bmRows.length, 8, `/ranking/ needs 8 measured model rows, got ${bmRows.length}`);
    const kimiRow = bmRows.find((r) => r.html.includes('kimi-k3.1-pro'));
    assert.ok(kimiRow, '/ranking/ must list moonshot/kimi-k3.1-pro');
    assert.equal(kimiRow.html.includes('data-tps-suppressed="true"'), true, 'kimi row must flag suppressed tps');
    assert.equal(kimiRow.html.includes('流式非增量'), true, 'kimi row must be labelled 流式非增量');
    const kimiTpsCell = kimiRow.html.match(/data-tps-suppressed-label="true"[^>]*>([\s\S]*?)<\/span>/)?.[1] ?? '';
    assert.equal(/\d/.test(stripTags(kimiTpsCell)), false, 'kimi row must not display a numeric tps value');
    assert.equal(stripTags(kimiRow.html).includes('2,990'), false, 'kimi row must not print the distorted 2990 tps figure');
    assert.equal(stripTags(kimiRow.html).includes('13671.5') || stripTags(kimiRow.html).includes('13,671.5'), true, 'kimi row keeps total_ms p50');
    const deadlineRows = extractBlocks(rankingPage, '<tr[^>]*data-deadline-row="[^"]*"[^>]*>', '</tr>');
    assert.ok(deadlineRows.length >= 3, `/ranking/ needs the cross-year deadline rows, got ${deadlineRows.length}`);
    assert.equal(rankingPage.includes('data-deadline-row="pending-verification"'), true, '/ranking/ must mark the unverified deadline');
    assert.ok(rankingText.includes('待核验'), '/ranking/ must show 待核验 for the unverified deadline');
    for (const needle of ['Gemini 3.8 Flash', 'siliconflow.cn', 'Token Factory', '混元 Hy4']) {
      assert.ok(rankingText.includes(needle), `/ranking/ deadlines must mention ${needle}`);
    }
    for (const href of ['/perks/', '/pricing/llm-api/', '/rankings/', '/compare/']) {
      assert.equal(rankingPage.includes(`href="${href}"`), true, `/models/ must link ${href}`);
    }
    for (const href of ['/ranking/', '/benchmarks/', '/price-watch/', '/pricing/models/', '/free-tier/']) {
      assert.equal(rankingPage.includes(`href="${href}"`), false, `/models/ must not link legacy route ${href}`);
    }
    assert.equal(rankingPage.includes('<meta name="robots" content="noindex, nofollow">'), true, '/ranking/ stays noindex');
    assert.equal(rankingPage.includes('data-indexable="true"'), false, '/ranking/ must not be marked indexable');
  }
  {
    const bmPage = fs.readFileSync(path.join(distDir, 'models/index.html'), 'utf-8');
    const pairTables = extractBlocks(bmPage, '<table[^>]*data-benchmark-pair-table="[^"]*"[^>]*>', '</table>');
    assert.equal(pairTables.length, 4, `/benchmarks/ needs 4 pair tables, got ${pairTables.length}`);
    const bmText = stripTags(bmPage);
    assert.ok(bmText.includes('prompt-set-v1'), '/benchmarks/ must name the prompt set');
    assert.ok(bmText.includes('$0.80') && bmText.includes('$6.00'), '/benchmarks/ must state batch spend and cap');
    assert.ok(bmText.includes('流式非增量'), '/benchmarks/ must carry the kimi caveat');
    assert.equal(bmPage.includes('data-benchmark-caveat="kimi-k3.1-pro"'), true, '/benchmarks/ needs the kimi caveat block');
    assert.equal(bmText.includes('2,990'), false, '/benchmarks/ must not print the distorted 2990 tps figure');
    assert.equal(bmPage.includes('.csv'), false, '/benchmarks/ must not link nonexistent csv artifacts');
  }
  {
    const pwPage = fs.readFileSync(path.join(distDir, 'models/index.html'), 'utf-8');
    const pwRows = extractBlocks(pwPage, '<tr[^>]*data-price-watch-row="[^"]*"[^>]*>', '</tr>');
    assert.equal(pwRows.length, 15, `/price-watch/ needs 15 watched pages, got ${pwRows.length}`);
    const pwText = stripTags(pwPage);
    assert.ok(pwText.includes('07:15'), '/price-watch/ must state the 07:15 CST cadence');
    const priceChanges = fs.readFileSync(path.join(ROOT, 'data/price-hashes/CHANGES.md'), 'utf-8');
    const callouts = extractBlocks(pwPage, '<div[^>]*data-price-watch-change="true"[^>]*>', '</div>');
    let expectedHashes;
    if (priceChanges.includes('None — no previously watched page changed its hash.')) {
      // The model hub falls back to the first historical change in manifest order.
      const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/price-watch-pages.json'), 'utf-8'));
      const state = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/price-hashes/state.json'), 'utf-8'));
      const prior = manifest.pages.map(({ id }) => state.pages[id]).find((page) => page?.lastChanged);
      expectedHashes = prior ? ['—', prior.hash.slice(0, 12)] : [];
    } else {
      const firstChange = priceChanges.match(/- previous:\s*`([a-f0-9]{64})`\s*- current:\s*`([a-f0-9]{64})`/);
      assert.ok(firstChange, 'Missing previous/current hash pair in data/price-hashes/CHANGES.md');
      expectedHashes = firstChange.slice(1).map((hash) => hash.slice(0, 12) + '…');
    }
    assert.equal(callouts.length, expectedHashes.length ? 1 : 0, '/models/ price change callout count');
    const hashes = extractBlocks(callouts[0]?.html ?? '', '<code>', '</code>').map(({ html }) => stripTags(html));
    assert.deepEqual(hashes, expectedHashes, '/models/ price change callout must show the previous and current hashes in order');
    for (const group of ['domestic', 'overseas', 'cloud-gpu']) {
      assert.equal(pwPage.includes(`data-price-watch-group="${group}"`), true, `/price-watch/ missing group ${group}`);
    }
  }
  const configPath = process.env.AFFILIATE_CONFIG_PATH?.trim();
  const entries = configPath && fs.existsSync(configPath)
    ? JSON.parse(fs.readFileSync(configPath, 'utf-8')).entries ?? {}
    : {};
  const pendingSlots = ['qiniu'];
  for (const { slug, links, host } of partnerGroups) {
    const active = links.map(({ key }) => entries[key]).filter((entry) => entry?.enabled === true);
    if (!active.length) {
      if (slug === 'aliyun') pendingSlots.push(slug);
      continue;
    }
    const route = `/go/${slug}/`;
    const page = fs.readFileSync(path.join(distDir, 'go', slug, 'index.html'), 'utf-8');
    assert.ok(page.includes(`data-affiliate-go-slot="${slug}"`) && page.includes('data-go-status="bound"'), route);
    assert.ok(page.includes('noindex, nofollow') && !page.includes('data-indexable="true"'), route);
    assert.doesNotMatch(page, /<meta http-equiv="refresh"|data-redirect-page="true"/i, route);
    assert.ok(stripTags(page).includes('本页含推广链接') && page.includes('data-paid-link-label="true"'), route);
    const anchors = page.match(/<a\b[^>]*\shref="(?:https?:)?\/\/[^"]+"[^>]*>/gi) ?? [];
    assert.equal(anchors.length, active.length, `${route} must match the external registry`);
    for (const [index, tag] of anchors.entries()) {
      const href = getAttr(tag, 'href');
      assert.equal(getAttr(tag, 'data-affiliate-link'), 'true', route);
      assert.equal(new URL(href).host, host, route);
      assert.ok(href === active[index].href, `${route} incorrect partner URL at position ${index + 1}`);
    }
  }
  for (const slot of pendingSlots) {
    const goPage = fs.readFileSync(path.join(distDir, `go/${slot}/index.html`), 'utf-8');
    assert.equal(goPage.includes(`data-affiliate-go-slot="${slot}"`), true, `/go/${slot}/ needs data-affiliate-go-slot`);
    assert.equal(goPage.includes('data-go-status="pending"'), true, `/go/${slot}/ must stay pending`);
    assert.equal(/<meta http-equiv="refresh"/i.test(goPage), false, `/go/${slot}/ must not auto-redirect while pending`);
    assert.equal(goPage.includes('data-redirect-page="true"'), false, `/go/${slot}/ is not a redirect page`);
    const mainBlock = goPage.match(/<main[\s\S]*<\/main>/)?.[0] ?? '';
    const externalLinks = (mainBlock.match(/href="https?:\/\//g) ?? []).length;
    assert.equal(externalLinks, 0, `/go/${slot}/ main content must not point at any external site while pending`);
    const goText = stripTags(mainBlock);
    assert.ok(goText.includes('不构成') || goText.includes('没有任何返佣承诺'), `/go/${slot}/ must state no commission promise`);
    assert.ok(goText.includes('推广链接'), `/go/${slot}/ must mention the 推广链接 label`);
    assert.equal(/[?&](ref|aff|aff_id|partner_id|utm_source)=/.test(goPage), false, `/go/${slot}/ must not carry tracking params`);
  }
  {
    const visibleHits = [];
    const devJargon = ['SKELETON', 'Skeleton Preview', 'Disclosure Slot', 'config_key', 'affiliate_ref', 'seo_data', 'Verified on', '核实于', 'Pending real bill', '待真实账单', 'Price change log pending', 'Needs Review', 'Sample metrics', 'Not measured yet', 'ARCHETYPE', 'TEMPLATE'];
    for (const file of htmlFiles) {
      const rel = path.relative(distDir, file).split(path.sep).join('/');
      const text = stripTags(fs.readFileSync(file, 'utf-8'));
      for (const needle of devJargon) {
        if (text.includes(needle)) visibleHits.push(`${rel}: ${needle}`);
      }
    }
    assert.deepEqual(visibleHits, [], `visible dev jargon left in built pages: ${visibleHits.slice(0, 12).join(' | ')}`);
  }
  /* ----- aggregate template assertions ----- */
  assert.equal(providerPages.length, 9, `Expected 9 provider pricing pages, got ${providerPages.length}`);
  assert.equal(alternativesPages.length, 2, `Expected 2 alternatives pages, got ${alternativesPages.length}`);
  assert.equal(comparePages.length, 4, `Expected 4 compare pages, got ${comparePages.length}`);
  assert.equal(keywordPages.length, 8, `Expected 8 keyword seed pages, got ${keywordPages.length}`);
  assert.equal(trustPages.length, 4, `Expected 4 trust pages, got ${trustPages.length}`);
  assert.equal(
    redirectPages.length - legacyRedirectPages.length,
    4,
    `Expected 4 reverse compare redirect pages, got ${redirectPages.length - legacyRedirectPages.length}`
  );
  assert.ok(hubs.length >= 5, `Expected at least 5 hub pages, got ${hubs.length}`);

  /* ----- 2026-12-30 brand rename: Triss-Tools everywhere on the web, WeChat account name kept ----- */
  {
    const OLD_BRAND_PATTERNS = [/Triss(?:'|&#39;|’|‘|＇)s\s*Toolbox/i, /TrissToolbox/i, /Triss\s?效率库/];
    const wechatAccount = '小特效率库';
    const WECHAT_WRONG = '小特\u7684效率库';
    let brandedPages = 0;
    for (const file of htmlFiles) {
      const rel = path.relative(distDir, file).split(path.sep).join('/');
      const html = fs.readFileSync(file, 'utf-8');
      const isRedirect = html.includes('data-redirect-page="true"');
      for (const pattern of OLD_BRAND_PATTERNS) {
        assert.equal(
          pattern.test(html),
          false,
          `${rel}: old brand still present (${pattern}) — site brand must be Triss-Tools`
        );
      }
      if (isRedirect) continue;
      const pageTitle = decodeEntities(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
      assert.ok(
        pageTitle.includes('Triss-Tools'),
        `${rel}: <title> must carry the Triss-Tools brand, got "${pageTitle}"`
      );
      const ogSite = getAttr(html.match(/<meta property="og:site_name"[^>]*>/)?.[0] ?? '', 'content');
      assert.equal(ogSite, 'Triss-Tools', `${rel}: og:site_name must be Triss-Tools, got ${ogSite}`);
      const ogTitle = getAttr(html.match(/<meta property="og:title"[^>]*>/)?.[0] ?? '', 'content') ?? '';
      assert.ok(ogTitle.includes('Triss-Tools'), `${rel}: og:title must carry Triss-Tools`);
      const twTitle = getAttr(html.match(/<meta name="twitter:title"[^>]*>/)?.[0] ?? '', 'content') ?? '';
      assert.ok(twTitle.includes('Triss-Tools'), `${rel}: twitter:title must carry Triss-Tools`);
      const metaDesc = getAttr(html.match(/<meta name="description"[^>]*>/)?.[0] ?? '', 'content') ?? '';
      assert.ok(metaDesc.includes('Triss-Tools'), `${rel}: meta description must carry Triss-Tools`);
      const brandTitle = (html.match(/<span class="brand-title">([^<]*)<\/span>/) ?? [])[1] ?? '';
      assert.equal(decodeEntities(brandTitle).trim(), 'Triss-Tools', `${rel}: nav brand must be Triss-Tools`);
      const footerBlock = html.match(/<footer[\s\S]*?<\/footer>/)?.[0] ?? '';
      const footerText = stripTags(footerBlock);
      assert.ok(footerText.includes('Triss-Tools'), `${rel}: footer must show Triss-Tools`);
      assert.ok(
        footerText.includes(wechatAccount),
        `${rel}: footer must keep the WeChat account name ${wechatAccount} for attribution`
      );
      brandedPages += 1;
    }
    assert.ok(brandedPages >= 35, `Expected at least 35 branded pages, got ${brandedPages}`);

    const rssXml = fs.readFileSync(path.join(distDir, 'rss.xml'), 'utf-8');
    assert.ok(rssXml.includes('<rss version="2.0"'), 'rss.xml must be RSS 2.0');
    assert.ok(rssXml.includes('<title>Triss-Tools</title>'), 'rss.xml channel title must be Triss-Tools');
    const rssItems = rssXml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
    assert.ok(rssItems.length >= 10, `rss.xml needs real items, got ${rssItems.length}`);
    for (const item of rssItems) {
      assert.ok(item.includes('<link>https://'), 'rss.xml item needs an https link');
    }
    const llmsTxt = fs.readFileSync(path.join(distDir, 'llms.txt'), 'utf-8');
    assert.ok(llmsTxt.startsWith('# Triss-Tools\n'), 'llms.txt must open with the Triss-Tools brand');
    assert.ok(llmsTxt.includes(wechatAccount), 'llms.txt must note the unchanged WeChat account name');
    assert.ok(llmsTxt.includes('/rss.xml'), 'llms.txt must point at /rss.xml');
    for (const file of htmlFiles) {
      const rel = path.relative(distDir, file).split(path.sep).join('/');
      const html = fs.readFileSync(file, 'utf-8');
      assert.equal(html.includes(WECHAT_WRONG), false, `${rel}: WeChat account name must be 小特效率库 (no 的)`);
    }
    assert.equal(llmsTxt.includes(WECHAT_WRONG), false, 'llms.txt: WeChat account name must be 小特效率库 (no 的)');
    assert.equal(rssXml.includes(WECHAT_WRONG), false, 'rss.xml: WeChat account name must be 小特效率库 (no 的)');
    for (const [name, text] of [
      ['rss.xml', rssXml],
      ['llms.txt', llmsTxt],
      ['_redirects', fs.readFileSync(path.join(distDir, '_redirects'), 'utf-8')],
    ]) {
      for (const pattern of OLD_BRAND_PATTERNS) {
        assert.equal(pattern.test(text), false, `${name}: old brand still present (${pattern})`);
      }
    }
    const nonRedirectPages = htmlFiles.filter(
      (file) => !fs.readFileSync(file, 'utf-8').includes('data-redirect-page="true"')
    );
    for (const file of nonRedirectPages) {
      const rel = path.relative(distDir, file).split(path.sep).join('/');
      const text = stripTags(fs.readFileSync(file, 'utf-8'));
      assert.ok(text.includes('Triss-Tools'), `${rel}: visible text must show Triss-Tools`);
    }
  }

  /* ----- v2 template similarity: compare pages must not be near-duplicates ----- */
  const compareTexts = comparePages.map(({ html }) => extractArticleText(html));
  for (let i = 0; i < comparePages.length; i += 1) {
    const others = compareTexts.filter((_, idx) => idx !== i);
    const ratio = sharedRatio(compareTexts[i], others);
    assert.ok(
      ratio <= MAX_TEMPLATE_SHARED_SHINGLE_RATIO,
      `compare page ${comparePages[i].rel} is too close to its siblings (shared ratio ${ratio.toFixed(3)})`
    );
  }

  /* ----- redirect manifests ----- */
  const redirectsTxt = fs.readFileSync(path.join(distDir, '_redirects'), 'utf-8');
  const redirectManifest = JSON.parse(fs.readFileSync(path.join(distDir, 'redirects.json'), 'utf-8'));
  assert.ok(Array.isArray(redirectManifest.rules), 'redirects.json needs a rules array');
  assert.ok(redirectManifest.rules.length >= 1, 'redirects.json needs at least one rule');
  for (const rule of redirectManifest.rules) {
    assert.equal(rule.status, 301, `redirect rule ${rule.from} must be a 301`);
    const fromSlug = rule.from.replace(/^\/compare\//, '').replace(/\/$/, '');
    const toSlug = rule.to.replace(/^\/compare\//, '').replace(/\/$/, '');
    assert.equal(isCanonicalCompareSlug(fromSlug), false, `redirect from must be reversed: ${rule.from}`);
    assert.equal(isCanonicalCompareSlug(toSlug), true, `redirect to must be canonical: ${rule.to}`);
    assert.equal(reverseCompareSlug(toSlug), fromSlug, `redirect must flip slug order: ${rule.from}`);
    assert.equal(
      redirectsTxt.includes(`${rule.from} ${rule.to} 301`),
      true,
      `_redirects is missing rule: ${rule.from} ${rule.to} 301`
    );
    assert.equal(
      fs.existsSync(path.join(distDir, rule.from.replace(/^\//, ''), 'index.html')),
      true,
      `redirect source page missing for ${rule.from}`
    );
  }
  for (const { rel, html } of redirectPages) {
    const from = `/${rel.replace(/\/index\.html$/, '')}/`;
    if (html.includes('data-redirect-kind="legacy"')) continue;
    assert.ok(
      redirectManifest.rules.some((rule) => rule.from === from),
      `redirects.json is missing a rule for ${from}`
    );
  }
  /* 2026-12-30 new-route build: legacy routes ship as static compatibility redirects */
  const compatManifest = JSON.parse(fs.readFileSync(path.join(distDir, 'compat-redirects.json'), 'utf-8'));
  assert.ok(Array.isArray(compatManifest.rules), 'compat-redirects.json needs a rules array');
  const EXPECTED_LEGACY_REDIRECTS = [
    ['/ranking/', '/models/'],
    ['/benchmarks/', '/models/'],
    ['/price-watch/', '/models/'],
    ['/pricing/models/groq-llama-3-3-70b/', '/models/groq-llama-3-3-70b/'],
    ['/pricing/models/llama-3-1-8b-instant/', '/models/llama-3-1-8b-instant/'],
    ['/pricing/models/cerebras-llama-3-3-70b/', '/models/cerebras-llama-3-3-70b/'],
    ['/pricing/models/together-ai-llama-3-3-70b/', '/models/together-ai-llama-3-3-70b/'],
    ['/pricing/models/groq-gpt-oss-120b/', '/models/groq-gpt-oss-120b/'],
    ['/pricing/models/tencent-hunyuan-hy4/', '/models/tencent-hunyuan-hy4/'],
    ['/pricing/models/vultr-h100/', '/models/vultr-h100/'],
    ['/free-tier/amd-token-lab/', '/perks/'],
  ];
  assert.equal(
    compatManifest.rules.length,
    EXPECTED_LEGACY_REDIRECTS.length,
    `compat-redirects.json needs ${EXPECTED_LEGACY_REDIRECTS.length} legacy rules, got ${compatManifest.rules.length}`
  );
  for (const [from, to] of EXPECTED_LEGACY_REDIRECTS) {
    const rule = compatManifest.rules.find((r) => r.from === from);
    assert.ok(rule, `compat-redirects.json is missing ${from}`);
    assert.equal(rule.to, to, `compat rule ${from} must target ${to}`);
    assert.equal(rule.status, 301, `compat rule ${from} must be a 301`);
    assert.equal(
      redirectsTxt.includes(`${from} ${to} 301`),
      true,
      `_redirects is missing compat rule: ${from} ${to} 301`
    );
    const page = legacyRedirectPages.find((p) => p.from === from);
    assert.ok(page, `legacy redirect page missing for ${from}`);
    assert.equal(page.to, to, `legacy redirect page ${from} must target ${to}`);
    assert.equal(
      fs.existsSync(path.join(distDir, to.replace(/^\//, ''), 'index.html')),
      true,
      `legacy redirect target ${to} must be a built page`
    );
    const targetHtml = fs.readFileSync(path.join(distDir, to.replace(/^\//, ''), 'index.html'), 'utf-8');
    assert.equal(
      targetHtml.includes('data-redirect-page="true"'),
      false,
      `legacy redirect target ${to} must be a real page, not another redirect`
    );
  }
  assert.equal(
    legacyRedirectPages.length,
    EXPECTED_LEGACY_REDIRECTS.length,
    `Expected ${EXPECTED_LEGACY_REDIRECTS.length} legacy redirect pages, got ${legacyRedirectPages.length}`
  );
  /* No live (non-redirect) page may still link a legacy route. */
  {
    const legacyHrefs = ['/ranking/', '/benchmarks/', '/price-watch/', '/pricing/models/', '/free-tier/'];
    const offenders = [];
    for (const file of htmlFiles) {
      const html = fs.readFileSync(file, 'utf-8');
      if (html.includes('data-redirect-page="true"')) continue;
      const rel = path.relative(distDir, file).split(path.sep).join('/');
      for (const href of legacyHrefs) {
        if (html.includes(`href="${href}`)) offenders.push(`${rel} -> ${href}`);
      }
    }
    assert.deepEqual(offenders, [], `live pages still link legacy routes: ${offenders.slice(0, 10).join(' | ')}`);
  }

  /* ----- v2 sitemap: indexable pages only, lastmod from data, no changefreq/priority ----- */
  const siteBase = (process.env.SITE_URL || 'https://example.invalid').replace(/\/+$/, '');
  const sitemapFiles = fs.readdirSync(distDir).filter((name) => /^sitemap-\d+\.xml$/.test(name));
  assert.equal(sitemapFiles.length, 1, `Expected exactly one sitemap-0.xml, got ${sitemapFiles.join(', ')}`);
  assert.equal(sitemapFiles[0], 'sitemap-0.xml', 'sitemap chunk must be named sitemap-0.xml');
  const sitemapXml = fs.readFileSync(path.join(distDir, 'sitemap-0.xml'), 'utf-8');
  assert.equal(sitemapXml.includes('changefreq'), false, 'sitemap must not carry changefreq');
  assert.equal(sitemapXml.includes('priority'), false, 'sitemap must not carry priority');
  const sitemapUrlBlocks = sitemapXml.match(/<url>[\s\S]*?<\/url>/g) ?? [];
  assert.ok(sitemapUrlBlocks.length > 0, 'sitemap-0.xml has no <url> entries');
  const sitemapLocs = new Set();
  for (const block of sitemapUrlBlocks) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    const lastmod = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
    assert.ok(loc && loc.startsWith('https://'), `sitemap <url> needs an https <loc>: ${block.slice(0, 80)}`);
    assert.ok(
      lastmod && /^\d{4}-\d{2}-\d{2}$/.test(lastmod),
      `sitemap <url> for ${loc} needs <lastmod>YYYY-MM-DD</lastmod>`
    );
    assert.equal(sitemapLocs.has(loc), false, `sitemap lists ${loc} twice`);
    sitemapLocs.add(loc);
  }
  const sitemapIndexXml = fs.readFileSync(path.join(distDir, 'sitemap-index.xml'), 'utf-8');
  assert.ok(sitemapIndexXml.includes('<sitemapindex'), 'sitemap-index.xml must be a sitemapindex');
  assert.ok(
    sitemapIndexXml.includes(`<loc>${siteBase}/sitemap-0.xml</loc>`),
    `sitemap-index.xml must point at ${siteBase}/sitemap-0.xml`
  );
  const indexablePages = collectIndexablePages(distDir);
  assert.ok(indexablePages.length >= 1, 'Expected at least one indexable page in dist');
  const indexablePaths = new Set(indexablePages.map((page) => page.urlPath));
  assert.equal(
    indexablePaths.size,
    sitemapLocs.size,
    `sitemap and indexable <main data-indexable="true"> pages disagree: sitemap=${sitemapLocs.size} indexable=${indexablePaths.size}`
  );
  for (const urlPath of indexablePaths) {
    assert.equal(
      sitemapLocs.has(`${siteBase}${urlPath}`),
      true,
      `indexable page ${urlPath} is missing from sitemap-0.xml`
    );
  }
  for (const loc of sitemapLocs) {
    assert.equal(
      indexablePaths.has(loc.replace(siteBase, '')),
      true,
      `sitemap lists ${loc} but that page is not indexable`
    );
  }
  for (const { rel } of redirectPages) {
    const from = `/${rel.replace(/\/index\.html$/, '')}/`;
    assert.equal(
      sitemapXml.includes(from),
      false,
      `sitemap must not include reverse compare URL ${from}`
    );
  }
  for (const { rel } of comparePages) {
    const canonical = `/${rel.replace(/\/index\.html$/, '')}/`;
    assert.equal(
      sitemapLocs.has(`${siteBase}${canonical}`),
      indexablePaths.has(canonical),
      `sitemap membership for ${canonical} must match its indexable flag`
    );
  }
  const robotsTxt = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf-8');
  const robotsSitemapLines = robotsTxt
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^Sitemap:/i.test(line));
  assert.equal(robotsSitemapLines.length, 1, 'robots.txt must contain exactly one Sitemap line');
  assert.equal(
    robotsSitemapLines[0],
    `Sitemap: ${siteBase}/sitemap-index.xml`,
    `robots.txt Sitemap line must be the canonical sitemap index URL, got ${robotsSitemapLines[0]}`
  );
  /* 2026-12-30: /go/ affiliate redirect placeholders must be disallowed for crawlers too */
  const robotsDisallowLines = robotsTxt
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^Disallow:/i.test(line));
  assert.ok(
    robotsDisallowLines.includes('Disallow: /go/'),
    `robots.txt must contain "Disallow: /go/" (got ${JSON.stringify(robotsDisallowLines)})`
  );
  assert.equal(
    robotsDisallowLines.includes('Disallow: /'),
    false,
    'robots.txt must not disallow the whole site'
  );

  return {
    htmlPages: htmlFiles.length,
    hubs: hubs.length,
    contentPages: htmlFiles.length - redirectPages.length - hubs.length,
    providerPages: providerPages.length,
    alternativesPages: alternativesPages.length,
    comparePages: comparePages.length,
    keywordPages: keywordPages.length,
    trustPages: trustPages.length,
    redirectPages: redirectPages.length,
  };
}

/* ------------------------------------------------------------------ */
/* run                                                                 */
/* ------------------------------------------------------------------ */
testAffiliateRefContract();
testAltareContractAndLogSafety();
testRepositoryZeroSecretsAndZeroPlaintextAffiliateLinks();
testAffiliateBudgetCap();
testFreshnessWindow();
testForbiddenCopyGuard();
testCompareCanonicalSlugs();
await testWeeklyPriceDiffAndNtfy();
testBatchPlanShape();
testV2ForbiddenCopy();
testScenarioVerdictGuard();
testKeywordSeeds();
testSitemapV2();
await testIndexNow();
testTemplateSimilarity();

const a5 = await runA5Checks({ checkDist, silent: true });
assert.ok(
  a5.ok,
  `A5 data-foundation gate failed: ${a5.checks.filter((item) => !item.ok).map((item) => `${item.name}: ${item.error}`).join('; ')}`
);

let distSummary = null;
if (checkDist) {
  distSummary = testBuiltStaticDist();
}

console.info(
  `verify:compliance PASS (affiliate_ref_contract=ok, altare_safety=ok, repo_scan=ok, affiliate_budget_cap=ok, freshness_window=ok, forbidden_copy=ok, compare_canonical=ok, weekly_price_diff=ok, batch_plan=ok, v2_forbidden_copy=ok, v2_scenario_verdict=ok, v2_keyword_seeds=ok, v2_sitemap=ok, v2_indexnow=ok, v2_template_similarity=ok, a5_data_foundation=ok, a5_sources=${a5.summary.sources}, a5_cards=${a5.summary.model_cards}, a5_null_measurements=${a5.summary.null_measurements}${
    checkDist
      ? `, dist_static_check=ok, html_pages=${distSummary.htmlPages}, content_pages=${distSummary.contentPages}, hubs=${distSummary.hubs}, provider_pages=${distSummary.providerPages}, alternatives_pages=${distSummary.alternativesPages}, compare_pages=${distSummary.comparePages}, keyword_pages=${distSummary.keywordPages}, trust_pages=${distSummary.trustPages}, redirect_pages=${distSummary.redirectPages}`
      : ''
  })`
);
if (warnings.length > 0) {
  console.info(`verify:compliance WARNINGS ${warnings.length} (freshness review flags — expected for deliberate stale samples)`);
}
