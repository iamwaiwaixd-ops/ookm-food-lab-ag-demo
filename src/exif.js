// JPEG：只抽取數字 allowlist（焦距等），然後移除所有 APP1–APP15 / COM 段（EXIF、GPS、時間、序號、XMP…）。
const ALLOW = { 0x829a: 'exposureTime', 0x829d: 'fNumber', 0x8827: 'iso', 0x920a: 'focalLengthMm', 0xa405: 'focalLength35mm' };
const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 };

export const isJpeg = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8;

function parseTiff(b, base) {
  const dv = new DataView(b.buffer, b.byteOffset + base, b.length - base);
  const le = String.fromCharCode(dv.getUint8(0), dv.getUint8(1)) === 'II';
  if (dv.getUint16(2, le) !== 0x2a) return {};
  const out = {};
  const readVal = (type, count, entryOff) => {
    const size = (TYPE_SIZE[type] || 1) * count;
    const off = size <= 4 ? entryOff + 8 : dv.getUint32(entryOff + 8, le);
    if (type === 3) return dv.getUint16(off, le);
    if (type === 4) return dv.getUint32(off, le);
    if (type === 5) { const d = dv.getUint32(off + 4, le); return d ? dv.getUint32(off, le) / d : null; }
    return null; // 不讀文字類（日期、序號等）
  };
  const walk = (ifdOff, depth) => {
    if (depth > 2 || ifdOff + 2 > dv.byteLength) return;
    const n = dv.getUint16(ifdOff, le);
    for (let i = 0; i < n; i++) {
      const e = ifdOff + 2 + i * 12;
      if (e + 12 > dv.byteLength) return;
      const tag = dv.getUint16(e, le), type = dv.getUint16(e + 2, le), count = dv.getUint32(e + 4, le);
      if (tag === 0x8769) walk(dv.getUint32(e + 8, le), depth + 1); // Exif IFD；不跟 GPS IFD(0x8825)
      else if (ALLOW[tag]) { const v = readVal(type, count, e); if (typeof v === 'number' && isFinite(v)) out[ALLOW[tag]] = Math.round(v * 1000) / 1000; }
    }
  };
  walk(dv.getUint32(4, le), 0);
  return out;
}

/** @returns {{bytes:Uint8Array, exif:object}} */
export function sanitizeJpeg(src) {
  if (!isJpeg(src)) throw Object.assign(new Error('NOT_JPEG'), { code: 'NOT_JPEG' });
  const parts = [src.subarray(0, 2)];
  let exif = {};
  let p = 2;
  while (p + 4 <= src.length) {
    if (src[p] !== 0xff) break;
    const m = src[p + 1];
    if (m === 0xff) { p++; continue; }
    if (m === 0xd9) { parts.push(src.subarray(p)); p = src.length; break; }
    const len = (src[p + 2] << 8) | src[p + 3];
    if (len < 2 || p + 2 + len > src.length) break;
    if (m === 0xda) { parts.push(src.subarray(p)); p = src.length; break; } // SOS：其後為影像資料
    const seg = src.subarray(p, p + 2 + len);
    if (m === 0xe1 && seg[4] === 0x45 && seg[5] === 0x78) { // "Ex"if
      try { exif = { ...exif, ...parseTiff(src, p + 10) }; } catch { /* 解析失敗＝唔保留 */ }
    }
    if (m === 0xe0 || !((m >= 0xe1 && m <= 0xef) || m === 0xfe)) parts.push(seg); // 保留 JFIF 同影像結構段
    p += 2 + len;
  }
  const total = parts.reduce((s, x) => s + x.length, 0);
  const bytes = new Uint8Array(total);
  let o = 0; for (const x of parts) { bytes.set(x, o); o += x.length; }
  return { bytes, exif };
}
