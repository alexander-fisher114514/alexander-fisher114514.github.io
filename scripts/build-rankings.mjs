import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS_DIR, DATA_DIR, readJson, writeJson } from './data-foundation-lib.mjs';
import { buildRankings } from './ranking-lib.mjs';

export async function buildRankingsDoc(generatedAt = new Date().toISOString()) {
  const [normalizedDoc, subscriptionsDoc, config, catalogDoc] = await Promise.all([
    readJson(path.join(DATA_DIR, 'normalized.json')),
    readJson(path.join(DATA_DIR, 'subscriptions.json')),
    readJson(path.join(DATA_DIR, 'ranking-weights.json')),
    readJson(path.join(DATA_DIR, 'catalog.json')),
  ]);
  // Cards give the site slug + provider for each canonical model. If cards are not
  // generated yet, ranking-lib falls back to a slugified canonical id.
  let cards = [];
  try {
    const files = (await fs.readdir(CARDS_DIR)).filter((file) => file.endsWith('.json'));
    cards = await Promise.all(files.map((file) => readJson(path.join(CARDS_DIR, file))));
  } catch {
    cards = [];
  }
  if (cards.length === 0) {
    const catalogModels = catalogDoc.models || [];
    cards = catalogModels.map((m) => ({
      canonical_model_id: m.canonical_model_id,
      slug: String(m.canonical_model_id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
      provider: m.vendor,
      display_name: m.display_name,
    }));
  }
  return buildRankings({
    normalizedDoc,
    cards,
    subscriptionsDoc,
    config,
    generatedAt,
    snapshotDate: (() => {
      const date = catalogDoc.checked_at;
      if (!date || !/^\d{4}-\d{2}-\d{2}/.test(date)) {
        throw new Error('data/models/catalog.json 缺少 checked_at；禁止用写死日期兜底');
      }
      return date.slice(0, 10);
    })(),
  });
}

export async function writeRankings() {
  const doc = await buildRankingsDoc();
  await writeJson(path.join(DATA_DIR, 'rankings.json'), doc);
  console.info(
    `data:rankings OK llm_ranked=${doc.rankings.llm.length} llm_pending=${doc.rankings.llm_pending.length} overall_ranked=${doc.rankings.overall.length} overall_pending=${doc.rankings.overall_pending.length} dims=${Object.keys(doc.by_dimension).length}`,
  );
  return doc;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeRankings();
}
