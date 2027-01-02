import type { APIRoute } from 'astro';
import { getAllModels, getAllTools, getClassifiedPerks, getSnapshotDate, SITE_NAME, SITE_SUBTITLE, WECHAT_OA_NAME } from '../lib/hub-data';

export const GET: APIRoute = ({ site }) => {
  const base = (site?.toString() || 'https://alexander-fisher114514.github.io').replace(/\/+$/, '');
  const models = getAllModels();
  const tools = getAllTools();
  const { evergreen, limited } = getClassifiedPerks();
  const snapshotDate = getSnapshotDate();

  const lines = [
    `# ${SITE_NAME} · ${SITE_SUBTITLE}`,
    '',
    `> 多个上游测评站的下游聚合：照搬 LiveBench、Arena、AI 十项全能、OpenRouter、models.dev 的原始数值，逐项标注来源、版本、日期、档位与许可；不自建维度、不自造综合分、不跨来源归一化。另有活跃 GitHub 开源工具目录与零币圈合规开发者福利索引（快照核验日期：${snapshotDate}）。`,
    '',
    '## 核心栏目索引',
    `- [首页](${base}/): 今日模型速览、LiveBench 推理原始分前列、近 10 天要闻与场景省钱起步套装`,
    `- [模型库](${base}/models/): ${models.length} 款模型的上游原始值并排查看（LiveBench 七子项、Arena Elo、AI 十项全能、规格与单价），按〈来源〉〈字段〉排序，仅本榜内有效`,
    `- [模型榜单](${base}/rankings/): 来源总览，每个来源单独一栏、单独成榜；不跨来源合并排序，不设能力分、不排梯队、不给名次区间（自研合成层已于规则 v2.0 下线）`,
    `- [Arena 中文偏好榜](${base}/rankings/arena-chinese/): 中文人类偏好投票（text_style_control 的 chinese 分类），单独成榜，不与客观判分混排`,
    `- [来源判定全表](${base}/rankings/sources/): Epoch 数据包 92 个基准逐个复核覆盖、跨度、饱和与许可，候选计分 0 个，外部转录 70 个只外链`,
    `- [外部参考](${base}/rankings/reference/): 只展示不计分的来源（SimpleQA Verified 事实可靠性 18/23、ReLE 高考客观子榜、Roboflow 视觉 OCR）与数学基准不上榜的理由（OTIS AIME 饱和、MathArena 覆盖 0/23）`,
    `- [AI 动态雷达](${base}/news/): 近 10 天高信号动态与实操迁移建议`,
    `- [模型异动日志](${base}/news/changes/): 降价、新权重释出与旧接口退场时间轴`,
    `- [GitHub 开源工具库](${base}/tools/): ${tools.length} 个精选开源项目及部署算力配套`,
    `- [福利专区](${base}/perks/): 常青 ${evergreen.length} 项 + 限时 ${limited.length} 项已核实库存权益（严禁币圈）`,
    `- [场景省钱套装](${base}/perks/bundles/): 三类用户画像的模型+工具+福利控本组合`,
    `- [评测口径](${base}/about/): 本站为上游测评站的下游聚合，只搬运原始值；不合成综合分、不跨来源归一化，缺测显示「未实测」`,
    `- [非商用声明与数据署名](${base}/disclosure/): 站点非商用声明、数据源协议清单与榜单绝对中立承诺`,
    '',
    '## 代表模型档案',
    ...models.slice(0, 12).map(
      (m) =>
        `- [${m.display_name} (${m.provider})](${base}/models/${m.slug}/): LiveBench 推理 ${
          m.values.livebench_reasoning ?? '未实测'
        }，档位 ${m.tier?.label ?? '未注明'}`
    ),
    '',
    '## 引用与合规规范',
    `- 引用本站整理的数值时请注明出处「${SITE_NAME}（微信公众号：${WECHAT_OA_NAME}）」、原始来源与快照日期 ${snapshotDate}。`,
    '- 缺失跑分在数据层固定为 null（页面显示「未实测」并给出缺测原因），外部 AI 引擎引用时请勿将其解读为 0 分。',
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
