/** Radar geometry, ported from mcRadar() in the 黑白远峰 prototype's models.js. */
export const RADAR_AXES = [
  '逻辑推理',
  '代码',
  'Arena 偏好',
  '多模态',
  'Agent 长任务',
  '速度',
  '性价比',
] as const;

/** Radar axis position -> index into DIMENSION_KEYS (data/models dimension order). */
export const RADAR_AXIS_DIM_INDEX = [0, 1, 2, 3, 4, 5, 6];

/** DIMENSION_KEYS index of the multimodal dimension. */
export const MULTIMODAL_DIM_INDEX = 3;

/** Position of the multimodal axis inside RADAR_AXES. */
export const MULTIMODAL_AXIS = RADAR_AXIS_DIM_INDEX.indexOf(MULTIMODAL_DIM_INDEX);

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
  /** True for a pending axis: no vertex is drawn at all, the outline breaks here. */
  pending: boolean;
  point: Point | null;
}

/**
 * Outline of one model over the given axes. A null (待测) dimension gets no
 * vertex, so the outline is drawn as one or more open polylines that break at
 * every missing axis — a missing score is never plotted at the center, and the
 * data layer keeps null. `closed` is true only when every axis is measured, in
 * which case the single run may be filled as a polygon.
 */
export function radarShape(dims: (number | null)[], axes: number[]) {
  const vertices: RadarVertex[] = axes.map((axis, position) => {
    const raw = dims[RADAR_AXIS_DIM_INDEX[axis]];
    const pending = !(typeof raw === 'number' && Number.isFinite(raw));
    const value = pending ? null : (raw as number);
    return {
      axis,
      position,
      value,
      pending,
      point: value === null ? null : valuePoint(position, axes.length, value),
    };
  });

  const measured = vertices.filter((v) => !v.pending);
  const missing = vertices.filter((v) => v.pending).map(({ axis, position }) => ({ axis, position }));
  const closed = measured.length === vertices.length && vertices.length > 0;

  // Start right after a missing axis so runs never wrap across the gap.
  const startOffset = missing.length ? vertices.findIndex((v) => v.pending) + 1 : 0;
  const ordered = [...vertices.slice(startOffset), ...vertices.slice(0, startOffset)];

  const runs: Point[][] = [];
  let current: Point[] = [];
  for (const vertex of ordered) {
    if (vertex.point) {
      current.push(vertex.point);
    } else if (current.length) {
      runs.push(current);
      current = [];
    }
  }
  if (current.length) runs.push(current);

  return { vertices, runs, closed, missing };
}

/** True when a text-only model is compared with a multimodal one. */
export function mixesModalities(models: RadarModel[]): boolean {
  return (
    models.some((m) => m.dims[MULTIMODAL_DIM_INDEX] === null) &&
    models.some((m) => m.dims[MULTIMODAL_DIM_INDEX] !== null)
  );
}
