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
