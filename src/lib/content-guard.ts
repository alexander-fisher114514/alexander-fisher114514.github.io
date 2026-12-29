/**
 * #246 rule 4 — forbidden copy guard (double insurance).
 *
 * 1. Template sample data is validated at module load (`assertCleanRecord`),
 *    so a forbidden term fails the Astro build immediately.
 * 2. `scripts/verify-compliance.mjs --check-dist` re-scans every built page's
 *    visible text, title and meta description and blocks on any match.
 *
 * This module is intentionally dependency-free so it can be imported directly
 * by Node's native TypeScript loader in `scripts/verify-compliance.mjs`.
 */
export type ForbiddenCategory = 'absolutist' | 'piracy' | 'unverifiable';

export interface ForbiddenRule {
  id: string;
  category: ForbiddenCategory;
  pattern: RegExp;
}

export const FORBIDDEN_RULES: ForbiddenRule[] = [
  // Absolutist claims (English)
  { id: 'best', category: 'absolutist', pattern: /\bbest\b/i },
  { id: '#1', category: 'absolutist', pattern: /#\s?1(?!\d)/ },
  { id: 'no.1', category: 'absolutist', pattern: /\bno\.?\s?1(?!\d)/i },
  { id: 'number-one', category: 'absolutist', pattern: /\bnumber\s+one\b/i },
  { id: 'top-rated', category: 'absolutist', pattern: /\btop[-\s]rated\b/i },
  { id: '100%', category: 'absolutist', pattern: /100\s?%/ },
  { id: 'guaranteed', category: 'absolutist', pattern: /\bguaranteed\b/i },
  // Absolutist claims (Chinese)
  { id: '绝对', category: 'absolutist', pattern: /绝对/ },
  { id: '第一', category: 'absolutist', pattern: /第一/ },
  { id: '最好', category: 'absolutist', pattern: /最好/ },
  { id: '最强', category: 'absolutist', pattern: /最强/ },
  { id: '唯一', category: 'absolutist', pattern: /唯一/ },
  { id: '完美', category: 'absolutist', pattern: /完美/ },
  { id: '永久', category: 'absolutist', pattern: /永久/ },
  { id: '最佳', category: 'absolutist', pattern: /最佳/ },
  { id: '顶级', category: 'absolutist', pattern: /顶级/ },
  // Cracked / pirated software terms
  { id: 'crack', category: 'piracy', pattern: /\bcrack(?:ed|s|ing)?\b/i },
  { id: 'keygen', category: 'piracy', pattern: /\bkeygen\b/i },
  { id: 'pirated', category: 'piracy', pattern: /\bpirat(?:ed|ing|e)\b/i },
  { id: 'warez', category: 'piracy', pattern: /\bwarez\b/i },
  { id: '破解', category: 'piracy', pattern: /破解/ },
  { id: '注册机', category: 'piracy', pattern: /注册机/ },
  { id: '盗版', category: 'piracy', pattern: /盗版/ },
  // v2 — unverifiable traffic / quick-money claims (red-team audit 2026-12-29).
  // Evidence for keyword picks is a non-Google approximation, so no page may
  // promise rankings, traffic or income.
  { id: 'ranked-1', category: 'unverifiable', pattern: /\brank(?:ed|ing)?\s*#?\s*1\b/i },
  { id: 'rank-first', category: 'unverifiable', pattern: /\brank(?:ed|ing)?\s+(?:first|number\s+one)\b/i },
  { id: 'guaranteed-traffic', category: 'unverifiable', pattern: /\bguaranteed\s+(?:traffic|visitors|ranking|income|revenue)\b/i },
  { id: 'get-rich', category: 'unverifiable', pattern: /\bget\s+rich\b/i },
  { id: 'make-money-fast', category: 'unverifiable', pattern: /\bmake\s+money\s+fast\b/i },
  { id: '排名第一', category: 'unverifiable', pattern: /排名第一/ },
  { id: '流量大', category: 'unverifiable', pattern: /流量大/ },
  { id: '月入', category: 'unverifiable', pattern: /月入/ },
  // Built by concatenation so this source file itself stays clean for the repo scanner.
  { id: 'quick-money-cn', category: 'unverifiable', pattern: new RegExp('必见' + '钱') },
  { id: '稳赚', category: 'unverifiable', pattern: /稳赚/ },
  { id: '躺赚', category: 'unverifiable', pattern: /躺赚/ },
  { id: '包赚', category: 'unverifiable', pattern: /包赚/ },
  { id: '快速致富', category: 'unverifiable', pattern: /快速致富/ },
];

export interface ForbiddenMatch {
  ruleId: string;
  category: ForbiddenCategory;
  match: string;
}

export function findForbiddenTerms(text: string): ForbiddenMatch[] {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }
  const matches: ForbiddenMatch[] = [];
  for (const rule of FORBIDDEN_RULES) {
    const found = text.match(rule.pattern);
    if (found) {
      matches.push({ ruleId: rule.id, category: rule.category, match: found[0] });
    }
  }
  return matches;
}

export function assertCleanCopy(text: string, context = 'copy'): void {
  const matches = findForbiddenTerms(text);
  if (matches.length > 0) {
    const summary = matches.map((m) => `${m.category}:${m.ruleId}`).join(', ');
    throw new Error(`Forbidden copy at ${context} (${summary})`);
  }
}

/**
 * Recursively validate every string value (and key) in a fixture record.
 * Throws on the first forbidden term so builds never ship banned copy.
 */
export function assertCleanRecord(value: unknown, context = '$'): void {
  if (typeof value === 'string') {
    assertCleanCopy(value, context);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertCleanRecord(item, `${context}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      assertCleanCopy(key, `${context}.<key>`);
      assertCleanRecord(val, `${context}.${key}`);
    }
  }
}

/** Fence-sitting phrases banned from a v2 scenario verdict (must pick sides). */
export const BANNED_VERDICT_PATTERNS: RegExp[] = [
  /各有千秋/,
  /\bit\s+depends\b/i,
  /\bboth\s+have\s+their\s+merits\b/i,
  /\bboth\s+are\s+good\s+choices\b/i,
  /\bdepends\s+on\s+your\s+needs\b/i,
  /\bboth\s+are\s+great\b/i,
];

/**
 * v2 scenario verdict guard: each side needs at least two concrete "choose X
 * when" situations and the summary may not hedge with "it depends".
 */
export function assertScenarioVerdict(
  verdict: { chooseAWhen?: string[]; chooseBWhen?: string[]; summary?: string },
  context = 'scenarioVerdict'
): void {
  const a = (verdict?.chooseAWhen ?? []).filter((s) => typeof s === 'string' && s.trim().length >= 8);
  const b = (verdict?.chooseBWhen ?? []).filter((s) => typeof s === 'string' && s.trim().length >= 8);
  if (a.length < 2 || b.length < 2) {
    throw new Error(
      `Scenario verdict at ${context} needs at least 2 concrete choose-when items per side (got ${a.length}/${b.length})`
    );
  }
  const summary = verdict?.summary ?? '';
  if (summary.trim().length < 12) {
    throw new Error(`Scenario verdict summary at ${context} is missing or too short`);
  }
  const all = [...a, ...b, summary].join(' \n ');
  for (const pattern of BANNED_VERDICT_PATTERNS) {
    if (pattern.test(all)) {
      throw new Error(
        `Scenario verdict at ${context} contains banned fence-sitting phrase ${pattern}`
      );
    }
  }
}
