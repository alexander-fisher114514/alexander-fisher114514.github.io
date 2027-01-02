// 数学不上榜表的数字全部现算，不手写（规则 v2.2 第 3、4、5 条）。
export function buildMathRows(considered, coverage) {
  const byFile = new Map(coverage.benchmarks.map((item) => [item.file, item]));
  const boardCount = coverage.board_models;
  const saturationMax = coverage.thresholds.saturation_max;

  return considered.map((item) => {
    if (!item.benchmark_files) {
      return { source: item.source, coverage: item.coverage_static ?? '未注明', reason: item.reject_reason_zh };
    }
    const files = item.benchmark_files.map((file) => byFile.get(file)).filter(Boolean);
    const matched = new Map();
    for (const file of files) for (const row of file.matched_rows) matched.set(row.model_key, row);
    const hitNames = new Set([...matched.values()].map((row) => row.name));
    const missing = [...new Set(files.flatMap((file) => file.missing))].filter((name) => !hitNames.has(name));
    const count = matched.size;
    const share = count / boardCount;
    const ceiling = [...matched.values()].filter((row) => row.score >= coverage.thresholds.ceiling).length;
    const parts = [item.reject_reason_zh, `覆盖 ${count}/${boardCount} = ${(share * 100).toFixed(1)}%`];
    if (share < coverage.thresholds.coverage_min) parts.push('低于 70%');
    if (count > 0 && ceiling / count > saturationMax) {
      parts.push(`命中 ${count} 款里 ${ceiling} 款满分（${((ceiling / count) * 100).toFixed(1)}% 饱和），分不出高下`);
    }
    if (missing.length > 0) parts.push(`缺 ${missing.join('、')}`);
    return { source: item.source, coverage: `${count}/${boardCount}`, reason: parts.join('；') };
  });
}
