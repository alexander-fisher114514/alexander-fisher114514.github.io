/**
 * 8-dimension model radar: shared dimension order, fixed color slots and the
 * demo series used by /models/.
 *
 * The demo values are layout placeholders only. They are not measurements and
 * must not be presented as a ranking; replace them with source-stamped
 * benchmark rows before the component carries real model claims.
 */
export const RADAR_DIMENSIONS = [
  '推理',
  '代码',
  '数学',
  '多模态',
  '长文本',
  '指令遵循',
  '速度',
  '性价比',
] as const;

export type RadarDimension = (typeof RADAR_DIMENSIONS)[number];

/** 7D view drops 多模态 so text-only and multimodal models share an axis set. */
export const RADAR_DIMENSIONS_7D = RADAR_DIMENSIONS.filter(
  (dimension) => dimension !== '多模态'
);

/** Fixed, colorblind-safe series slots. Order is part of the contract. */
export const RADAR_SLOT_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed'] as const;

export type RadarModality = 'text' | 'multimodal';

export interface RadarModel {
  id: string;
  name: string;
  modality: RadarModality;
  /** 0-100 per dimension; null means "not measured" and is never plotted as 0. */
  values: Partial<Record<RadarDimension, number | null>>;
}

export const RADAR_DEMO_MODELS: RadarModel[] = [
  {
    id: 'demo-text-a',
    name: '示例 · 文本模型 A',
    modality: 'text',
    values: {
      推理: 82,
      代码: 88,
      数学: 74,
      多模态: null,
      长文本: 70,
      指令遵循: 84,
      速度: 68,
      性价比: 86,
    },
  },
  {
    id: 'demo-multimodal-b',
    name: '示例 · 多模态模型 B',
    modality: 'multimodal',
    values: {
      推理: 90,
      代码: 86,
      数学: 80,
      多模态: 84,
      长文本: 78,
      指令遵循: 88,
      速度: 52,
      性价比: 60,
    },
  },
  {
    id: 'demo-multimodal-c',
    name: '示例 · 多模态模型 C',
    modality: 'multimodal',
    values: {
      推理: 86,
      代码: 78,
      数学: 88,
      多模态: 92,
      长文本: null,
      指令遵循: 82,
      速度: 60,
      性价比: 68,
    },
  },
  {
    id: 'demo-text-d',
    name: '示例 · 文本模型 D',
    modality: 'text',
    values: {
      推理: 74,
      代码: 92,
      数学: 66,
      多模态: null,
      长文本: 88,
      指令遵循: 80,
      速度: 78,
      性价比: 74,
    },
  },
];

export const RADAR_DEMO_NOTE =
  '雷达为组件版式示意，分值为占位数据，不代表任何模型的实测结论或排名；接入实测后逐项标注来源与核验日期。';
