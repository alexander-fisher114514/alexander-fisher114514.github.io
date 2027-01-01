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

/** Texture content versions (sha256[:8]) matching `?v=` in each model3.json Textures[0]. */
export const LIVE2D_TEXTURE_VERSION: Record<string, string> = {
  'astra': 'f163047c',
  'claude-fable-5-2': 'b010942c',
  'claude-haiku-5-5': 'b9157a8a',
  'claude-mythos-5-2': '2c20c4b3',
  'claude-opus-5-5': '14cfa33a',
  'claude-sonnet-5-5': '7894e2a5',
  'claude-sonnet-5-6': 'ba5fde54',
  'ember': '807837e7',
  'ernie-5-5-flash': '3b870f39',
  'gemini': '97e7acd5',
  'gemini-4-argon': '075555a2',
  'gemini-4-carbon': '263bd065',
  'gemini-4-hydrogen': '24889141',
  'gemini-4-neon': 'f8328b53',
  'glm-5-4': '4a180d7a',
  'gpt-6-1-terra': '24aa258e',
  'gpt-6-2-astra': '8035fd21',
  'gpt-6-2-sol': 'faf21207',
  'grok-4-7': 'd5eeece6',
  'kimi-k3-1-pro': '896468a3',
  'kimi-k3-2-flash': 'ae2a7e6d',
  'mimo-v2-6-pro': '11d1974e',
  'minimax-m4': '6802772a',
  'mistral-large-4': '5164c807',
  'opus': 'ca9a3da5',
  'qwen': 'df291b48',
  'step-5': '7e3b0374',
  'tencent-hy4': '1365dcc0',
  'whale': '3bd7f2b7',
};

/** Public URL of the texture with its content-version query (matches model3.json + <link rel=preload>). */
export function getLive2dTextureHref(modelId: string): string {
  const v = LIVE2D_TEXTURE_VERSION[modelId];
  return v ? `/live2d/models/${modelId}/texture_00.webp?v=${v}` : `/live2d/models/${modelId}/texture_00.webp`;
}
