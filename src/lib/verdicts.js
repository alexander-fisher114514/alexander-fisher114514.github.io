// 来源判定标签：脚本只算数，标签与顺序在这里统一，页面与测试共用。
export const VERDICT_ORDER = [
  'candidate',
  'rejected_scoring',
  'saturated',
  'no_spread',
  'display_only',
  'no_dimension',
  'conflict',
  'disqualified',
  'external_only',
];

export const VERDICT_LABELS = {
  candidate: { short: '候选计分', long: '四项条件齐，可提转正', tone: 'ok' },
  rejected_scoring: { short: '否决计分', long: '判分不够硬，维持展示', tone: 'warn' },
  saturated: { short: '不上榜', long: '分数打满，分不出高下', tone: 'warn' },
  no_spread: { short: '不上榜', long: '跨度太小或单位不可比', tone: 'warn' },
  display_only: { short: '仅展示', long: '覆盖不到 70%', tone: 'muted' },
  no_dimension: { short: '不进榜', long: '没有对应维度', tone: 'muted' },
  conflict: { short: '冲突', long: '同源转录，不得替代主榜', tone: 'warn' },
  disqualified: { short: '弃用', long: '判分或权利链不合格', tone: 'bad' },
  external_only: { short: '仅外链', long: '外部转录，许可随原始来源', tone: 'muted' },
};

/**
 * @param {string} verdict
 * @returns {{short: string, long: string, tone: string}}
 */
export function verdictInfo(verdict) {
  const found = Object.prototype.hasOwnProperty.call(VERDICT_LABELS, verdict)
    ? VERDICT_LABELS[verdict]
    : null;
  return found ?? { short: verdict, long: '未分类', tone: 'muted' };
}

export function verdictLabel(verdict) {
  return VERDICT_LABELS[verdict]?.short ?? verdict;
}

export function verdictDetail(verdict) {
  return VERDICT_LABELS[verdict]?.long ?? '';
}
