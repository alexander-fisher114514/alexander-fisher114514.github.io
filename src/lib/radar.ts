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

export interface RadarVertex {
  axis: number;
  position: number;
  /** Measured 0-100 value, or null when this axis is still pending (未测). */
  value: number | null;
  /** True for a pending axis: drawn at the geometric center (radius 0) only. */
  pending: boolean;
  point: Point;
}

/**
 * Outline of one model over the given axes. Every axis keeps a vertex so the
 * polygon connects cleanly: a null (待测) dimension is plotted at the geometric
 * center (radius 0) and flagged `pending`, so labels and tooltips can say
 * 「待测」 instead of implying a measured 0. The data layer keeps null.
 */
export function radarShape(dims: (number | null)[], axes: number[]) {
  const vertices: RadarVertex[] = axes.map((axis, position) => {
    const raw = dims[axis];
    const pending = !(typeof raw === 'number' && Number.isFinite(raw));
    const value = pending ? null : (raw as number);
    return {
      axis,
      position,
      value,
      pending,
      point: valuePoint(position, axes.length, value ?? 0),
    };
  });
  const edges = vertices.map((from, i) => {
    const to = vertices[(i + 1) % vertices.length];
    return { from: from.point, to: to.point };
  });
  const missing = vertices.filter((v) => v.pending).map(({ axis, position }) => ({ axis, position }));
  return { vertices, edges, missing };
}

/** True when a text-only model is compared with a multimodal one. */
export function mixesModalities(models: RadarModel[]): boolean {
  return (
    models.some((m) => m.dims[MULTIMODAL_AXIS] === null) &&
    models.some((m) => m.dims[MULTIMODAL_AXIS] !== null)
  );
}
