/** Radar geometry, ported from mcRadar() in the 黑白远峰 prototype's models.js. */
export const RADAR_AXES = ['逻辑推理', '代码工具', '语言指令', '多模态', '有效上下文', '可靠性', '响应速度', '性价比'] as const;
export const MULTIMODAL_AXIS = 3;
export const MAX_RADAR_MODELS = 4;

export interface RadarModel {
  id: string;
  name: string;
  /** 0-100 in RADAR_AXES order; null means no data. */
  dims: (number | null)[];
}

export type Point = [number, number];

const CENTER_X = 210;
const CENTER_Y = 170;
const UNIT = 1.33;

export function radarPoint(index: number, count: number, radius: number): Point {
  const angle = (index * 2 * Math.PI) / count;
  return [
    Number((CENTER_X + Math.sin(angle) * radius).toFixed(2)),
    Number((CENTER_Y - Math.cos(angle) * radius).toFixed(2)),
  ];
}

export const valuePoint = (index: number, count: number, value: number): Point =>
  radarPoint(index, count, Math.min(value, 100) * UNIT);

export function axisIndexes(withMultimodal: boolean): number[] {
  return RADAR_AXES.map((_, i) => i).filter((i) => withMultimodal || i !== MULTIMODAL_AXIS);
}

/**
 * Outline of one model over the given axes. Missing axes get no vertex; the edge
 * that bridges them is flagged `skipped` so it can be drawn dashed.
 */
export function radarShape(dims: (number | null)[], axes: number[]) {
  const vertices = axes.flatMap((axis, position) => {
    const value = dims[axis];
    return value === null ? [] : [{ axis, position, value, point: valuePoint(position, axes.length, value) }];
  });
  const edges = vertices.map((from, i) => {
    const to = vertices[(i + 1) % vertices.length];
    return { from: from.point, to: to.point, skipped: to.position !== (from.position + 1) % axes.length };
  });
  const missing = axes.flatMap((axis, position) => (dims[axis] === null ? [{ axis, position }] : []));
  return { vertices, edges, missing };
}

/** True when a text-only model is compared with a multimodal one. */
export function mixesModalities(models: RadarModel[]): boolean {
  return (
    models.some((m) => m.dims[MULTIMODAL_AXIS] === null) &&
    models.some((m) => m.dims[MULTIMODAL_AXIS] !== null)
  );
}
