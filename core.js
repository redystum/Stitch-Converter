/**
 * StitchGrid Studio - pure colour extraction logic (no DOM).
 * Loaded as a plain script in the browser and imported by core.test.js.
 */
(function (root) {
  'use strict';

  /**
   * Average colour of one grid cell, ignoring its border (grid lines) and its
   * darkest pixels (printed symbols). Returns null if the cell has no visible
   * pixels, i.e. it is off the image or fully transparent.
   */
  function sampleCell(image, geo, col, row, sampleFraction, darkFraction) {
    const { data, width, height } = image;
    const margin = (1 - sampleFraction) / 2;
    const left = geo.offsetX + (col + margin) * geo.cellW;
    const top = geo.offsetY + (row + margin) * geo.cellH;
    const startX = Math.floor(left);
    const startY = Math.floor(top);
    // Tiny cells must still sample at least one pixel
    const endX = Math.max(startX + 1, Math.floor(left + sampleFraction * geo.cellW));
    const endY = Math.max(startY + 1, Math.floor(top + sampleFraction * geo.cellH));

    const x0 = Math.max(0, startX), x1 = Math.min(width, endX);
    const y0 = Math.max(0, startY), y1 = Math.min(height, endY);
    if (x1 <= x0 || y1 <= y0) return null;

    // Pack luminance above the 24-bit colour so a numeric sort orders by brightness
    const samples = new Float64Array((x1 - x0) * (y1 - y0));
    let n = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * width + x) * 4;
        if (data[i + 3] < 128) continue;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        samples[n++] = luma * 0x1000000 + ((r << 16) | (g << 8) | b);
      }
    }
    if (n === 0) return null;

    const sorted = samples.subarray(0, n).sort();
    const keep = Math.max(1, Math.floor(n * (1 - darkFraction)));
    let r = 0, g = 0, b = 0;
    for (let i = n - keep; i < n; i++) {
      const rgb = sorted[i] % 0x1000000;
      r += (rgb >> 16) & 255;
      g += (rgb >> 8) & 255;
      b += rgb & 255;
    }
    return [Math.round(r / keep), Math.round(g / keep), Math.round(b / keep)];
  }

  function distance(a, b) {
    return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  }

  function nearest(color, clusters) {
    let best = null, bestDist = Infinity;
    for (const cl of clusters) {
      const d = distance(color, cl);
      if (d < bestDist) { bestDist = d; best = cl; }
    }
    return { best, bestDist };
  }

  function absorb(cl, color, count) {
    const total = cl.count + count;
    cl.r += (color.r - cl.r) * count / total;
    cl.g += (color.g - cl.g) * count / total;
    cl.b += (color.b - cl.b) * count / total;
    cl.count = total;
  }

  /**
   * Group colours whose RGB distance is within tolerance.
   * Input: array of [r,g,b] | null. Output: clusters sorted by size, plus the
   * index of each input's cluster (-1 for null).
   *
   * Common colours are seeded first, so the result does not depend on the order
   * the cells are scanned in, and each cluster's colour is its members' mean.
   */
  function clusterColors(colors, tolerance) {
    const unique = new Map();
    for (const c of colors) {
      if (!c) continue;
      const key = (c[0] << 16) | (c[1] << 8) | c[2];
      const entry = unique.get(key);
      if (entry) entry.count++;
      else unique.set(key, { key, r: c[0], g: c[1], b: c[2], count: 1 });
    }
    const points = [...unique.values()].sort((a, b) => b.count - a.count || a.key - b.key);

    let clusters = [];
    for (const p of points) {
      const { best, bestDist } = nearest(p, clusters);
      if (best && bestDist <= tolerance) absorb(best, p, p.count);
      else clusters.push({ r: p.r, g: p.g, b: p.b, count: p.count });
    }

    // Means drift while clusters grow, so merge any that ended up too close
    for (let merged = true; merged;) {
      merged = false;
      clusters.sort((a, b) => b.count - a.count);
      const kept = [];
      for (const cl of clusters) {
        const { best, bestDist } = nearest(cl, kept);
        if (best && bestDist <= tolerance) { absorb(best, cl, cl.count); merged = true; }
        else kept.push(cl);
      }
      clusters = kept;
    }

    // Final assignment to the nearest centre, then recompute the means
    const groups = new Map(clusters.map(cl => [cl, { r: 0, g: 0, b: 0, count: 0 }]));
    for (const p of points) {
      p.group = groups.get(nearest(p, clusters).best);
      p.group.r += p.r * p.count;
      p.group.g += p.g * p.count;
      p.group.b += p.b * p.count;
      p.group.count += p.count;
    }
    const result = [...groups.values()]
      .filter(g => g.count > 0)
      .sort((a, b) => b.count - a.count);
    result.forEach((g, i) => { g.index = i; });

    return {
      clusters: result.map(g => ({
        r: Math.round(g.r / g.count),
        g: Math.round(g.g / g.count),
        b: Math.round(g.b / g.count),
        count: g.count
      })),
      assignments: colors.map(c =>
        c ? unique.get((c[0] << 16) | (c[1] << 8) | c[2]).group.index : -1)
    };
  }

  root.StitchCore = { sampleCell, clusterColors };
})(globalThis);
