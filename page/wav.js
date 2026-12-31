/** Two sides as a WAV of 16 bits at 48 kHz, an ArrayBuffer. */
export function wav(l, r, rate = 48000) {
  const n = l.length, head = new DataView(new ArrayBuffer(44)), out = new Int16Array(22 + 2 * n), text = (at, s) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); head.setUint32(4, 36 + 4 * n, true); text(8, "WAVEfmt "); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 2, true);
  head.setUint32(24, rate, true); head.setUint32(28, 4 * rate, true); head.setUint16(32, 4, true); head.setUint16(34, 16, true); text(36, "data"); head.setUint32(40, 4 * n, true);
  out.set(new Int16Array(head.buffer));
  for (let i = 0, k = 22; i < n; i++) { out[k++] = Math.round(Math.max(-1, Math.min(1, l[i])) * 32767); out[k++] = Math.round(Math.max(-1, Math.min(1, r[i])) * 32767); }
  return out.buffer;
}
