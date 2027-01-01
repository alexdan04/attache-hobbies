// Export the case as a shareable PNG poster, drawn on a canvas in the browser.
// No server, no database: covers load straight from their source when that
// source allows canvas use (Apple, Cover Art Archive, Open Library, Steam and
// TVmaze all do), through the free weserv image proxy when it does not, and
// fall back to the colour tile if both fail. The case data is also embedded
// in the PNG as a text chunk, so the picture doubles as a backup.
import { TYPES, DIFFICULTIES, dims } from './config.js';
import { size } from './case.js';

const PALETTES = {
  dark:  { bg: '#0a0b0c', deep: '#121417', shell: '#1a1d20', foam: '#0d0f11', accent: '#c1272d', bone: '#e8e8e6', dim: '#9aa0a3', alarm: '#ff6b5e' },
  light: { bg: '#e8ecec', deep: '#f4f6f6', shell: '#20282b', foam: '#2c363c', accent: '#b51f24', bone: '#172126', dim: '#4d5a60', alarm: '#b51f24' }
};
let P = PALETTES.dark;

let W = 1600, PAD = 72;
let CASE_W = W - PAD * 2;
let CELL = (CASE_W - 56) / 8;
const HEADER_H = 300, FOOTER_H = 190;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => reject(new Error('timeout')), 9000);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); reject(new Error('load failed')); };
    img.src = src;
  });
}

const viaWeserv = url =>
  `https://images.weserv.nl/?url=${encodeURIComponent(url.replace(/^https?:\/\//, ''))}&w=600&output=jpg`;

// Direct first, then the fallback cover, then each through weserv.
async function coverImage(item) {
  const urls = [item.cover, item.coverAlt].filter(Boolean);
  for (const url of urls) {
    if (url.startsWith('data:')) { try { return await loadImage(url); } catch { /* next */ } }
  }
  for (const url of urls.filter(u => /^https?:/.test(u))) {
    try { return await loadImage(url); } catch { /* try proxied */ }
    try { return await loadImage(viaWeserv(url)); } catch { /* next */ }
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draw an image filling the box, centre-cropped like CSS object-fit: cover.
function drawCover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale, sh = h / scale;
  const sx = (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// Whole cover, framed like the site: blurred backdrop, cover uncropped inside.
function drawFramed(ctx, img, x, y, w, h) {
  ctx.save();
  ctx.filter = 'blur(24px) brightness(0.55) saturate(1.2)';
  drawCover(ctx, img, x - w * 0.12, y - h * 0.12, w * 1.24, h * 1.24);
  ctx.restore();
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function wrapTitle(ctx, title, maxWidth, maxLines) {
  const words = title.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width <= maxWidth || !line) line = trial;
    else { lines.push(line); line = word; if (lines.length === maxLines) break; }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
    if (words.join(' ') !== lines.join(' ')) lines[maxLines - 1] = last + '…';
  }
  return lines;
}

function drawTile(ctx, item, img, gx, gy) {
  const { w, h } = size(item);
  const x = gx + item.x * CELL + 4, y = gy + item.y * CELL + 4;
  const tw = w * CELL - 8, th = h * CELL - 8;
  ctx.save();
  roundRect(ctx, x, y, tw, th, 8);
  ctx.clip();
  ctx.fillStyle = item.colour || '#55565e';
  ctx.fillRect(x, y, tw, th);
  if (img) {
    if (item.progress === 2) ctx.filter = 'saturate(0.45) brightness(0.8)';
    drawFramed(ctx, img, x, y, tw, th);
    ctx.filter = 'none';
  } else if (item.type === 'album') {
    // A nod to the vinyl circle on the colour tile.
    ctx.beginPath();
    ctx.arc(x + tw / 2, y + th * 0.4, tw * 0.33, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(233,233,238,.9)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + tw / 2, y + th * 0.4, tw * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = item.colour || '#55565e';
    ctx.fill();
  }
  // Title strip along the bottom, like the site.
  ctx.font = `600 ${Math.round(CELL * 0.17)}px "Barlow Semi Condensed", sans-serif`;
  const lines = wrapTitle(ctx, item.title, tw - 16, 3);
  const lineH = CELL * 0.19;
  const stripH = lines.length * lineH + 14;
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(x, y + th - stripH, tw, stripH);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'top';
  lines.forEach((line, i) => ctx.fillText(line, x + 8, y + th - stripH + 7 + i * lineH));
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, tw, th, 8);
  ctx.stroke();

  if (item.progress === 2) {
    ctx.beginPath();
    ctx.arc(x + tw - 26, y + 26, 20, 0, Math.PI * 2);
    ctx.fillStyle = P.bone;
    ctx.fill();
    ctx.fillStyle = P.deep;
    ctx.font = '700 26px Barlow, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', x + tw - 26, y + 28);
    ctx.textAlign = 'left';
  }
}

// --- PNG tEXt chunk: embed the case JSON so the poster is also a backup ---
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(bytes) {
  let c = -1;
  for (const b of bytes) c = (c >>> 8) ^ CRC_TABLE[(c ^ b) & 0xff];
  return (c ^ -1) >>> 0;
}

async function embedCaseData(blob, payload) {
  try {
    const png = new Uint8Array(await blob.arrayBuffer());
    const keyword = new TextEncoder().encode('attache-shelf');
    const text = new TextEncoder().encode(JSON.stringify(payload));
    const data = new Uint8Array(keyword.length + 1 + text.length);
    data.set(keyword); data.set(text, keyword.length + 1);
    const chunk = new Uint8Array(12 + data.length);
    const view = new DataView(chunk.buffer);
    view.setUint32(0, data.length);
    chunk.set([0x74, 0x45, 0x58, 0x74], 4); // "tEXt"
    chunk.set(data, 8);
    view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
    // Insert before the final IEND chunk (always the last 12 bytes).
    const out = new Uint8Array(png.length + chunk.length);
    out.set(png.subarray(0, png.length - 12));
    out.set(chunk, png.length - 12);
    out.set(png.subarray(png.length - 12), png.length - 12 + chunk.length);
    return new Blob([out], { type: 'image/png' });
  } catch {
    return blob; // the poster matters more than the backup
  }
}

export async function renderCasePng({ items, monthLabel, theme = 'dark', difficulty = 'normal', format = 'poster', skin = 'noir' }) {
  P = { ...(PALETTES[theme] ?? PALETTES.dark) };
  const SKIN_SHELLS = { leather: ['#4a2f1b', '#2e1d10'], steel: ['#3a3d42', '#1d1f23'], sticker: ['#17181c', '#0d0f11'] };
  if (SKIN_SHELLS[skin]) [P.shell, P.foam] = SKIN_SHELLS[skin];
  const { cols, rows } = dims(difficulty);
  const story = format === 'story';
  W = story ? 1080 : 1600;
  PAD = story ? 56 : 72;
  CASE_W = W - PAD * 2;
  CELL = (CASE_W - 56) / cols;
  const GRID_H = CELL * rows;
  const H = story ? 1920 : HEADER_H + GRID_H + 56 + FOOTER_H;
  const headerH = story ? Math.round((H - GRID_H - 56 - FOOTER_H) / 2) + 120 : HEADER_H;
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.fillStyle = P.bone;
  ctx.textBaseline = 'top';
  ctx.font = '700 84px "Barlow Semi Condensed", sans-serif';
  ctx.fillText('Attache Shelf', PAD, headerH - 244);
  ctx.fillStyle = P.accent;
  ctx.font = '600 52px "Barlow Semi Condensed", sans-serif';
  ctx.fillText(`Here is my attaché for ${monthLabel}`, PAD, headerH - 148);
  ctx.fillStyle = P.dim;
  ctx.font = '400 34px Barlow, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${DIFFICULTIES[difficulty]?.label ?? 'Normal'} · ${items.length} packed`, W - PAD, headerH - 234);
  ctx.textAlign = 'left';

  // Case shell + handle
  const caseX = PAD, caseY = headerH;
  ctx.strokeStyle = '#17171a';
  ctx.lineWidth = 16;
  roundRect(ctx, W / 2 - 150, caseY - 44, 300, 60, 28);
  ctx.stroke();
  ctx.fillStyle = P.shell;
  roundRect(ctx, caseX, caseY, CASE_W, GRID_H + 56, 32);
  ctx.fill();
  ctx.strokeStyle = '#3a393e';
  ctx.lineWidth = 4;
  roundRect(ctx, caseX + 10, caseY + 10, CASE_W - 20, GRID_H + 36, 26);
  ctx.stroke();

  // Foam grid
  const gx = caseX + 28, gy = caseY + 28;
  ctx.fillStyle = P.foam;
  roundRect(ctx, gx, gy, CELL * cols, GRID_H, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(238,232,216,.13)';
  ctx.lineWidth = 2;
  for (let i = 1; i < cols; i++) {
    ctx.beginPath(); ctx.moveTo(gx + i * CELL, gy); ctx.lineTo(gx + i * CELL, gy + GRID_H); ctx.stroke();
  }
  for (let i = 1; i < rows; i++) {
    ctx.beginPath(); ctx.moveTo(gx, gy + i * CELL); ctx.lineTo(gx + CELL * cols, gy + i * CELL); ctx.stroke();
  }

  const images = await Promise.all(items.map(coverImage));
  items.forEach((item, i) => drawTile(ctx, item, images[i], gx, gy));

  // Latches
  ctx.fillStyle = P.accent;
  for (const lx of [caseX + CASE_W * 0.14, caseX + CASE_W * 0.86 - 104]) {
    roundRect(ctx, lx, caseY + GRID_H + 44, 104, 34, 8);
    ctx.fill();
  }

  // Footer: what is inside, by type
  const counts = {};
  for (const item of items) counts[item.type] = (counts[item.type] || 0) + 1;
  const summary = Object.entries(counts)
    .map(([type, n]) => `${n} ${TYPES[type].label.toLowerCase()}${n > 1 ? 's' : ''}`)
    .join(' · ');
  ctx.fillStyle = P.dim;
  ctx.font = '400 34px Barlow, sans-serif';
  ctx.fillText(summary, PAD, H - FOOTER_H + 96);
  ctx.textAlign = 'right';
  ctx.fillText('alexdan04.github.io/attache-hobbies', W - PAD, H - FOOTER_H + 96);
  ctx.textAlign = 'left';

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG export failed');
  return embedCaseData(blob, { month: monthLabel, items, difficulty });
}

// Share sheet on phones, plain download everywhere else.
export async function shareOrDownload(blob, filename, title) {
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
