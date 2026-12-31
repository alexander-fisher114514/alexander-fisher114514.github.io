/**
 * 6 real Live2D `<llm-live2d>` characters → Triss-Tools model detail slugs.
 *
 * Character ids come from the OpenHands `llm-live2d` component
 * (`live2d/web/models/index.json` roster names), not guessed from the id:
 *   whale  → 鲸鲸 DeepSeek         → DeepSeek V4.1 Flash 1214
 *   astra  → GPT-6.3 Astra          → GPT-6.3 Astra
 *   gemini → 氦猫 Gemini Helium     → Gemini Helium (NOT Gemini 4 Carbon)
 *   opus   → Claude Opus 5.6        → Claude Opus 5.6
 *   qwen   → 千问 Qwen               → Qwen4 Max
 *   ember  → Muse Ember             → Muse Ember 1.1
 *
 * Every other model page keeps the existing 1:1 crest / image avatar slot.
 */
export const LIVE2D_MODEL_BY_SLUG: Record<string, string> = {
  'deepseek-deepseek-v4-1-flash-1214': 'whale',
  'openai-gpt-6-3-astra': 'astra',
  'google-gemini-helium': 'gemini',
  'anthropic-claude-opus-5-6': 'opus',
  'qwen-qwen4-max': 'qwen',
  'meta-muse-ember-1-1': 'ember',
};

export function getLive2dModel(slug: string): string | null {
  return LIVE2D_MODEL_BY_SLUG[slug] ?? null;
}
