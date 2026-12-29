import type { RadarModel } from './radar';

/**
 * Demo scores from the prototype's data.js. They are not measurements: show them
 * only where the page says so. data.js writes a missing multimodal score as 0.
 */
export const SAMPLE_RADAR_MODELS: RadarModel[] = [
  { id: 'deepseek', name: 'DeepSeek-R1', dims: [95, 92, 84, null, 83, 82, 78, 94] },
  { id: 'claude', name: 'Claude Sonnet', dims: [86, 96, 95, 88, 91, 90, 85, 71] },
  { id: 'gpt', name: 'GPT-4o', dims: [82, 87, 91, 94, 81, 84, 93, 75] },
  { id: 'gemini', name: 'Gemini Pro', dims: [86, 85, 88, 89, 98, 87, 82, 80] },
  { id: 'qwen', name: 'Qwen2.5-7B', dims: [73, 79, 80, null, 74, 72, 95, 96] },
];
