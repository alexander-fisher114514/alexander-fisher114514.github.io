/**
 * 29 real Live2D characters (`llm-live2d` bundle from `l2d_work@b587452`)
 * → Triss-Tools model detail slugs.
 *
 * 6 flagship (rigged, layered) characters:
 *   whale  → 鲸鲸 DeepSeek         → DeepSeek V4.1 Flash 1214
 *   astra  → GPT-6.3 Astra          → GPT-6.3 Astra
 *   gemini → 氦猫 Gemini Helium     → Gemini Helium (NOT Gemini 4 Carbon)
 *   opus   → Claude Opus 5.6        → Claude Opus 5.6
 *   qwen   → 千问 Qwen               → Qwen4 Max
 *   ember  → Muse Ember             → Muse Ember 1.1
 *
 * 23 simplified single-picture cards use their own `l2d_work` character id:
 */
export const LIVE2D_MODEL_BY_SLUG: Record<string, string> = {
  // Flagship (6)
  'deepseek-deepseek-v4-1-flash-1214': 'whale',
  'openai-gpt-6-3-astra': 'astra',
  'google-gemini-helium': 'gemini',
  'anthropic-claude-opus-5-6': 'opus',
  'qwen-qwen4-max': 'qwen',
  'meta-muse-ember-1-1': 'ember',
  // Simplified cards (23)
  'anthropic-claude-fable-5-2': 'claude-fable-5-2',
  'anthropic-claude-haiku-5-5': 'claude-haiku-5-5',
  'anthropic-claude-mythos-5-2': 'claude-mythos-5-2',
  'anthropic-claude-opus-5-5': 'claude-opus-5-5',
  'anthropic-claude-sonnet-5-5': 'claude-sonnet-5-5',
  'anthropic-claude-sonnet-5-6': 'claude-sonnet-5-6',
  'baidu-ernie-5-5-flash-preview': 'ernie-5-5-flash',
  'google-gemini-4-argon': 'gemini-4-argon',
  'google-gemini-4-carbon': 'gemini-4-carbon',
  'google-gemini-4-hydrogen': 'gemini-4-hydrogen',
  'google-gemini-4-neon': 'gemini-4-neon',
  'minimax-minimax-m4': 'minimax-m4',
  'mistralai-mistral-large-4-0': 'mistral-large-4',
  'moonshotai-kimi-k3-1-pro': 'kimi-k3-1-pro',
  'moonshotai-kimi-k3-2-flash': 'kimi-k3-2-flash',
  'openai-gpt-6-1-terra': 'gpt-6-1-terra',
  'openai-gpt-6-2-astra': 'gpt-6-2-astra',
  'openai-gpt-6-2-sol': 'gpt-6-2-sol',
  'stepfun-step-5': 'step-5',
  'tencent-hy4': 'tencent-hy4',
  'x-ai-grok-4-7': 'grok-4-7',
  'xiaomi-mimo-v2-6-pro': 'mimo-v2-6-pro',
  'z-ai-glm-5-4': 'glm-5-4',
};

export function getLive2dModel(slug: string): string | null {
  return LIVE2D_MODEL_BY_SLUG[slug] ?? null;
}
