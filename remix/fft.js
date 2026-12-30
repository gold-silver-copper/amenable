// A Fourier transform of a power of two, in place.
export class Fft {
  constructor(n) {
    this.n = n;
    this.c = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n));
    this.s = Float64Array.from({ length: n / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / n));
    this.turned = new Uint32Array(n);
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      this.turned[i] = j;
    }
  }
  /** Forward. With `im` and `re` changed for each other it is the inverse, `n` times too loud. */
  run(re, im) {
    const { n, c, s, turned } = this;
    for (let i = 0; i < n; i++) {
      const j = turned[i];
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let half = 1, step = n >> 1; half < n; half <<= 1, step >>= 1) {
      for (let i = 0; i < n; i += half << 1) {
        for (let k = 0, a = i, b = i + half, w = 0; k < half; k++, a++, b++, w += step) {
          const x = re[b] * c[w] - im[b] * s[w], y = re[b] * s[w] + im[b] * c[w];
          re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
        }
      }
    }
  }
}
export const hann = (n) => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
