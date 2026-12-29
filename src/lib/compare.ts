/**
 * #246 Template A — canonical alphabetical compare slugs.
 *
 * `/compare/a-vs-b` is the only canonical path. Tool tokens are compared
 * lexicographically so `/compare/b-vs-a` always resolves to the alphabetical
 * order and receives a 301 redirect (static redirect page + `_redirects`
 * manifest generated at build time).
 *
 * Dependency-free so Node can import it directly in the compliance suite.
 */
export function slugifyToolName(name: string): string {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function canonicalCompareSlug(toolA: string, toolB: string): string {
  const a = slugifyToolName(toolA);
  const b = slugifyToolName(toolB);
  if (!a || !b) {
    throw new Error('Compare tools must have non-empty names');
  }
  if (a === b) {
    throw new Error(`Compare tools must differ: ${a}`);
  }
  return a <= b ? `${a}-vs-${b}` : `${b}-vs-${a}`;
}

export interface ParsedCompareSlug {
  a: string;
  b: string;
  canonical: boolean;
  canonicalSlug: string;
  isReversed: boolean;
}

export function parseCompareSlug(slug: string): ParsedCompareSlug {
  const parts = String(slug).split('-vs-');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error(`Invalid compare slug: ${slug}`);
  }
  const [a, b] = parts;
  if (!/^[a-z0-9-]+$/.test(a) || !/^[a-z0-9-]+$/.test(b)) {
    throw new Error(`Invalid compare slug tokens: ${slug}`);
  }
  const canonical = a <= b;
  return {
    a,
    b,
    canonical,
    canonicalSlug: canonical ? `${a}-vs-${b}` : `${b}-vs-${a}`,
    isReversed: !canonical,
  };
}

export function isCanonicalCompareSlug(slug: string): boolean {
  try {
    return parseCompareSlug(slug).canonical;
  } catch {
    return false;
  }
}

export function reverseCompareSlug(slug: string): string {
  const parsed = parseCompareSlug(slug);
  return `${parsed.b}-vs-${parsed.a}`;
}
