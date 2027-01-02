// Epoch 数据包按 model_group 对齐站内模型（规则 v2.2 第 1、2 条）。
// 站内显示名只用于展示，不参与匹配：显示名撞不上带 -oss 的 slug 就是 Mistral Large 4 漏测的原因。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export const EFFORTS = new Set(['max', 'xhigh', 'high', 'medium', 'low', 'none', 'unknown']);

export const normalizeGroup = (name) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/[.\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

export const effortOf = (modelVersion) => {
  const hit = /_([a-z0-9]+)$/.exec(String(modelVersion ?? ''));
  return hit && EFFORTS.has(hit[1]) ? hit[1] : null;
};

// 「(Together, max)」里的 Together 是托管商标签，不是档位：这类行不能顶替正式型号。
export const providerTagOf = (displayName) => {
  const hit = /\(([^()]*)\)\s*$/.exec(String(displayName ?? ''));
  if (!hit) return null;
  const tags = hit[1].split(',').map((tag) => tag.trim()).filter(Boolean);
  const rest = tags.filter((tag) => !EFFORTS.has(tag.toLowerCase()));
  return rest.length ? rest.join(', ') : null;
};

export function parseCsv(text) {
  const rows = [];
  let field = '';
  let row = [];
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') field += ch;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((entry) => entry.length > 1);
  return body.map((cells) => Object.fromEntries(header.map((key, i) => [key.trim(), cells[i] ?? ''])));
}

export function readZipEntry(zipBuf, entryName) {
  const eocd = zipBuf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('zip: 未找到 EOCD');
  const count = zipBuf.readUInt16LE(eocd + 10);
  let ptr = zipBuf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i += 1) {
    if (zipBuf.readUInt32LE(ptr) !== 0x02014b50) throw new Error('zip: 中央目录损坏');
    const method = zipBuf.readUInt16LE(ptr + 10);
    const compressedSize = zipBuf.readUInt32LE(ptr + 20);
    const nameLen = zipBuf.readUInt16LE(ptr + 28);
    const extraLen = zipBuf.readUInt16LE(ptr + 30);
    const commentLen = zipBuf.readUInt16LE(ptr + 32);
    const localOffset = zipBuf.readUInt32LE(ptr + 42);
    const name = zipBuf.toString('utf8', ptr + 46, ptr + 46 + nameLen);
    if (name === entryName) {
      const localNameLen = zipBuf.readUInt16LE(localOffset + 26);
      const localExtraLen = zipBuf.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localNameLen + localExtraLen;
      const raw = zipBuf.subarray(start, start + compressedSize);
      return method === 0 ? raw : zlib.inflateRawSync(raw);
    }
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`zip: 未找到条目 ${entryName}`);
}

export function zipEntries(zipBuf) {
  const eocd = zipBuf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('zip: 未找到 EOCD');
  const count = zipBuf.readUInt16LE(eocd + 10);
  let ptr = zipBuf.readUInt32LE(eocd + 16);
  const out = new Map();
  for (let i = 0; i < count; i += 1) {
    if (zipBuf.readUInt32LE(ptr) !== 0x02014b50) throw new Error('zip: 中央目录损坏');
    const method = zipBuf.readUInt16LE(ptr + 10);
    const compressedSize = zipBuf.readUInt32LE(ptr + 20);
    const nameLen = zipBuf.readUInt16LE(ptr + 28);
    const extraLen = zipBuf.readUInt16LE(ptr + 30);
    const commentLen = zipBuf.readUInt16LE(ptr + 32);
    const localOffset = zipBuf.readUInt32LE(ptr + 42);
    const name = zipBuf.toString('utf8', ptr + 46, ptr + 46 + nameLen);
    const localNameLen = zipBuf.readUInt16LE(localOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLen + localExtraLen;
    const raw = zipBuf.subarray(start, start + compressedSize);
    out.set(name, method === 0 ? raw : zlib.inflateRawSync(raw));
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

export function buildGroupIndex(metadataRows) {
  const index = new Map();
  for (const row of metadataRows) {
    const version = row.model_version ?? row['Model version'];
    const group = row.model_group;
    if (!version || !group) continue;
    const key = normalizeGroup(group);
    if (!index.has(key)) index.set(key, { group, rows: [] });
    index.get(key).rows.push({
      model_version: version,
      date: row.date ?? null,
      display_name: row.display_name ?? null,
      effort: effortOf(version),
      provider: providerTagOf(row.display_name),
    });
  }
  return index;
}

// 站内模型 → 上游分组。优先用 catalog 里登记的 epoch 别名，没有别名才退回显示名。
export function resolveGroup(index, { epochAlias, displayName }) {
  for (const name of [epochAlias, displayName]) {
    if (!name) continue;
    const hit = index.get(normalizeGroup(name));
    if (hit) return hit;
  }
  return null;
}

// 同一分组内挑行，优先级：站内档位一致 → 无档位后缀 → 同组其它档位（须标注）。
// 托管商变体（如 Together 托管）不顶替正式型号；跨分组的近名版本一律不碰。
export function pickGroupRow(group, presentVersions, tierLabel) {
  if (!group) return { rows: [], note: 'no_group' };
  const present = group.rows.filter((row) => presentVersions.has(row.model_version));
  if (present.length === 0) return { rows: [], note: 'no_row' };

  const plain = present.filter((row) => !row.provider);
  if (plain.length === 0) {
    return { rows: [], note: `provider_only:${present.map((row) => row.display_name ?? row.model_version).join(' / ')}` };
  }
  const tiered = plain.filter((row) => row.effort === tierLabel);
  if (tiered.length) return { rows: tiered, note: 'tier_exact' };
  const unsuffixed = plain.filter((row) => row.effort === null);
  if (unsuffixed.length) return { rows: unsuffixed, note: 'no_suffix' };
  const efforts = [...new Set(plain.map((row) => row.effort))].sort();
  return { rows: plain, note: `effort_fallback:${efforts.join('/')}` };
}

export function readZipCache(zipCache, zipUrl) {
  if (fs.existsSync(zipCache)) return fs.readFileSync(zipCache);
  return null;
}

export async function loadZip(zipCache, zipUrl) {
  const cached = readZipCache(zipCache, zipUrl);
  if (cached) return cached;
  const res = await fetch(zipUrl, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${zipUrl} -> HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.promises.mkdir(path.dirname(zipCache), { recursive: true });
  await fs.promises.writeFile(zipCache, buf);
  return buf;
}
