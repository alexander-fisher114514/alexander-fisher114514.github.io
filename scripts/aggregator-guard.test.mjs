// 定位守卫：本站是下游聚合，任何「自己造分」的痕迹都要在测试里拦下来。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();

const RETIRED_FILES = [
  'data/models/capability-board.json',
  'data/models/capability.json',
  'data/models/capability-visuals.json',
  'data/models/normalized.json',
  'data/models/rankings.json',
  'data/models/ranking-weights.json',
  'scripts/capability-board.mjs',
  'scripts/build-capability-visuals.mjs',
  'scripts/build-rankings.mjs',
  'scripts/ranking-lib.mjs',
  'scripts/normalize-models.mjs',
  'scripts/build-model-cards.mjs',
];

// 下线说明页要解释旧口径，允许出现旧名词。
const COPY_ALLOWLIST = new Set(['src/pages/rankings/capability.astro']);

const RETIRED_COPY = [
  { name: '能力分', pattern: /能力分/ },
  { name: '梯队', pattern: /第一梯队|能力梯队|梯队与名次/ },
  { name: '名次区间', pattern: /名次区间/ },
  { name: 'P5–P95', pattern: /P5[–-]P95/ },
  { name: '性价比分', pattern: /性价比分|综合分(?!析)/ },
  { name: '单维标准误', pattern: /单维标准误/ },
];

async function listFiles(dir, ext) {
  const out = [];
  async function walk(current) {
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith(ext)) out.push(full);
    }
  }
  await walk(dir);
  return out;
}

test('自研合成层的文件已删除', async () => {
  for (const rel of RETIRED_FILES) {
    await assert.rejects(fs.access(path.join(ROOT, rel)), `${rel} 应当已删除`);
  }
});

// 「不合成综合分」「不计入能力分」这类否定说明是准确的，允许保留；只拦肯定式表述。
const NEGATION = /不|未|无|没有|下线|弃用|删除|禁止|不等于/;
function affirmativeHits(text) {
  const hits = [];
  for (const { name, pattern } of RETIRED_COPY) {
    const global = new RegExp(pattern.source, `${pattern.flags.includes('g') ? '' : 'g'}${pattern.flags}`);
    for (const match of text.matchAll(global)) {
      const head = text.slice(0, match.index);
      const sentenceStart = Math.max(
        head.lastIndexOf('。'),
        head.lastIndexOf('；'),
        head.lastIndexOf('\n'),
      );
      const window = head.slice(sentenceStart === -1 ? Math.max(0, head.length - 40) : sentenceStart);
      if (!NEGATION.test(window)) hits.push(name);
    }
  }
  return hits;
}

test('页面与对外文本里不再出现自研口径的肯定式文案', async () => {
  // .ts 也要扫：llms.txt 这类对外自述不在 .astro 里，最容易漏。
  const files = [...(await listFiles(path.join(ROOT, 'src'), '.astro')), ...(await listFiles(path.join(ROOT, 'src'), '.ts'))];
  const hits = [];
  for (const file of files) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (COPY_ALLOWLIST.has(rel)) continue;
    const text = await fs.readFile(file, 'utf8');
    for (const name of affirmativeHits(text)) hits.push(`${rel}:${name}`);
  }
  assert.deepEqual(hits, [], `仍有旧口径文案：${hits.join(', ')}`);
});

test('llms.txt 对外自述只讲聚合口径，不出现加权与梯队', async () => {
  const source = await fs.readFile(path.join(ROOT, 'src/pages/llms.txt.ts'), 'utf8');
  const banned = [/固定标尺/, /含误差/, /散点/, /能力分排行/, /推理 50%/, /代码 25%/];
  const hits = banned.filter((pattern) => pattern.test(source)).map((pattern) => pattern.source);
  assert.deepEqual(hits, [], `llms.txt 仍写着已下线的口径：${hits.join(', ')}`);
});

test('数据层不再出现合成分或误差字段', async () => {
  const files = await listFiles(path.join(ROOT, 'data'), '.json');
  const banned = ['capability_score', 'standard_error', 'dual_score', 'value_score', 'composite_score', 'normalized_score'];
  const hits = [];
  for (const file of files) {
    const text = await fs.readFile(file, 'utf8');
    for (const key of banned) if (text.includes(`"${key}"`)) hits.push(`${path.relative(ROOT, file)}:${key}`);
  }
  assert.deepEqual(hits, [], `数据层仍有合成分字段：${hits.join(', ')}`);
});

test('package.json 里不再有合成层的生成命令', async () => {
  const pkg = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'));
  const scripts = pkg.scripts ?? {};
  for (const name of Object.keys(scripts)) {
    assert.ok(!/data:(capability|normalize|rankings|visuals|cards)/.test(name), `残留命令 ${name}`);
  }
  assert.ok(scripts['data:facts'], '需要有 data:facts 生成事实层');
  assert.match(scripts.test, /test:facts/, 'pnpm run test 必须包含事实层测试');
});

// 形象槽是页面标识，不是数据；改版重写模板时最容易被顺手删掉，这里钉住。
test('模型档案页保留首屏形象槽', async () => {
  const source = await fs.readFile(path.join(ROOT, 'src/pages/models/[slug].astro'), 'utf8');
  for (const marker of ['<llm-live2d', 'md-avatar-slot', 'md-avatar-crest', 'getLive2dModel', '/live2d/llm-live2d.js']) {
    assert.ok(source.includes(marker), `档案页缺少形象槽标记 ${marker}`);
  }
  assert.match(source, /形象不参与任何分数/, '页面须写明形象不参与分数');
  assert.ok(
    source.includes("import '../../styles/model-detail.css'"),
    '档案页须引入形象槽样式 model-detail.css',
  );
});

test('29 款模型都有 Live2D 形象且资源在位', async () => {
  const { LIVE2D_MODEL_BY_SLUG } = await import('../src/lib/live2d.ts');
  const facts = JSON.parse(await fs.readFile(path.join(ROOT, 'data/models/model-facts.json'), 'utf8'));
  const missing = [];
  for (const row of facts.rows) {
    const modelId = LIVE2D_MODEL_BY_SLUG[row.slug];
    if (!modelId) {
      missing.push(`${row.slug}:无映射`);
      continue;
    }
    await fs.access(path.join(ROOT, 'public/live2d/models', modelId, `${modelId}.model3.json`)).catch(() => {
      missing.push(`${row.slug}:${modelId} 缺 model3.json`);
    });
  }
  assert.deepEqual(missing, [], `形象缺失：${missing.join(', ')}`);
  assert.ok(
    Object.keys(LIVE2D_MODEL_BY_SLUG).length === facts.rows.length,
    '映射表与事实层型号数不一致，须同步维护',
  );
});
