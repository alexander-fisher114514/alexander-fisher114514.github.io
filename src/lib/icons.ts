/**
 * SVG icon paths, brand mark, vendor logos, tool emblems, and 1:1 geometric avatar placeholder
 * aligned with the 黑白远峰 (Distant Peaks) monochrome high-contrast design system.
 */

export const ICON_PATHS: Record<string, string> = {
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  left: 'M21 12H3m7 7-7-7 7-7',
  right: 'm9 5 7 7-7 7',
  up: 'M5 19 19 5M5 5h14v14',
  down: 'M12 4v16m-6-6 6 6 6-6',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2.2 5.3L21 21',
  check: 'm4 12 5 5L20 6',
  menu: 'M3 7h18M3 16h18',
  close: 'm5 5 14 14M5 19 19 5',
  copy: 'M9 9h12v12H9zM4 15H3V3h12v2',
  plus: 'M4 12h16m-8-8v16',
  download: 'M4 16v5h16v-5M12 3v13m-5-5 5 5 5-5',
  star: 'm12 2 3.1 6.5 7.1 1-5.1 5 .9 7-6-3.3-6 3.3.9-7-5.1-5 7.1-1Z',
  github:
    'M9 21v-3c0-1 .2-1.5.6-2-3.1-.4-6.1-1.4-6.1-6.8 0-1.4.5-2.6 1.4-3.4-.3-.7-.6-2.2.2-3.7 0 0 1.2-.5 4.1 1.3a15 15 0 0 1 5.6 0C17.7 1.6 19 2 19 2c.7 1.6.4 3 .2 3.8.8.8 1.3 2 1.3 3.4 0 5.4-3 6.4-6.1 6.8.4.5.6 1.2.6 2v3M9 19c-6 2-4-3-7-3',
  gift: 'M3 8h18v5H3zM5 13v8h14v-8M12 8v13m0-13C1 8 5-4 12 8c7-12 11 0 0 0Z',
  box: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M8 5l8 5',
  bolt: 'M14 2 4 14h7l-1 8 10-12h-7z',
  code: 'm7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6v6l4 2',
  shield: 'm12 2 8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6',
  filter: 'M3 6h18M6 12h12M9 18h6',
  bookmark: 'M5 3h14v18l-7-5-7 5z',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q8 10 0 20-8-10 0-20',
  book: 'M3 4q6-2 9 1 3-3 9-1v16q-6-2-9 1-3-3-9-1zM12 5v16',
  cpu: 'M5 5h14v14H5ZM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  layers: 'm2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  mail: 'M3 4h18v16H3zM3 5l9 8 9-8',
  radar: 'M12 2A10 10 0 1 0 22 12M12 7a5 5 0 1 0 5 5m-5 0L21 3',
  home: 'm3 10 9-8 9 8v11h-6v-7H9v7H3Z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  rss: 'M4 4a16 16 0 0 1 16 16M4 11a9 9 0 0 1 9 9M4 18a1 1 0 1 1 0 2 1 1 0 1 1 0-2',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-10v5m0-8h.01',
};

export function svgIcon(name: string, size = 18, className = ''): string {
  const d = ICON_PATHS[name] || ICON_PATHS.arrow;
  return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
}

/** 黑白远峰标志性三峰几何站标 */
export function brandMarkSvg(size = 32): string {
  return `<svg class="xt-brand-mark" width="${size}" height="${size}" fill="currentColor" viewBox="0 0 36 36" aria-hidden="true"><path d="M0 28 13 6h6L6 28zm9 0L22 6h6L15 28zm9 0 9-15 9 15z"/></svg>`;
}

/** Vendor logo HTML (uses bundled SVG assets for core 5 + crisp geometric monograms for other providers) */
export function vendorLogoHtml(provider: string, size = 28): string {
  const p = provider.toLowerCase();
  if (p.includes('deepseek')) {
    return `<img class="model-logo" width="${size}" height="${size}" src="/assets/deepseek-color.svg" alt="" loading="lazy" />`;
  }
  if (p.includes('anthropic')) {
    return `<img class="model-logo" width="${size}" height="${size}" src="/assets/claude-color.svg" alt="" loading="lazy" />`;
  }
  if (p.includes('openai')) {
    return `<img class="model-logo mark-gpt" width="${size}" height="${size}" src="/assets/openai.svg" alt="" loading="lazy" />`;
  }
  if (p.includes('google')) {
    return `<img class="model-logo" width="${size}" height="${size}" src="/assets/gemini-color.svg" alt="" loading="lazy" />`;
  }
  if (p.includes('alibaba') || p.includes('qwen')) {
    return `<img class="model-logo" width="${size}" height="${size}" src="/assets/qwen-color.svg" alt="" loading="lazy" />`;
  }

  const glyphs: Record<string, [string, string, string]> = {
    'moonshot ai': ['#141b24', '#8bb9ff', '<circle cx="18" cy="18" r="10" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="22" cy="14" r="3" fill="currentColor"/>'],
    'z.ai': ['#18201b', '#50e0bd', '<path d="M10 11h16L10 25h16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'],
    minimax: ['#231715', '#ff926b', '<path d="M8 24V12l5 7 5-7 5 7 5-7v12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'],
    tencent: ['#131d29', '#7ab8ff', '<path d="M18 7 28 18 18 29 8 18Z" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="18" cy="18" r="3.2" fill="currentColor"/>'],
    baidu: ['#171c26', '#9cc2ff', '<rect x="9" y="9" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="M14 15h8M14 21h8" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>'],
    xiaomi: ['#241912', '#ffb07a', '<rect x="8" y="8" width="20" height="20" rx="5" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="M13 22v-8h5a2 2 0 0 1 2 2v6m-3.5-5v5M23 14v8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>'],
    mistral: ['#241c11', '#ffda71', '<path d="M9 10h4v4H9zm14 0h4v4h-4zM9 16h18v4H9zm0 6h5v4H9zm13 0h5v4h-5z" fill="currentColor"/>'],
    meta: ['#131d28', '#8bb9ff', '<path d="M8 20c0-4 2.5-7 5.2-7 2.4 0 3.8 2 4.8 4 1-2 2.4-4 4.8-4 2.7 0 5.2 3 5.2 7 0 2.8-1.5 4.5-3.4 4.5-2 0-3.6-1.8-6.6-6.5-3 4.7-4.6 6.5-6.6 6.5C9.5 24.5 8 22.8 8 20Z" fill="none" stroke="currentColor" stroke-width="2.3"/>'],
    stepfun: ['#16211e', '#50e0bd', '<path d="M10 24h5v-5h5v-5h6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'],
    xai: ['#1a1a1a', '#fafafa', '<path d="M10 10 26 26M24 10 10 26" stroke="currentColor" stroke-width="2.7" stroke-linecap="round"/>'],
  };

  const entry = glyphs[p] || ['#1c1c1c', '#e5e5e5', `<text x="18" y="22.5" text-anchor="middle" font-size="13" font-weight="700" font-family="monospace" fill="currentColor">${provider.slice(0, 2).toUpperCase()}</text>`];
  return `<svg class="model-logo model-logo-svg" width="${size}" height="${size}" viewBox="0 0 36 36" style="color:${entry[1]}" aria-hidden="true"><rect width="36" height="36" rx="8" fill="${entry[0]}" stroke="#2d2d2d" stroke-width="1"/>${entry[2]}</svg>`;
}

const TOOL_EMBLEMS: Record<string, [string, string]> = {
  'cherry-studio': ['#fff0f1', '<path d="M11 22Q17 16 18 7Q27 13 24 24" fill="none" stroke="#2e6946" stroke-width="2.3"/><path d="M17 9Q7 12 5 4Q18 2 17 9" fill="#51bf73"/><circle cx="11" cy="23" r="7.2" fill="#f33e58"/><circle cx="24" cy="25" r="7" fill="#d92349"/><path d="M7 22q0-2 3-3M21 23q1-2 3-2" fill="none" stroke="white" stroke-width="2" stroke-linecap="round"/>'],
  dify: ['#2264fb', '<path d="M4 10c7 5 15 1 20 5l6-2-4 5 5 3-7 1c-9 11-17-1-20-12" fill="white"/><path d="M10 6q12 1 13 7-8-1-13-7M7 19l11 3-9 5q3-5-2-8" fill="#badcff"/><circle cx="21" cy="17" r="1.3" fill="#305bd4"/>'],
  ollama: ['#ffffff', '<path d="M9 16Q3 3 10 4q3 1 3 7 5-3 10 0 0-6 3-7 7-1 1 12 6 5 1 12-10 8-20 0-5-7 1-12ZM11 25q1-5 7-5t7 5q0 5-7 6-7-1-7-6M16 24h4m-2 0v3" stroke="#151719" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" fill="none"/><g fill="#151719"><circle cx="12" cy="18" r="1.5"/><circle cx="24" cy="18" r="1.5"/></g>'],
  vllm: ['#f0f8ff', '<path d="M4 5h9v14l-9 10" fill="#ffb621"/><path d="M12 32V20L28 5h6L16 32" fill="#27a9de"/><path d="M16 15V5h9" fill="#45c8ed"/>'],
  'open-webui': ['#141416', '<circle cx="12" cy="18" r="7.3" fill="none" stroke="white" stroke-width="3.8"/><path d="M24 11h5v14h-5z" fill="white"/>'],
  continue: ['#18181b', '<path d="M7 9h14l8 9-8 9H7l9-9Z" fill="#d6ff8b"/>'],
  cline: ['#161a22', '<rect x="7" y="8" width="22" height="20" rx="5" fill="none" stroke="#8bb9ff" stroke-width="2.6"/><circle cx="14" cy="18" r="2.2" fill="#ffffff"/><circle cx="22" cy="18" r="2.2" fill="#ffffff"/>'],
  litellm: ['#141926', '<path d="M21 3 7 21h9l-1 12 14-20H19Z" fill="#e6edff"/>'],
  mineru: ['#dce6ff', '<path d="m5 25 4-15 9 12 9-12 4 15" stroke="#1649dc" stroke-width="4.6" fill="none" stroke-linejoin="round"/>'],
  n8n: ['#fff0f5', '<g fill="none" stroke="#e34564" stroke-width="2.7"><path d="M9 21h4m6-1c5-1 2-8 7-8M19 22c5 0 3 5 7 5"/><circle cx="6" cy="21" r="3"/><circle cx="16" cy="21" r="3"/><circle cx="29" cy="12" r="3"/><circle cx="29" cy="27" r="3"/></g>'],
  langfuse: ['#18181b', '<g stroke-linecap="round" stroke-width="3.7"><path d="m8 13 10-6 10 6" stroke="#4e95ff"/><path d="m8 21 10-6 10 6" stroke="#ff9b57"/><path d="m8 29 10-6 10 6" stroke="white"/></g>'],
  comfyui: ['#1934f0', '<path d="M27 11Q25 7 18 7a11 11 0 0 0 0 22q7 0 9-4" fill="none" stroke="white" stroke-width="4.8"/><circle cx="21" cy="18" r="4.8" fill="white"/>'],
  lobechat: ['#1e222a', '<path d="M6 12Q18 3 30 12v9q-2 7-12 7l-6 4v-5q-8-1-6-15" fill="#fafafa"/><path d="M11 15h14M13 20h10" stroke="#101010" stroke-width="2.8" stroke-linecap="round"/>'],
  promptfoo: ['#1d1914', '<path d="M9 25V11h18l-4 7 4 7H9Z" fill="none" stroke="#ffda71" stroke-width="2.4" stroke-linejoin="round"/><circle cx="15" cy="18" r="2" fill="#ffffff"/>'],
  markitdown: ['#172026', '<path d="M8 12h20v12H8z" fill="none" stroke="#50e0bd" stroke-width="2.2"/><path d="M11 21v-6l3 3 3-3v6m6-6v6m-2.5-2.5L23 21l2.5-2.5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'],
};

export function toolLogoHtml(slug: string, size = 44): string {
  const [bg, art] = TOOL_EMBLEMS[slug] || TOOL_EMBLEMS['open-webui'];
  return `<svg class="lib-logo" width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="8" fill="${bg}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>${art}</svg>`;
}
