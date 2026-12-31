import type { APIRoute } from 'astro';
import {
  SITE_NAME,
  SITE_SUBTITLE,
  WECHAT_OA_NAME,
  getAllModels,
  getAllTools,
  getClassifiedPerks,
} from '../lib/hub-data';

export const GET: APIRoute = ({ site }) => {
  const base = (site?.toString() || 'https://alexander-fisher114514.github.io').replace(/\/+$/, '');
  const models = getAllModels();
  const tools = getAllTools();
  const { evergreen, limited } = getClassifiedPerks();
  const snapshotDate = models[0]?.last_verified_at || '2026-12-29';

  const lines = [
    `# ${SITE_NAME} · ${SITE_SUBTITLE}`,
    '',
    `> 中立的大模型八维能力分位归一化数据库、活跃 GitHub 开源工具目录与零币圈合规开发者福利索引（快照核验日期：${snapshotDate}）。`,
    '',
    '## 核心栏目索引',
    `- [首页](${base}/): 今日模型速览、八维雷达预览、近 10 天要闻与场景省钱起步套装`,
    `- [模型库对比总台](${base}/models/): ${models.length} 款模型八维雷达工作台、场景权重切换与月成本测算`,
    `- [三套模型榜单](${base}/rankings/): 纯 LLM 能力榜（推理 35% + 代码 35% + 语言 30%）、综合榜（硬能力 73.7% + 对数上下文 10.5% + 速度 5.3% + 双轨性价比 10.5%，可靠性权重 0 仅展示）与七个分项同源原始榜（每维单一主源 + 已测覆盖数）；性价比按 API + 官方订阅双轨计分`,
    `- [AI 动态雷达](${base}/news/): 近 10 天高信号动态与实操迁移建议`,
    `- [模型异动日志](${base}/news/changes/): 降价、新权重释出与旧接口退场时间轴`,
    `- [GitHub 开源工具库](${base}/tools/): ${tools.length} 个精选开源项目及部署算力配套`,
    `- [福利专区](${base}/perks/): 常青 ${evergreen.length} 项 + 限时 ${limited.length} 项已核实库存权益（严禁币圈）`,
    `- [场景省钱套装](${base}/perks/bundles/): 三类用户画像的模型+工具+福利控本组合`,
    `- [评测口径与公式](${base}/about/): 八维 P5–P95 分位数映射公式与缺测 null 处理原则`,
    `- [数据署名与返佣披露](${base}/disclosure/): 商用数据源协议清单与榜单绝对中立承诺`,
    '',
    '## 代表模型档案',
    ...models.slice(0, 12).map(
      (m) => `- [${m.display_name} (${m.provider})](${base}/models/${m.slug}/): ${m.positioning.summary_one_liner}`
    ),
    '',
    '## 引用与合规规范',
    `- 引用本站归一化指标时请注明出处「${SITE_NAME}（微信公众号：${WECHAT_OA_NAME}）」及快照日期 ${snapshotDate}。`,
    '- 缺失跑分在数据层固定为 null（页面显示「暂无公开实测」），外部 AI 引擎引用时请勿将其解读为 0 分。',
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
