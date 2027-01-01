// 只做严格同名匹配：去掉档位括号后要求代号与版本号逐字一致，
// 防止 DeepSeek V4 Pro / Kimi K3 / Muse Ember 1.0 这类近名版本被顶替。
export function normalizeBoardName(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/\s*\([^()]*\)\s*$/, '')
    .replace(/[^a-z0-9]/g, '');
}

export function matchArenaChineseRows(arena, names) {
  const index = new Map();
  for (const row of arena.rows) {
    const key = normalizeBoardName(row.base_name);
    if (!index.has(key)) index.set(key, row);
  }
  const matched = [];
  const missing = [];
  for (const name of names) {
    const row = index.get(normalizeBoardName(name));
    if (row) matched.push({ name, row });
    else missing.push(name);
  }
  return { matched, missing };
}

// Epoch 的 Model version 形如 claude-opus-5-6_max：模型名 + 档位后缀。
// 同样只做严格同名匹配，避免 gpt-6.3-astra 顶替 gpt-6.2-astra 这类近名版本。
export function normalizeEpochName(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/[.\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function epochBaseName(modelVersion) {
  return String(modelVersion ?? '').replace(/_[a-z0-9]+$/, '');
}

export function epochEffort(modelVersion) {
  const match = /_([a-z0-9]+)$/.exec(String(modelVersion ?? ''));
  return match ? match[1] : null;
}

// 每款模型取分数最高的一档（主榜口径：各模型最高可用档），同分取先出现者。
export function matchEpochRows(rows, names) {
  const index = new Map();
  for (const row of rows) {
    const key = normalizeEpochName(epochBaseName(row.model_version));
    const current = index.get(key);
    if (!current || row.score > current.score) index.set(key, row);
  }
  const matched = [];
  const missing = [];
  for (const name of names) {
    const row = index.get(normalizeEpochName(name));
    if (row) matched.push({ name, row, effort: epochEffort(row.model_version) });
    else missing.push(name);
  }
  return { matched, missing };
}
