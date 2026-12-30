import fs from 'node:fs';
import { assertAffiliateRef, type AffiliateRef } from './contracts';
import { partnerGroups } from './partner-groups';

export interface ExternalAffiliateEntry {
  enabled?: boolean;
  href?: string;
  rel?: string;
  disclosure_label?: string;
}

interface ExternalAffiliateRegistry {
  entries?: Record<string, ExternalAffiliateEntry>;
}

export interface ResolvedAffiliateSlot {
  state: 'none' | 'placeholder' | 'bound';
  configKey: string | null;
  href: string | null;
  rel: string;
  disclosureLabel: string;
}

const DEFAULT_REL = 'sponsored nofollow noopener noreferrer';

let cachedRegistry: ExternalAffiliateRegistry | null | undefined;

function loadExternalRegistry(): ExternalAffiliateRegistry | null {
  if (cachedRegistry !== undefined) {
    return cachedRegistry;
  }
  const configPath = process.env.AFFILIATE_CONFIG_PATH?.trim();
  if (!configPath) {
    cachedRegistry = null;
    return null;
  }
  if (!fs.existsSync(configPath)) {
    cachedRegistry = null;
    return null;
  }
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw) as ExternalAffiliateRegistry;
  cachedRegistry = parsed && typeof parsed === 'object' ? parsed : null;
  return cachedRegistry;
}

function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.startsWith('https://')) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function getPartnerGroups() {
  return partnerGroups.map((group) => ({
    ...group,
    links: group.links.filter(({ key }) => {
      const { href } = resolveAffiliateSlot(key);
      if (!href) return false;
      const url = new URL(href);
      if (url.host !== group.host || url.username || url.password) {
        throw new Error(`Unexpected partner destination for ${key}`);
      }
      return true;
    }),
  })).filter((group) => group.links.length > 0);
}

/**
 * Resolve an affiliate slot strictly from `affiliate_ref: config_key | null`.
 * Never hardcodes plaintext URLs; when no external registry binds the key,
 * degrades cleanly to a deterministic placeholder slot.
 */
export function resolveAffiliateSlot(
  affiliateRef: AffiliateRef,
  context = 'AffiliateSlot'
): ResolvedAffiliateSlot {
  const safeRef = assertAffiliateRef(affiliateRef, context);

  if (safeRef === null) {
    return {
      state: 'none',
      configKey: null,
      href: null,
      rel: DEFAULT_REL,
      disclosureLabel: '中性收录 · 未绑定合作链接',
    };
  }

  const registry = loadExternalRegistry();
  const entry = registry?.entries?.[safeRef];

  if (entry?.enabled === true && isSafeHttpsUrl(entry.href)) {
    return {
      state: 'bound',
      configKey: safeRef,
      href: entry.href,
      rel: entry.rel || DEFAULT_REL,
      disclosureLabel: entry.disclosure_label || '合作推广链接 · 不影响编辑独立性',
    };
  }

  return {
    state: 'placeholder',
    configKey: safeRef,
    href: null,
    rel: DEFAULT_REL,
    disclosureLabel: entry?.disclosure_label || '推广位筹备中 · 尚未绑定合作链接',
  };
}
