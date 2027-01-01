// Share the case without a database: the whole case travels inside the link,
// and the exported PNG poster carries the same data in a text chunk, so
// dropping the picture back onto the site restores the case.

const FIELDS = ['title', 'type', 'colour', 'x', 'y', 'rot', 'fixed', 'cover', 'coverAlt', 'progress'];

// Uploaded covers are data URLs and far too big for a link; they stay behind
// (the PNG poster keeps them). Everything else travels.
export function casePayload(items, monthLabel, difficulty = 'normal') {
  return {
    v: 1,
    month: monthLabel,
    difficulty,
    items: items.map(item => {
      const out = {};
      for (const f of FIELDS) {
        const value = item[f];
        if (value === undefined || value === null) continue;
        if ((f === 'cover' || f === 'coverAlt') && String(value).startsWith('data:')) continue;
        out[f] = value;
      }
      return out;
    })
  };
}

const toBase64Url = bytes => {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = text => {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
};

async function pipe(bytes, stream) {
  const piped = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(piped).arrayBuffer());
}

// "g." = gzipped, "p." = plain JSON. Gzip keeps links short enough to paste.
export async function encodeCase(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream !== 'undefined') {
    try { return 'g.' + toBase64Url(await pipe(bytes, new CompressionStream('gzip'))); }
    catch { /* fall through to plain */ }
  }
  return 'p.' + toBase64Url(bytes);
}

export async function decodeCase(text) {
  const [kind, data] = [text.slice(0, 1), text.slice(2)];
  let bytes = fromBase64Url(data);
  if (kind === 'g') bytes = await pipe(bytes, new DecompressionStream('gzip'));
  const payload = JSON.parse(new TextDecoder().decode(bytes));
  if (!payload || !Array.isArray(payload.items)) throw new Error('not a case');
  return payload;
}

export async function shareLink(items, monthLabel, difficulty) {
  const encoded = await encodeCase(casePayload(items, monthLabel, difficulty));
  return `${location.origin}${location.pathname}#shared=${encoded}`;
}

// Read the case JSON embedded in an exported PNG's tEXt chunk.
export async function caseFromPng(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (signature.some((b, i) => bytes[i] !== b)) throw new Error('not a PNG');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (type === 'tEXt') {
      const data = bytes.subarray(offset + 8, offset + 8 + length);
      const split = data.indexOf(0);
      const keyword = new TextDecoder().decode(data.subarray(0, split));
      if (keyword === 'attache-shelf') {
        const payload = JSON.parse(new TextDecoder().decode(data.subarray(split + 1)));
        if (payload && Array.isArray(payload.items)) return payload;
      }
    }
    if (type === 'IEND') break;
    offset += 12 + length;
  }
  throw new Error('no case data in this PNG');
}
