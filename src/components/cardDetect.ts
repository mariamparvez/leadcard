/**
 * On-device card spotting for auto-capture. Runs a few times a second on a small grey copy of the
 * area around the card frame. Free and offline: nothing is sent anywhere until the photo is taken.
 *
 * A card counts as "in the frame" when:
 *  - straight edges show up near at least 3 of the 4 sides of the frame (the card's outline),
 *  - the inside has enough detail (printed text) and is in focus,
 *  - the picture has stopped moving.
 */

export const SAMPLE_W = 200
/** The sample covers the frame plus this much extra on each axis, so the card's edges fall inside it. */
export const SAMPLE_PAD = 1.3

export interface Look { sides: number; sharp: boolean; detail: boolean; still: boolean; ok: boolean }

export class CardSpotter {
  private prev: Float32Array | null = null

  check(px: Uint8ClampedArray, w: number, h: number): Look {
    const n = w * h
    const g = new Float32Array(n)
    for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = px[j] * 0.299 + px[j + 1] * 0.587 + px[j + 2] * 0.114

    // How much the picture moved since the last look
    let diff = 0
    if (this.prev && this.prev.length === n) {
      for (let i = 0; i < n; i += 2) diff += Math.abs(g[i] - this.prev[i])
      diff /= n / 2
    } else diff = 99
    this.prev = g
    const still = diff < 5

    // Gradients
    const gx = new Float32Array(n), gy = new Float32Array(n)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        gx[i] = Math.abs(g[i + 1] - g[i - 1])
        gy[i] = Math.abs(g[i + w] - g[i - w])
      }
    }

    // Where the frame sits inside the sample
    const fx0 = Math.round(w * (1 - 1 / SAMPLE_PAD) / 2), fx1 = w - fx0
    const fy0 = Math.round(h * (1 - 1 / SAMPLE_PAD) / 2), fy1 = h - fy0
    const fw = fx1 - fx0, fh = fy1 - fy0
    const T = 18

    // A side is found when some column (or row) in a band around that side of the frame
    // has a strong edge along most of its length: the card's outline.
    const colHit = (x: number) => {
      let c = 0
      const y0 = fy0 + Math.round(fh * 0.2), y1 = fy1 - Math.round(fh * 0.2)
      for (let y = y0; y < y1; y++) if (gx[y * w + x] > T || gx[y * w + x + 1] > T) c++
      return c / (y1 - y0)
    }
    const rowHit = (y: number) => {
      let c = 0
      const x0 = fx0 + Math.round(fw * 0.2), x1 = fx1 - Math.round(fw * 0.2)
      for (let x = x0; x < x1; x++) if (gy[y * w + x] > T || gy[(y + 1) * w + x] > T) c++
      return c / (x1 - x0)
    }
    const best = (from: number, to: number, f: (k: number) => number) => {
      let m = 0
      for (let k = Math.max(1, from); k < Math.min(to, (f === colHit ? w : h) - 2); k++) m = Math.max(m, f(k))
      return m
    }
    const bandX = Math.round(fw * 0.16), bandY = Math.round(fh * 0.2)
    const left = best(fx0 - bandX, fx0 + bandX, colHit)
    const right = best(fx1 - bandX, fx1 + bandX, colHit)
    const top = best(fy0 - bandY, fy0 + bandY, rowHit)
    const bottom = best(fy1 - bandY, fy1 + bandY, rowHit)
    const sides = [left, right, top, bottom].filter((v) => v > 0.55).length

    // Detail and focus inside the frame (printed text gives many sharp edges)
    let edges = 0, lap = 0, lap2 = 0, cnt = 0
    for (let y = fy0 + 4; y < fy1 - 4; y++) {
      for (let x = fx0 + 4; x < fx1 - 4; x++) {
        const i = y * w + x
        if (gx[i] + gy[i] > 40) edges++
        const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]
        lap += l; lap2 += l * l; cnt++
      }
    }
    const edgeShare = edges / cnt
    const lapVar = lap2 / cnt - (lap / cnt) ** 2
    const detail = edgeShare > 0.02
    const sharp = lapVar > 40

    return { sides, sharp, detail, still, ok: sides >= 3 && detail && sharp && still }
  }

  reset() { this.prev = null }
}
