// Only public labels and registry keys belong in the repository.
export const partnerGroups = [
  {
    slug: 'aliyun', title: '阿里云百炼', host: 'www.aliyun.com',
    links: [{ key: 'aliyun_bailian', label: '阿里云百炼' }],
  },
  {
    slug: 'tencent', title: '腾讯云活动', host: 'curl.qcloud.com',
    links: [
      { key: 'tencent_hub', label: '推广大使合集' },
      { key: 'tencent_products', label: '热门云产品' },
      { key: 'tencent_deals', label: '云产品大促专区' },
    ],
  },
  {
    slug: 'tencent-compute', title: '计算与存储', host: 'curl.qcloud.com',
    links: [
      { key: 'tencent_lighthouse', label: '轻量应用服务器' },
      { key: 'tencent_cvm', label: 'CVM 云服务器' },
      { key: 'tencent_cos', label: 'COS 对象存储' },
    ],
  },
  {
    slug: 'tencent-apps', title: '开发与安全', host: 'curl.qcloud.com',
    links: [
      { key: 'tencent_cloudbase', label: '云开发' },
      { key: 'tencent_workbuddy', label: 'WorkBuddy' },
      { key: 'tencent_edgeone', label: 'EdgeOne 边缘安全加速' },
    ],
  },
];
