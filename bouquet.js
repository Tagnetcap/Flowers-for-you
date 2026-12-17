(() => {
  "use strict";

  // =========================================================================
  // Personalization & Visual Configuration
  // =========================================================================
  const CONFIG = {
    hudLines: [
      { text: "for Avantika", color: "#ede2e8", weight: "700" },
      { text: "from me, Babygirl", color: "#a4939d", weight: "400" },
    ],
    background: [5, 5, 5],
    seed: 4,

    loopSeconds: 11.0,
    startAngleDeg: 30.0,
    introSeconds: 4.0,
    introFlight: 0.22,
    introDotsBase: 22000,
    introDotSize: 2.4,
    introTurns: 1.3,
    introGlow: 0.14,
    bloomStart: 0.52,
    bloomEnd: 1.0,

    lilyRings: [
      [3, 27.0, 30.0],
      [6, 70.0, 0.0],
    ],
    lilyLength: 1.22,
    petalWidth: 0.33,
    sepalWidth: 0.22,
    dewPerPetal: 4,
    roseSize: 0.43,
    roseCreamRatio: 0.40,
    leafCount: 26,
    breath: 0.05,

    butterfly: true,
    butterflySpan: 1.35,
    butterflyFlaps: 30,

    closeupLily: 1,
    closeupZoom: 2.3,
    closeupTimes: [0.16, 0.42, 0.62, 0.88],
    closeupSlowdown: 0.62,

    cameraTiltDeg: 30.0,
    cameraDistance: 17.0,
    viewWidth: 6.7,
    centerHeight: 1.05,

    charSize: 10.5,
    lineHeight: 0.96,
    bold: true,
    cellFill: 0.56,
    brightness: 1.22,
    outline: 0.55,
    previewDetail: 0.50,
    paperGrain: 1.5,

    hudSize: 22,
    hudMargin: 44,
    fontStack: '"JetBrains Mono", Consolas, "Courier New", Menlo, "DejaVu Sans Mono", monospace',

    palette: {
      lilyWhite: [255, 242, 248],
      lilyPink: [250, 98, 168],
      lilyDeep: [214, 14, 100],
      lilySpot: [122, 0, 44],
      lilyThroat: [190, 216, 84],
      petalShadow: [236, 128, 184],
      filament: [224, 226, 172],
      anther: [164, 60, 16],
      stigma: [150, 70, 110],
      rosePink: [244, 150, 150],
      rosePinkDark: [128, 34, 52],
      roseCream: [250, 230, 188],
      roseCreamDark: [146, 98, 56],
      leafLight: [104, 158, 74],
      leafDark: [16, 46, 26],
      paperLight: [246, 164, 184],
      paperDark: [150, 62, 92],
      ribbonLight: [255, 236, 226],
      ribbonDark: [176, 120, 124],
      morphoLight: [120, 222, 255],
      morphoBlue: [26, 120, 246],
      morphoEdge: [22, 34, 84],
      dust: [150, 226, 255],
    },

    // [dim, mid, bright] tokens per material
    tokens: [
      [" ", " ", " "],                       // 0 EMPTY
      ["~;", "lily()", "bloom{avantika}"],   // 1 LILY
      ["i;", "ij", "01"],                    // 2 STAMEN
      ["(;)", "rose()", "for(avantika)"],    // 3 ROSE
      [";,", "leaf;", "leaf()"],             // 4 LEAF
      [":;", "wrap=", "paper[]="],           // 5 PAPER
      ["=-", "bow()", "ribbon<3"],           // 6 RIBBON
      ["\\/", "fly()", "morpho{}"],          // 7 WING
      ["o", "*", "@+*"],                     // 8 DEW
    ],
    shimmerChars: "01{}*+:;",
  };

  // Material IDs
  const EMPTY_M = 0;
  const LILY_M = 1;
  const STAMEN_M = 2;
  const ROSE_M = 3;
  const LEAF_M = 4;
  const PAPER_M = 5;
  const RIBBON_M = 6;
  const WING_M = 7;
  const DEW_M = 8;

  const TAU = Math.PI * 2;
  const GOLDEN = Math.PI * (3.0 - Math.sqrt(5.0));
  const DOME_CENTER = [0.0, -0.45, 0.0];

  const KEY_LIGHT = normVec([-0.50, 0.68, 0.54]);
  const RIM_LIGHT = normVec([0.80, 0.35, 0.10]);

  const SHINE_BY_MAT = new Float32Array([0, 0.13, 0.25, 0.04, 0.12, 0.10, 0.38, 0.30, 0.20]);
  const AMBIENT_BY_MAT = new Float32Array([0, 0.50, 0.54, 0.46, 0.38, 0.60, 0.58, 0.66, 0.62]);

  // Detect endianness for fast Uint32 ImageData writes
  const IS_LITTLE_ENDIAN = (() => {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setUint32(0, 0x01020304, true);
    return new Uint8Array(buf)[0] === 0x04;
  })();

  function packRGBA(r, g, b) {
    if (IS_LITTLE_ENDIAN) {
      return (255 << 24) | (b << 16) | (g << 8) | r;
    }
    return (r << 24) | (g << 16) | (b << 8) | 255;
  }

  // =========================================================================
  // Deterministic PRNG & Math Helpers
  // =========================================================================
  class Rng {
    constructor(seed) {
      this.state = (seed >>> 0) || 1;
      this.hasSpare = false;
      this.spare = 0;
    }

    random() {
      let t = (this.state += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    uniform(lo, hi) {
      return lo + (hi - lo) * this.random();
    }

    normal(mean = 0, std = 1) {
      if (this.hasSpare) {
        this.hasSpare = false;
        return mean + std * this.spare;
      }
      let u = 0;
      let v = 0;
      let s = 0;
      do {
        u = this.random() * 2 - 1;
        v = this.random() * 2 - 1;
        s = u * u + v * v;
      } while (s >= 1 || s === 0);
      const mul = Math.sqrt((-2.0 * Math.log(s)) / s);
      this.spare = v * mul;
      this.hasSpare = true;
      return mean + std * (u * mul);
    }
  }

  function normVec(v) {
    const len = Math.hypot(v[0], v[1], v[2]) || 1e-9;
    return [v[0] / len, v[1] / len, v[2] / len];
  }

  function clamp(x, lo, hi) {
    return x < lo ? lo : x > hi ? hi : x;
  }

  function smoothstep(lo, hi, x) {
    const t = clamp((x - lo) / (hi - lo), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }

  function mixScalar(a, b, t) {
    return a + (b - a) * t;
  }

  function mixColor(c0, c1, t) {
    return [
      c0[0] + (c1[0] - c0[0]) * t,
      c0[1] + (c1[1] - c0[1]) * t,
      c0[2] + (c1[2] - c0[2]) * t,
    ];
  }

  function rad(deg) {
    return (deg * Math.PI) / 180.0;
  }

  function deg(radian) {
    return (radian * 180.0) / Math.PI;
  }

  function cross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function direction(polar, azimuth) {
    const sp = Math.sin(polar);
    return [sp * Math.sin(azimuth), Math.cos(polar), sp * Math.cos(azimuth)];
  }

  function flowerFrame(axis, spin) {
    const ref = Math.abs(axis[1]) > 0.9 ? [0.0, 0.0, 1.0] : [0.0, 1.0, 0.0];
    const side = normVec(cross3(ref, axis));
    const other = cross3(side, axis);
    const c = Math.cos(spin);
    const s = Math.sin(spin);
    return [
      c * side[0] + s * other[0], c * side[1] + s * other[1], c * side[2] + s * other[2],
      axis[0], axis[1], axis[2],
      c * other[0] - s * side[0], c * other[1] - s * side[1], c * other[2] - s * side[2],
    ];
  }

  function interp1D(x, xp, fp) {
    const n = xp.length;
    if (x <= xp[0]) return fp[0];
    if (x >= xp[n - 1]) return fp[n - 1];
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xp[mid] <= x) lo = mid;
      else hi = mid;
    }
    const span = xp[hi] - xp[lo];
    const t = span > 0 ? (x - xp[lo]) / span : 0;
    return fp[lo] + (fp[hi] - fp[lo]) * t;
  }

  function bezier(pts, n) {
    const out = new Float32Array(n * 3);
    const p0 = pts[0], p1 = pts[1], p2 = pts[2], p3 = pts[3];
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0;
      const u = 1 - t;
      const b0 = u * u * u;
      const b1 = 3 * t * u * u;
      const b2 = 3 * t * t * u;
      const b3 = t * t * t;
      const idx = i * 3;
      out[idx] = b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0];
      out[idx + 1] = b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1];
      out[idx + 2] = b0 * p0[2] + b1 * p1[2] + b2 * p2[2] + b3 * p3[2];
    }
    return out;
  }

  function pathLength(path) {
    const n = path.length / 3;
    let sum = 0;
    for (let i = 1; i < n; i++) {
      const i0 = (i - 1) * 3;
      const i1 = i * 3;
      sum += Math.hypot(path[i1] - path[i0], path[i1 + 1] - path[i0 + 1], path[i1 + 2] - path[i0 + 2]);
    }
    return sum;
  }

  function resample(path, n) {
    const oldN = path.length / 3;
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const pos = n > 1 ? (i / (n - 1)) * (oldN - 1) : 0;
      const lo = Math.min(oldN - 1, Math.floor(pos));
      const hi = Math.min(oldN - 1, lo + 1);
      const t = pos - lo;
      const i0 = lo * 3;
      const i1 = hi * 3;
      const o = i * 3;
      out[o] = path[i0] + (path[i1] - path[i0]) * t;
      out[o + 1] = path[i0 + 1] + (path[i1 + 1] - path[i0 + 1]) * t;
      out[o + 2] = path[i0 + 2] + (path[i1 + 2] - path[i0 + 2]) * t;
    }
    return out;
  }

  function sheetNormals(grid, rows, cols) {
    const nrm = new Float32Array(rows * cols * 3);
    for (let r = 0; r < rows; r++) {
      const rPrev = r === 0 ? 0 : r - 1;
      const rNext = r === rows - 1 ? rows - 1 : r + 1;
      const rDenom = r === 0 || r === rows - 1 ? 1.0 : 2.0;
      for (let c = 0; c < cols; c++) {
        const cPrev = c === 0 ? 0 : c - 1;
        const cNext = c === cols - 1 ? cols - 1 : c + 1;
        const cDenom = c === 0 || c === cols - 1 ? 1.0 : 2.0;

        const drIdx0 = (rPrev * cols + c) * 3;
        const drIdx1 = (rNext * cols + c) * 3;
        const drx = (grid[drIdx1] - grid[drIdx0]) / rDenom;
        const dry = (grid[drIdx1 + 1] - grid[drIdx0 + 1]) / rDenom;
        const drz = (grid[drIdx1 + 2] - grid[drIdx0 + 2]) / rDenom;

        const dcIdx0 = (r * cols + cPrev) * 3;
        const dcIdx1 = (r * cols + cNext) * 3;
        const dcx = (grid[dcIdx1] - grid[dcIdx0]) / cDenom;
        const dcy = (grid[dcIdx1 + 1] - grid[dcIdx0 + 1]) / cDenom;
        const dcz = (grid[dcIdx1 + 2] - grid[dcIdx0 + 2]) / cDenom;

        let nx = dry * dcz - drz * dcy;
        let ny = drz * dcx - drx * dcz;
        let nz = drx * dcy - dry * dcx;
        const len = Math.hypot(nx, ny, nz) || 1e-9;
        const o = (r * cols + c) * 3;
        nrm[o] = nx / len;
        nrm[o + 1] = ny / len;
        nrm[o + 2] = nz / len;
      }
    }
    return nrm;
  }

  function spreadValue(row, col) {
    return (row * 0.7548776662 + col * 0.5698402910) % 1.0;
  }

  function tube(path, profile, spacing) {
    const n = Math.max(3, Math.floor(pathLength(path) / spacing));
    const center = resample(path, n);
    let maxR = 0;
    const radii = new Float32Array(n);
    const profX = new Float32Array(profile.length);
    for (let j = 0; j < profile.length; j++) {
      profX[j] = profile.length > 1 ? j / (profile.length - 1) : 0;
    }
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0;
      const r = profile.length === 1 ? profile[0] : interp1D(t, profX, profile);
      radii[i] = r;
      if (r > maxR) maxR = r;
    }
    const m = Math.max(6, Math.floor((TAU * maxR) / spacing));
    const pos = new Float32Array(n * m * 3);
    const nrm = new Float32Array(n * m * 3);
    const cosA = new Float32Array(m);
    const sinA = new Float32Array(m);
    for (let j = 0; j < m; j++) {
      const a = (TAU * j) / m;
      cosA[j] = Math.cos(a);
      sinA[j] = Math.sin(a);
    }

    for (let i = 0; i < n; i++) {
      const iPrev = i === 0 ? 0 : i - 1;
      const iNext = i === n - 1 ? n - 1 : i + 1;
      const tx = center[iNext * 3] - center[iPrev * 3];
      const ty = center[iNext * 3 + 1] - center[iPrev * 3 + 1];
      const tz = center[iNext * 3 + 2] - center[iPrev * 3 + 2];
      const tan = normVec([tx, ty, tz]);
      const side = normVec(cross3(tan, [0.31, 0.22, 0.92]));
      const up = cross3(side, tan);
      const r = radii[i];
      const cx = center[i * 3];
      const cy = center[i * 3 + 1];
      const cz = center[i * 3 + 2];

      for (let j = 0; j < m; j++) {
        const ca = cosA[j];
        const sa = sinA[j];
        const nx = side[0] * ca + up[0] * sa;
        const ny = side[1] * ca + up[1] * sa;
        const nz = side[2] * ca + up[2] * sa;
        const idx = (i * m + j) * 3;
        nrm[idx] = nx;
        nrm[idx + 1] = ny;
        nrm[idx + 2] = nz;
        pos[idx] = cx + nx * r;
        pos[idx + 1] = cy + ny * r;
        pos[idx + 2] = cz + nz * r;
      }
    }
    return { pos, nrm, count: n * m };
  }

  // =========================================================================
  // Points Container & Chunk Builder
  // =========================================================================
  class Points {
    constructor() {
      this.partPos = [];
      this.partNrm = [];
      this.partCol = [];
      this.partMat = [];
      this.partOrd = [];
      this.chunksData = [];
      this.chunks = [];
      this.total = 0;
    }

    add(pos, nrm, color, material, order = null) {
      const count = pos.length / 3;
      if (count === 0) return;
      let ord = order;
      if (!ord) {
        ord = new Float32Array(count);
        for (let i = 0; i < count; i++) {
          ord[i] = (i * 0.6180339887) % 1.0;
        }
      }
      this.partPos.push(pos);
      this.partNrm.push(nrm);
      this.partCol.push(color);
      this.partMat.push(material);
      this.partOrd.push(ord);
    }

    close(axis = [0.0, 0.0, 0.0], hidden = -1.0) {
      let totalPart = 0;
      for (let i = 0; i < this.partOrd.length; i++) totalPart += this.partOrd[i].length;
      if (totalPart === 0) {
        this.partPos.length = 0;
        this.partNrm.length = 0;
        this.partCol.length = 0;
        this.partMat.length = 0;
        this.partOrd.length = 0;
        return;
      }

      const pos = new Float32Array(totalPart * 3);
      const nrm = new Float32Array(totalPart * 3);
      const col = new Float32Array(totalPart * 3);
      const mat = new Uint8Array(totalPart);
      const ord = new Float32Array(totalPart);

      let offset = 0;
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

      for (let p = 0; p < this.partPos.length; p++) {
        const pPos = this.partPos[p];
        const pNrm = this.partNrm[p];
        const pCol = this.partCol[p];
        const pMat = this.partMat[p];
        const pOrd = this.partOrd[p];
        const cnt = pOrd.length;

        const isUniformCol = pCol.length === 3 && cnt > 1;
        for (let i = 0; i < cnt; i++) {
          const dst = offset + i;
          const dst3 = dst * 3;
          const src3 = i * 3;
          const x = pPos[src3];
          const y = pPos[src3 + 1];
          const z = pPos[src3 + 2];
          pos[dst3] = x;
          pos[dst3 + 1] = y;
          pos[dst3 + 2] = z;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;

          nrm[dst3] = pNrm[src3];
          nrm[dst3 + 1] = pNrm[src3 + 1];
          nrm[dst3 + 2] = pNrm[src3 + 2];

          if (isUniformCol) {
            col[dst3] = pCol[0];
            col[dst3 + 1] = pCol[1];
            col[dst3 + 2] = pCol[2];
          } else {
            col[dst3] = pCol[src3];
            col[dst3 + 1] = pCol[src3 + 1];
            col[dst3 + 2] = pCol[src3 + 2];
          }
          mat[dst] = pMat;
          ord[dst] = pOrd[i];
        }
        offset += cnt;
      }

      this.partPos.length = 0;
      this.partNrm.length = 0;
      this.partCol.length = 0;
      this.partMat.length = 0;
      this.partOrd.length = 0;

      const rank = new Int32Array(totalPart);
      for (let i = 0; i < totalPart; i++) rank[i] = i;
      rank.sort((a, b) => ord[a] - ord[b]);

      const cx = 0.5 * (minX + maxX);
      const cy = 0.5 * (minY + maxY);
      const cz = 0.5 * (minZ + maxZ);
      let maxR2 = 0;
      const sPos = new Float32Array(totalPart * 3);
      const sNrm = new Float32Array(totalPart * 3);
      const sCol = new Float32Array(totalPart * 3);
      const sMat = new Uint8Array(totalPart);

      for (let i = 0; i < totalPart; i++) {
        const idx = rank[i];
        const i3 = i * 3;
        const s3 = idx * 3;
        const x = pos[s3];
        const y = pos[s3 + 1];
        const z = pos[s3 + 2];
        sPos[i3] = x;
        sPos[i3 + 1] = y;
        sPos[i3 + 2] = z;
        const dx = x - cx, dy = y - cy, dz = z - cz;
        const r2 = dx * dx + dy * dy + dz * dz;
        if (r2 > maxR2) maxR2 = r2;

        sNrm[i3] = nrm[s3];
        sNrm[i3 + 1] = nrm[s3 + 1];
        sNrm[i3 + 2] = nrm[s3 + 2];

        sCol[i3] = col[s3];
        sCol[i3 + 1] = col[s3 + 1];
        sCol[i3 + 2] = col[s3 + 2];
        sMat[i] = mat[idx];
      }

      this.chunksData.push({ pos: sPos, nrm: sNrm, col: sCol, mat: sMat, count: totalPart });
      this.chunks.push({
        start: this.total,
        count: totalPart,
        cx, cy, cz,
        radius: Math.sqrt(maxR2),
        ax: axis[0], ay: axis[1], az: axis[2],
        hidden,
      });
      this.total += totalPart;
    }

    build() {
      const pos = new Float32Array(this.total * 3);
      const nrm = new Float32Array(this.total * 3);
      const col = new Float32Array(this.total * 3);
      const mat = new Uint8Array(this.total);
      let off = 0;
      for (let c = 0; c < this.chunksData.length; c++) {
        const ch = this.chunksData[c];
        pos.set(ch.pos, off * 3);
        nrm.set(ch.nrm, off * 3);
        col.set(ch.col, off * 3);
        mat.set(ch.mat, off);
        off += ch.count;
      }
      return { pos, nrm, col, mat, chunks: this.chunks, count: this.total };
    }
  }

  // =========================================================================
  // Bouquet Layout & Geometry Builders
  // =========================================================================
  function arrange() {
    const rng = new Rng(CONFIG.seed);
    const lilies = [];
    for (let r = 0; r < CONFIG.lilyRings.length; r++) {
      const [count, polarDeg, turnDeg] = CONFIG.lilyRings[r];
      for (let k = 0; k < count; k++) {
        const polar = rad(polarDeg + rng.uniform(-3, 3));
        const az = (TAU * k) / count + rad(turnDeg + rng.uniform(-4, 4));
        lilies.push(direction(polar, az));
      }
    }

    const minCos93 = Math.cos(rad(93.0));
    const clearLily = Math.cos(0.30);
    const clearRose = Math.cos(0.42);
    const roses = [];

    for (let i = 0; i < 9000; i++) {
      const x = rng.normal();
      const y = rng.normal();
      const z = rng.normal();
      const len = Math.hypot(x, y, z) || 1e-9;
      const sx = x / len, sy = y / len, sz = z / len;
      if (sy <= minCos93) continue;

      let ok = true;
      for (let j = 0; j < lilies.length; j++) {
        const l = lilies[j];
        if (sx * l[0] + sy * l[1] + sz * l[2] >= clearLily) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      for (let j = 0; j < roses.length; j++) {
        const r = roses[j];
        if (sx * r[0] + sy * r[1] + sz * r[2] >= clearRose) {
          ok = false;
          break;
        }
      }
      if (ok) roses.push([sx, sy, sz]);
    }

    return { lilies, roses };
  }

  function visibleFromOutside(pos, count, size) {
    const seen = new Uint8Array(count);
    const views = [[0.0, 0.0]];
    const polars = [0.45, 0.90, 1.35];
    for (let p = 0; p < polars.length; p++) {
      for (let k = 0; k < 10; k++) {
        views.push([polars[p], (TAU * k) / 10]);
      }
    }

    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    const ds = new Float32Array(count);

    for (let v = 0; v < views.length; v++) {
      const axis = direction(views[v][0], views[v][1]);
      const frame = flowerFrame(axis, 0.0);
      let minX = Infinity, maxX = -Infinity;
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < count; i++) {
        const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
        const x = px * frame[0] + py * frame[1] + pz * frame[2];
        const d = px * frame[3] + py * frame[4] + pz * frame[5];
        const y = px * frame[6] + py * frame[7] + pz * frame[8];
        xs[i] = x;
        ds[i] = d;
        ys[i] = y;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      const cols = Math.floor((maxX - minX) / size) + 1;
      const rows = Math.floor((maxY - minY) / size) + 1;
      const top = new Float32Array(rows * cols);
      top.fill(-Infinity);
      const cells = new Int32Array(count);
      for (let i = 0; i < count; i++) {
        const col = Math.floor((xs[i] - minX) / size);
        const row = Math.floor((ys[i] - minY) / size);
        const cell = row * cols + col;
        cells[i] = cell;
        if (ds[i] > top[cell]) top[cell] = ds[i];
      }
      for (let i = 0; i < count; i++) {
        if (ds[i] >= top[cells[i]] - 0.04) seen[i] = 1;
      }
    }
    return seen;
  }

  function buildRose(points, axis, light, dark, spin, spacing, lilyDirs, keptMasks) {
    const frame = flowerFrame(axis, spin);
    const ox = DOME_CENTER[0] + axis[0] * 1.60;
    const oy = DOME_CENTER[1] + axis[1] * 1.60;
    const oz = DOME_CENTER[2] + axis[2] * 1.60;
    const petals = 17;
    const cos050 = Math.cos(0.50);
    const cos018 = Math.cos(0.18);

    for (let k = 0; k < petals; k++) {
      const q = k / (petals - 1);
      const reach = CONFIG.roseSize * (0.95 + 0.22 * q);
      const span = 1.35 - 0.50 * q;
      const ns = Math.max(6, Math.floor((0.75 * reach) / spacing));
      const nu = Math.max(6, Math.floor((2 * span * CONFIG.roseSize * (0.25 + 0.75 * q)) / spacing));
      const lean = rad(3 + 62 * Math.pow(q, 1.15));
      const sinLean = Math.sin(lean);
      const cosLean = Math.cos(lean);
      const total = ns * nu;
      const grid = new Float32Array(total * 3);
      const col = new Float32Array(total * 3);
      const ord = new Float32Array(total);

      for (let is = 0; is < ns; is++) {
        const s = 0.25 + (0.75 * is) / Math.max(1, ns - 1);
        const curl = 0.55 * q * smoothstep(0.62, 1.0, s);
        const tone = clamp(
          smoothstep(0.62, 1.0, s) * (0.85 + 0.15 * q) + 0.08 * Math.sin(k * 2.1),
          0,
          1
        );
        const baseColor = mixColor(dark, light, tone);

        for (let iu = 0; iu < nu; iu++) {
          const u = -1 + (2 * iu) / Math.max(1, nu - 1);
          const edge = 1.0 - 0.20 * Math.pow(Math.abs(u), 2.6);
          const radius =
            0.035 +
            0.11 * q +
            reach * s * edge * sinLean * 0.80 +
            0.11 * curl +
            0.03 * u * (1 - 0.4 * q);
          const height =
            reach * s * edge * cosLean * (1.0 - 0.12 * q) -
            0.09 * curl +
            0.06 * (1 - q);
          const angle = GOLDEN * k + u * span;
          const lx = radius * Math.cos(angle);
          const ly = height;
          const lz = radius * Math.sin(angle);

          const wx = ox + lx * frame[0] + ly * frame[3] + lz * frame[6];
          const wy = oy + lx * frame[1] + ly * frame[4] + lz * frame[7];
          const wz = oz + lx * frame[2] + ly * frame[5] + lz * frame[8];

          const idx = is * nu + iu;
          const idx3 = idx * 3;
          grid[idx3] = wx;
          grid[idx3 + 1] = wy;
          grid[idx3 + 2] = wz;

          // Lily shadow + outer rim darkening
          const dx = wx - DOME_CENTER[0];
          const dy = wy - DOME_CENTER[1];
          const dz = wz - DOME_CENTER[2];
          const dLen = Math.hypot(dx, dy, dz) || 1e-9;
          const ndx = dx / dLen, ndy = dy / dLen, ndz = dz / dLen;
          let maxCover = -1;
          for (let l = 0; l < lilyDirs.length; l++) {
            const ld = lilyDirs[l];
            const dot = ndx * ld[0] + ndy * ld[1] + ndz * ld[2];
            if (dot > maxCover) maxCover = dot;
          }
          const shade1 = 1.0 - 0.28 * smoothstep(cos050, cos018, maxCover);
          const shade2 = 1.0 - 0.45 * smoothstep(0.70, 1.22, radius / CONFIG.roseSize);
          const shade = shade1 * shade2;

          col[idx3] = baseColor[0] * shade;
          col[idx3 + 1] = baseColor[1] * shade;
          col[idx3 + 2] = baseColor[2] * shade;
          ord[idx] = spreadValue(is, iu);
        }
      }

      const nrm = sheetNormals(grid, ns, nu);
      if (keptMasks) {
        const keep = keptMasks[k];
        let keptCount = 0;
        for (let i = 0; i < total; i++) if (keep[i]) keptCount++;
        const kPos = new Float32Array(keptCount * 3);
        const kNrm = new Float32Array(keptCount * 3);
        const kCol = new Float32Array(keptCount * 3);
        const kOrd = new Float32Array(keptCount);
        let w = 0;
        for (let i = 0; i < total; i++) {
          if (!keep[i]) continue;
          const i3 = i * 3, w3 = w * 3;
          kPos[w3] = grid[i3]; kPos[w3 + 1] = grid[i3 + 1]; kPos[w3 + 2] = grid[i3 + 2];
          kNrm[w3] = nrm[i3]; kNrm[w3 + 1] = nrm[i3 + 1]; kNrm[w3 + 2] = nrm[i3 + 2];
          kCol[w3] = col[i3]; kCol[w3 + 1] = col[i3 + 1]; kCol[w3 + 2] = col[i3 + 2];
          kOrd[w] = ord[i];
          w++;
        }
        points.add(kPos, kNrm, kCol, ROSE_M, kOrd);
      } else {
        points.add(grid, nrm, col, ROSE_M, ord);
      }
    }
    points.close(axis, -0.60);
  }

  function roseVisibility(spacing) {
    const sample = new Points();
    const up = [0.0, 1.0, 0.0];
    buildRose(sample, up, CONFIG.palette.rosePink, CONFIG.palette.rosePinkDark, 0.0, spacing, [up], null);
    const ch = sample.chunksData[0];
    // Rebuild un-sorted petal parts separately for exact mask lengths
    const lengths = [];
    const totalPts = [];
    const temp = {
      add(pos) {
        lengths.push(pos.length / 3);
        totalPts.push(pos);
      },
      close() {},
    };
    buildRose(temp, up, CONFIG.palette.rosePink, CONFIG.palette.rosePinkDark, 0.0, spacing, [up], null);
    let total = 0;
    for (let i = 0; i < totalPts.length; i++) total += lengths[i];
    const allPos = new Float32Array(total * 3);
    let off = 0;
    for (let i = 0; i < totalPts.length; i++) {
      allPos.set(totalPts[i], off * 3);
      off += lengths[i];
    }
    const seen = visibleFromOutside(allPos, total, spacing * 2.0);
    const masks = [];
    off = 0;
    for (let i = 0; i < lengths.length; i++) {
      masks.push(seen.subarray(off, off + lengths[i]));
      off += lengths[i];
    }
    void ch;
    return masks;
  }

  function buildLeaves(points, rng, spacing, roseDirs, lilyDirs) {
    const count = Math.floor((TAU * 2 * 1.56 * 1.56) / Math.pow(1.3 * spacing, 2));
    const dirs = [];
    const cols = [];
    const nearest = [];
    const cos020 = Math.cos(0.20);

    for (let i = 0; i < count; i++) {
      const height = 1.0 - (2.0 * (i + 0.5)) / count;
      if (height <= -0.37) continue;
      const turn = GOLDEN * i;
      const ring = Math.sqrt(Math.max(0, 1.0 - height * height));
      const dx = ring * Math.sin(turn);
      const dy = height;
      const dz = ring * Math.cos(turn);
      const az = Math.atan2(dx, dz);
      const polar = Math.acos(clamp(dy, -1, 1));
      const tone = 0.28 + 0.22 * Math.sin(9 * az + 14 * polar) * Math.sin(17 * polar - 4 * az);
      const c = mixColor(CONFIG.palette.leafDark, CONFIG.palette.leafLight, tone);

      let bestK = 0;
      let bestDot = -2;
      for (let k = 0; k < roseDirs.length; k++) {
        const rd = roseDirs[k];
        const dot = dx * rd[0] + dy * rd[1] + dz * rd[2];
        if (dot > bestDot) {
          bestDot = dot;
          bestK = k;
        }
      }
      if (bestDot < cos020) {
        dirs.push([dx, dy, dz]);
        cols.push([c[0] * 0.6, c[1] * 0.6, c[2] * 0.6]);
        nearest.push(bestK);
      }
    }

    for (let k = 0; k < roseDirs.length; k++) {
      const axis = roseDirs[k];
      let mineCount = 0;
      for (let i = 0; i < nearest.length; i++) if (nearest[i] === k) mineCount++;
      if (mineCount === 0) continue;
      const pos = new Float32Array(mineCount * 3);
      const nrm = new Float32Array(mineCount * 3);
      const col = new Float32Array(mineCount * 3);
      let w = 0;
      for (let i = 0; i < nearest.length; i++) {
        if (nearest[i] !== k) continue;
        const d = dirs[i];
        const c = cols[i];
        const w3 = w * 3;
        pos[w3] = DOME_CENTER[0] + d[0] * 1.56;
        pos[w3 + 1] = DOME_CENTER[1] + d[1] * 1.56;
        pos[w3 + 2] = DOME_CENTER[2] + d[2] * 1.56;
        nrm[w3] = d[0]; nrm[w3 + 1] = d[1]; nrm[w3 + 2] = d[2];
        col[w3] = c[0]; col[w3 + 1] = c[1]; col[w3 + 2] = c[2];
        w++;
      }
      points.add(pos, nrm, col, LEAF_M);
      points.close(axis, -0.45);
    }

    const cos036 = Math.cos(0.36);
    for (let k = 0; k < CONFIG.leafCount; k++) {
      const azimuth = (TAU * (k + rng.uniform(-0.3, 0.3))) / CONFIG.leafCount;
      const axis = direction(rad(rng.uniform(58, 86)), azimuth);
      let maxLily = -1;
      for (let l = 0; l < lilyDirs.length; l++) {
        const d = dot3(lilyDirs[l], axis);
        if (d > maxLily) maxLily = d;
      }
      if (maxLily > cos036) continue;

      let side = normVec(cross3(axis, [0.0, 1.0, 0.0]));
      const sidePerp = cross3(axis, side);
      const tiltRand = rng.uniform(-0.5, 0.5);
      side = normVec([
        side[0] + tiltRand * sidePerp[0],
        side[1] + tiltRand * sidePerp[1],
        side[2] + tiltRand * sidePerp[2],
      ]);
      const back = cross3(side, axis);
      const length = rng.uniform(0.95, 1.25);
      const width = rng.uniform(0.13, 0.19);
      const ns = Math.max(8, Math.floor(length / spacing));
      const nv = Math.max(5, Math.floor((2 * width) / spacing));
      const jitter = rng.uniform(-0.1, 0.1);

      const grid = new Float32Array(ns * nv * 3);
      const col = new Float32Array(ns * nv * 3);
      const ord = new Float32Array(ns * nv);

      for (let is = 0; is < ns; is++) {
        const s = is / Math.max(1, ns - 1);
        const w = width * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.8)), 0.8);
        const rDist = 1.45 + length * s;
        for (let iv = 0; iv < nv; iv++) {
          const v = -1 + (2 * iv) / Math.max(1, nv - 1);
          const bDist = 0.22 * s * s + 0.05 * Math.abs(v);
          const idx = is * nv + iv;
          const idx3 = idx * 3;
          grid[idx3] = DOME_CENTER[0] + axis[0] * rDist + side[0] * (w * v) + back[0] * bDist;
          grid[idx3 + 1] = DOME_CENTER[1] + axis[1] * rDist + side[1] * (w * v) + back[1] * bDist;
          grid[idx3 + 2] = DOME_CENTER[2] + axis[2] * rDist + side[2] * (w * v) + back[2] * bDist;
          const tone = clamp(0.35 + 0.45 * s - 0.35 * Math.exp(-Math.pow(v / 0.22, 2)) + jitter, 0, 1);
          const c = mixColor(CONFIG.palette.leafDark, CONFIG.palette.leafLight, tone);
          col[idx3] = c[0]; col[idx3 + 1] = c[1]; col[idx3 + 2] = c[2];
          ord[idx] = spreadValue(is, iv);
        }
      }
      points.add(grid, sheetNormals(grid, ns, nv), col, LEAF_M, ord);
      points.close();
    }
  }

  function buildPaper(points, spacing) {
    const stops = [0.0, 0.10, 0.16, 0.50, 0.78, 1.0, 1.2];
    const radii = [0.95, 0.42, 0.36, 1.34, 2.16, 2.76, 3.18];
    const heights = [-5.15, -4.42, -4.10, -2.10, -0.80, 0.02, 0.52];
    const layers = [
      [5, 0.2, 0.0],
      [6, 0.75, 0.09],
    ];
    const edgeRim = [255, 226, 232];

    for (let layer = 0; layer < layers.length; layer++) {
      const [corners, turn, gap] = layers[layer];
      const na = Math.max(24, Math.floor((TAU * 2.5) / spacing));
      const ns = Math.max(24, Math.floor(6.4 / spacing));
      const grid = new Float32Array(ns * na * 3);
      const col = new Float32Array(ns * na * 3);
      const ord = new Float32Array(ns * na);
      const keep = new Uint8Array(ns * na);
      const qs = new Float32Array(ns * na);
      const angles = new Float32Array(na);

      for (let ia = 0; ia < na; ia++) {
        angles[ia] = (TAU * ia) / na;
      }

      for (let is = 0; is < ns; is++) {
        const s = is / Math.max(1, ns - 1);
        const rimBlend = 0.75 * smoothstep(0.975, 0.99, s);
        const sBoost = 0.22 * smoothstep(0.35, 1.0, s);
        for (let ia = 0; ia < na; ia++) {
          const a = angles[ia];
          const wedge = Math.abs((((a / TAU) * corners + turn) % 1.0) * 2 - 1);
          const q = s * (0.84 + (0.25 - 0.05 * layer) * Math.pow(wedge, 1.2));
          const fold = Math.sin(a * corners * 3 + 1.4 * layer) + 0.5 * Math.sin(a * corners * 5 + 2.0);
          let r = interp1D(q, stops, radii) + gap * smoothstep(0.2, 0.8, q);
          r *=
            1 +
            0.040 * fold * smoothstep(0.02, 0.35, q) * (1 - 0.45 * q) +
            0.05 * fold * smoothstep(0.12, 0.0, q);
          const y = interp1D(q, stops, heights) - 0.10 * layer * smoothstep(0.3, 0.9, q);

          const idx = is * na + ia;
          const idx3 = idx * 3;
          grid[idx3] = r * Math.sin(a);
          grid[idx3 + 1] = y;
          grid[idx3 + 2] = r * Math.cos(a);
          qs[idx] = q;

          const tone = clamp(
            0.62 + 0.10 * fold + sBoost - 0.45 * Math.exp(-Math.pow((q - 0.14) / 0.06, 2)),
            0,
            1
          );
          let c = mixColor(CONFIG.palette.paperDark, CONFIG.palette.paperLight, tone);
          c = mixColor(c, edgeRim, rimBlend);
          col[idx3] = c[0]; col[idx3 + 1] = c[1]; col[idx3 + 2] = c[2];

          const sv = spreadValue(is, ia);
          ord[idx] = sv;
          keep[idx] = ((sv * 7.0) % 1.0) < (1.15 * r) / 2.9 ? 1 : 0;
        }
      }

      const nrm = sheetNormals(grid, ns, na);
      const rSplits = 14;
      const cSplits = 24;
      for (let rs = 0; rs < rSplits; rs++) {
        const r0 = Math.floor((rs * ns) / rSplits);
        const r1 = Math.floor(((rs + 1) * ns) / rSplits);
        for (let cs = 0; cs < cSplits; cs++) {
          const c0 = Math.floor((cs * na) / cSplits);
          const c1 = Math.floor(((cs + 1) * na) / cSplits);

          let mCount = 0;
          let qSum = 0;
          let qCount = 0;
          for (let r = r0; r < r1; r++) {
            for (let c = c0; c < c1; c++) {
              const idx = r * na + c;
              qSum += qs[idx];
              qCount++;
              if (keep[idx]) mCount++;
            }
          }
          if (mCount === 0) continue;

          const pPos = new Float32Array(mCount * 3);
          const pNrm = new Float32Array(mCount * 3);
          const pCol = new Float32Array(mCount * 3);
          const pOrd = new Float32Array(mCount);
          let w = 0;
          for (let r = r0; r < r1; r++) {
            for (let c = c0; c < c1; c++) {
              const idx = r * na + c;
              if (!keep[idx]) continue;
              const idx3 = idx * 3;
              const w3 = w * 3;
              pPos[w3] = grid[idx3]; pPos[w3 + 1] = grid[idx3 + 1]; pPos[w3 + 2] = grid[idx3 + 2];
              pNrm[w3] = nrm[idx3]; pNrm[w3 + 1] = nrm[idx3 + 1]; pNrm[w3 + 2] = nrm[idx3 + 2];
              pCol[w3] = col[idx3]; pCol[w3 + 1] = col[idx3 + 1]; pCol[w3 + 2] = col[idx3 + 2];
              pOrd[w] = ord[idx];
              w++;
            }
          }
          points.add(pPos, pNrm, pCol, PAPER_M, pOrd);
          let aSum = 0;
          for (let c = c0; c < c1; c++) aSum += angles[c];
          const middle = aSum / Math.max(1, c1 - c0);
          const inner = qSum / Math.max(1, qCount) < 0.70;
          points.close(inner ? [Math.sin(middle), 0.0, Math.cos(middle)] : [0.0, 0.0, 0.0], -0.15);
        }
      }
    }
  }

  function buildRibbon(points, spacing) {
    const na = Math.max(12, Math.floor((TAU * 0.5) / spacing));
    const nh = Math.max(6, Math.floor(0.34 / spacing));
    const bandGrid = new Float32Array(nh * na * 3);
    const bandCol = new Float32Array(nh * na * 3);
    const bandOrd = new Float32Array(nh * na);

    for (let ih = 0; ih < nh; ih++) {
      const h = -1 + (2 * ih) / Math.max(1, nh - 1);
      const r = 0.44 + 0.03 * Math.cos(h * 2.5);
      const y = -4.22 + 0.17 * h;
      const tone = 0.80 + 0.2 * Math.sin(h * 9);
      const c = mixColor(CONFIG.palette.ribbonDark, CONFIG.palette.ribbonLight, tone);
      for (let ia = 0; ia < na; ia++) {
        const a = (TAU * ia) / na;
        const idx = ih * na + ia;
        const idx3 = idx * 3;
        bandGrid[idx3] = r * Math.sin(a);
        bandGrid[idx3 + 1] = y;
        bandGrid[idx3 + 2] = r * Math.cos(a);
        bandCol[idx3] = c[0]; bandCol[idx3 + 1] = c[1]; bandCol[idx3 + 2] = c[2];
        bandOrd[idx] = spreadValue(ih, ia);
      }
    }
    points.add(bandGrid, sheetNormals(bandGrid, nh, na), bandCol, RIBBON_M, bandOrd);

    const front = [0.0, -4.20, 0.52];
    for (const sign of [-1, 1]) {
      const loop = bezier(
        [[0, 0, 0], [sign * 0.85, 0.80, 0.16], [sign * 1.45, -0.25, 0.20], [0, 0, 0.10]],
        60
      );
      const tail = bezier(
        [[0, 0, 0.05], [sign * 0.20, -0.35, 0.22], [sign * 0.28, -0.75, 0.20], [sign * 0.62, -1.22, 0.30]],
        40
      );
      const specs = [
        [loop, 0.17, true],
        [tail, 0.13, false],
      ];
      for (let sIdx = 0; sIdx < specs.length; sIdx++) {
        const [path, width, isLoop] = specs[sIdx];
        const n = Math.max(4, Math.floor(pathLength(path) / spacing));
        const center = resample(path, n);
        const nv = Math.max(6, Math.floor((2 * width) / spacing));
        const grid = new Float32Array(n * nv * 3);
        const col = new Float32Array(n * nv * 3);
        const ord = new Float32Array(n * nv);

        for (let i = 0; i < n; i++) {
          const t = n > 1 ? i / (n - 1) : 0;
          const iPrev = i === 0 ? 0 : i - 1;
          const iNext = i === n - 1 ? n - 1 : i + 1;
          const denom = i === 0 || i === n - 1 ? 1 : 2;
          const gx = (center[iNext * 3] - center[iPrev * 3]) / denom;
          const gy = (center[iNext * 3 + 1] - center[iPrev * 3 + 1]) / denom;
          const gz = (center[iNext * 3 + 2] - center[iPrev * 3 + 2]) / denom;
          const flat = normVec(cross3([gx, gy, gz], [0.0, 0.0, 1.0]));
          const across = normVec([0.75 * flat[0], 0.75 * flat[1], 0.75 * flat[2] + 0.66]);
          const pinch = isLoop ? smoothstep(1.0, 0.7, t) : 1.0;
          const w = width * (0.35 + 0.65 * smoothstep(0, 0.3, t) * pinch);
          const cx = front[0] + center[i * 3];
          const cy = front[1] + center[i * 3 + 1];
          const cz = front[2] + center[i * 3 + 2];

          for (let iv = 0; iv < nv; iv++) {
            const v = -1 + (2 * iv) / Math.max(1, nv - 1);
            const idx = i * nv + iv;
            const idx3 = idx * 3;
            grid[idx3] = cx + across[0] * w * v;
            grid[idx3 + 1] = cy + across[1] * w * v;
            grid[idx3 + 2] = cz + across[2] * w * v;
            const tone = clamp(0.55 + 0.45 * Math.abs(v) + 0.2 * Math.sin(5 * t), 0, 1);
            const c = mixColor(CONFIG.palette.ribbonDark, CONFIG.palette.ribbonLight, tone);
            col[idx3] = c[0]; col[idx3 + 1] = c[1]; col[idx3 + 2] = c[2];
            ord[idx] = spreadValue(i, iv);
          }
        }
        points.add(grid, sheetNormals(grid, n, nv), col, RIBBON_M, ord);
      }
    }

    const ballRng = new Rng(1);
    const ballCount = 900;
    const ballPos = new Float32Array(ballCount * 3);
    const ballNrm = new Float32Array(ballCount * 3);
    for (let i = 0; i < ballCount; i++) {
      const b = normVec([ballRng.normal(), ballRng.normal(), ballRng.normal()]);
      const i3 = i * 3;
      ballNrm[i3] = b[0]; ballNrm[i3 + 1] = b[1]; ballNrm[i3 + 2] = b[2];
      ballPos[i3] = front[0] + b[0] * 0.13;
      ballPos[i3 + 1] = front[1] + b[1] * 0.15;
      ballPos[i3 + 2] = front[2] + 0.08 + b[2] * 0.11;
    }
    points.add(ballPos, ballNrm, new Float32Array(CONFIG.palette.ribbonLight), RIBBON_M);
    points.close();
  }

  // =========================================================================
  // Lilies (Animated Petals, Dewdrops, Stamens & Pistil)
  // =========================================================================
  class Lilies {
    constructor(axes, spacing) {
      this.STEPS = 320;
      const rng = new Rng(CONFIG.seed + 2);
      this.count = axes.length;
      this.frames = new Float32Array(this.count * 9);
      this.origins = new Float32Array(this.count * 3);
      this.size = new Float32Array(this.count);
      this.offset = new Float32Array(this.count);

      for (let i = 0; i < this.count; i++) {
        const a = axes[i];
        const fr = flowerFrame(a, rng.uniform(0, TAU));
        this.frames.set(fr, i * 9);
        this.origins[i * 3] = DOME_CENTER[0] + a[0] * 1.80;
        this.origins[i * 3 + 1] = DOME_CENTER[1] + a[1] * 1.80;
        this.origins[i * 3 + 2] = DOME_CENTER[2] + a[2] * 1.80;
        this.size[i] = rng.uniform(0.95, 1.06);
        this.offset[i] = rng.uniform(0, TAU);
      }

      const lilyParts = [];
      this.chunks = [];
      let start = 0;

      for (let lily = 0; lily < this.count; lily++) {
        const parts = [];
        for (let k = 0; k < 6; k++) {
          parts.push(this._petal(lily, k, rng, spacing));
          parts.push(this._dew(lily, k, rng, spacing));
        }

        let total = 0;
        for (let p = 0; p < parts.length; p++) total += parts[p].count;
        const rank = new Int32Array(total);
        const ord = new Float32Array(total);
        let off = 0;
        for (let p = 0; p < parts.length; p++) {
          ord.set(parts[p].order, off);
          off += parts[p].count;
        }
        for (let i = 0; i < total; i++) rank[i] = i;
        rank.sort((a, b) => ord[a] - ord[b]);

        const merged = {
          count: total,
          lily: new Uint16Array(total),
          row: new Uint16Array(total),
          step: new Uint16Array(total),
          phi: new Float32Array(total),
          across: new Float32Array(total),
          lift: new Float32Array(total),
          tiltV: new Float32Array(total),
          tiltS: new Float32Array(total),
          color: new Float32Array(total * 3),
          material: new Uint8Array(total),
        };

        // Flatten parts then sort by rank
        const flat = {
          lily: new Uint16Array(total),
          row: new Uint16Array(total),
          step: new Uint16Array(total),
          phi: new Float32Array(total),
          across: new Float32Array(total),
          lift: new Float32Array(total),
          tiltV: new Float32Array(total),
          tiltS: new Float32Array(total),
          color: new Float32Array(total * 3),
          material: new Uint8Array(total),
        };
        off = 0;
        for (let p = 0; p < parts.length; p++) {
          const pt = parts[p];
          flat.lily.set(pt.lily, off);
          flat.row.set(pt.row, off);
          flat.step.set(pt.step, off);
          flat.phi.set(pt.phi, off);
          flat.across.set(pt.across, off);
          flat.lift.set(pt.lift, off);
          flat.tiltV.set(pt.tiltV, off);
          flat.tiltS.set(pt.tiltS, off);
          flat.color.set(pt.color, off * 3);
          flat.material.set(pt.material, off);
          off += pt.count;
        }

        for (let i = 0; i < total; i++) {
          const r = rank[i];
          merged.lily[i] = flat.lily[r];
          merged.row[i] = flat.row[r];
          merged.step[i] = flat.step[r];
          merged.phi[i] = flat.phi[r];
          merged.across[i] = flat.across[r];
          merged.lift[i] = flat.lift[r];
          merged.tiltV[i] = flat.tiltV[r];
          merged.tiltS[i] = flat.tiltS[r];
          merged.color[i * 3] = flat.color[r * 3];
          merged.color[i * 3 + 1] = flat.color[r * 3 + 1];
          merged.color[i * 3 + 2] = flat.color[r * 3 + 2];
          merged.material[i] = flat.material[r];
        }

        lilyParts.push(merged);
        const ax = axes[lily];
        this.chunks.push({
          start,
          count: total,
          cx: this.origins[lily * 3] + ax[0] * 0.45,
          cy: this.origins[lily * 3 + 1] + ax[1] * 0.45,
          cz: this.origins[lily * 3 + 2] + ax[2] * 0.45,
          radius: 1.30,
          ax: ax[0], ay: ax[1], az: ax[2],
          hidden: -0.75,
        });
        start += total;
      }

      this.petals = start;
      this.lily = new Uint16Array(start);
      this.row = new Uint16Array(start);
      this.step = new Uint16Array(start);
      this.across = new Float32Array(start);
      this.lift = new Float32Array(start);
      this.tiltV = new Float32Array(start);
      this.tiltS = new Float32Array(start);
      this.cosPhi = new Float32Array(start);
      this.sinPhi = new Float32Array(start);
      const petalCol = new Float32Array(start * 3);
      const petalMat = new Uint8Array(start);

      let off = 0;
      for (let i = 0; i < lilyParts.length; i++) {
        const m = lilyParts[i];
        this.lily.set(m.lily, off);
        this.row.set(m.row, off);
        this.step.set(m.step, off);
        this.across.set(m.across, off);
        this.lift.set(m.lift, off);
        this.tiltV.set(m.tiltV, off);
        this.tiltS.set(m.tiltS, off);
        for (let j = 0; j < m.count; j++) {
          this.cosPhi[off + j] = Math.cos(m.phi[j]);
          this.sinPhi[off + j] = Math.sin(m.phi[j]);
        }
        petalCol.set(m.color, off * 3);
        petalMat.set(m.material, off);
        off += m.count;
      }

      const st = this._stamens(spacing * 1.35);
      this.stamenPos = st.pos;
      this.stamenNrm = st.nrm;
      this.stamenCount = st.count;

      for (let lily = 0; lily < this.count; lily++) {
        const ax = axes[lily];
        this.chunks.push({
          start,
          count: st.count,
          cx: this.origins[lily * 3] + ax[0] * 0.45,
          cy: this.origins[lily * 3 + 1] + ax[1] * 0.45,
          cz: this.origins[lily * 3 + 2] + ax[2] * 0.45,
          radius: 0.70,
          ax: ax[0], ay: ax[1], az: ax[2],
          hidden: -0.75,
        });
        start += st.count;
      }

      this.totalPoints = start;
      this.color = new Float32Array(start * 3);
      this.material = new Uint8Array(start);
      this.owner = new Uint16Array(start);

      this.color.set(petalCol, 0);
      this.material.set(petalMat, 0);
      this.owner.set(this.lily, 0);

      for (let lily = 0; lily < this.count; lily++) {
        const base = this.petals + lily * st.count;
        this.color.set(st.col, base * 3);
        this.material.set(st.mat, base);
        this.owner.fill(lily, base, base + st.count);
      }

      // Preallocate curve buffers (2 * count rows x 321 steps)
      this.numCurveRows = this.count * 2;
      const stride = this.STEPS + 1;
      this.curveSin = new Float32Array(this.numCurveRows * stride);
      this.curveCos = new Float32Array(this.numCurveRows * stride);
      this.curveR = new Float32Array(this.numCurveRows * stride);
      this.curveH = new Float32Array(this.numCurveRows * stride);
      this.curveClosed = new Float32Array(stride);
      this.curveOpen0 = new Float32Array(stride);
      this.curveOpen1 = new Float32Array(stride);
      const knots = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
      const closedVals = [24, 14, 4, -4, -10, -15];
      const open0Vals = [22, 38, 56, 76, 108, 158];
      const open1Vals = [26, 43, 64, 88, 124, 176];
      for (let i = 0; i <= this.STEPS; i++) {
        const s = i / this.STEPS;
        this.curveClosed[i] = interp1D(s, knots, closedVals);
        this.curveOpen0[i] = interp1D(s, knots, open0Vals);
        this.curveOpen1[i] = interp1D(s, knots, open1Vals);
      }
      this.worldFrames = new Float32Array(this.count * 9);
      this.worldOrigins = new Float32Array(this.count * 3);
    }

    _surface(s, v, width, wavePhase) {
      const shape = Math.pow(Math.max(Math.sin(Math.PI * Math.pow(0.07 + 0.93 * s, 0.95)), 0.0), 0.80);
      const signV = v > 0 ? 1 : v < 0 ? -1 : 0;
      const wave = 17 * s + wavePhase + 1.2 * signV;
      let lift = (0.17 * v * v - 0.055 * Math.exp(-Math.pow(v / 0.16, 2))) * shape * (width / 0.29);
      lift += 0.050 * Math.sin(wave) * Math.pow(Math.abs(v), 2.5) * shape;
      const tiltV = -(
        0.80 * v +
        0.55 * signV * Math.exp(-Math.pow((Math.abs(v) - 0.12) / 0.14, 2)) +
        0.10 * Math.sin(v * 30.0) * (1 - v * v)
      );
      const tiltS = -0.48 * Math.cos(wave) * Math.pow(Math.abs(v), 2.5);
      return [shape, lift, tiltV, tiltS];
    }

    _petalColor(s, v) {
      const p = CONFIG.palette;
      const signV = v > 0 ? 1 : v < 0 ? -1 : 0;
      const edge = 0.80 + 0.06 * Math.sin(23 * s + 2.0 * signV) - 0.22 * smoothstep(0.55, 1.0, s);
      const blush = smoothstep(edge + 0.14, edge - 0.40, Math.abs(v)) * (0.25 + 0.75 * smoothstep(1.04, 0.62, s));
      let c = mixColor(p.lilyWhite, p.lilyPink, blush);
      const heart = Math.exp(-Math.pow(v / (0.46 - 0.22 * s), 2)) * smoothstep(1.02, 0.50, s);
      c = mixColor(c, p.lilyDeep, 0.80 * heart);
      const vein = 0.5 + 0.5 * Math.cos(v * 30.0 * (1.0 - 0.15 * s));
      c = mixColor(c, p.lilyDeep, 0.20 * vein * vein * vein * blush);
      const rib = Math.exp(-Math.pow(v / 0.055, 2)) * smoothstep(0.95, 0.60, s);
      c = mixColor(c, p.lilyWhite, 0.28 * rib);
      const nectar = smoothstep(0.30, 0.12, s) * Math.exp(-Math.pow(v / 0.30, 2));
      c = mixColor(c, p.lilyWhite, 0.55 * smoothstep(0.26, 0.10, s));
      c = mixColor(c, p.lilyThroat, nectar);
      const baseMul = 0.60 + 0.40 * smoothstep(0.0, 0.20, s);
      return [c[0] * baseMul, c[1] * baseMul, c[2] * baseMul];
    }

    _petal(lily, k, rng, spacing) {
      const kind = k % 2;
      const width = kind ? CONFIG.sepalWidth : CONFIG.petalWidth;
      this.wavePhase = rng.uniform(0, TAU);
      const ns = Math.max(8, Math.floor(CONFIG.lilyLength / spacing));
      const nv = Math.max(7, Math.floor((2 * width) / spacing));
      const freckles = kind ? 30 : 46;
      const fs = new Float32Array(freckles);
      const fv = new Float32Array(freckles);
      const fSize = new Float32Array(freckles);
      for (let f = 0; f < freckles; f++) {
        fs[f] = 0.16 + 0.48 * Math.pow(rng.random(), 0.9);
        fv[f] = rng.uniform(-0.70, 0.70);
        fSize[f] = rng.uniform(0.010, 0.018);
      }

      const count = ns * nv;
      const across = new Float32Array(count);
      const lift = new Float32Array(count);
      const tiltV = new Float32Array(count);
      const tiltS = new Float32Array(count);
      const step = new Uint16Array(count);
      const color = new Float32Array(count * 3);
      const order = new Float32Array(count);

      for (let is = 0; is < ns; is++) {
        const s = is / Math.max(1, ns - 1);
        const st = Math.round(s * this.STEPS);
        for (let iv = 0; iv < nv; iv++) {
          const v = -1 + (2 * iv) / Math.max(1, nv - 1);
          const [shape, lf, tv, ts] = this._surface(s, v, width, this.wavePhase);
          let col = this._petalColor(s, v);

          let peak = 0;
          let bestDs = 0;
          let bestDv = 0;
          let bestSize = 1;
          for (let f = 0; f < freckles; f++) {
            const ds = ((s - fs[f]) * CONFIG.lilyLength) / 1.5;
            const dv = (v - fv[f]) * width;
            const sz = fSize[f];
            const bump = Math.exp(-(ds * ds + dv * dv) / (sz * sz));
            if (bump > peak) {
              peak = bump;
              bestDs = ds;
              bestDv = dv;
              bestSize = sz;
            }
          }

          const idx = is * nv + iv;
          const idx3 = idx * 3;
          across[idx] = v * shape * width;
          lift[idx] = lf + 0.014 * peak;
          tiltV[idx] = tv + (0.9 * peak * bestDv) / bestSize;
          tiltS[idx] = ts + (0.9 * peak * bestDs) / bestSize;
          step[idx] = st;
          col = mixColor(col, CONFIG.palette.lilySpot, 0.92 * Math.min(1.25 * peak, 1.0));
          color[idx3] = col[0];
          color[idx3 + 1] = col[1];
          color[idx3 + 2] = col[2];
          order[idx] = spreadValue(is, iv);
        }
      }

      return this._fields(lily, k, step, across, lift, tiltV, tiltS, color, LILY_M, order);
    }

    _dew(lily, k, rng, spacing) {
      const width = k % 2 ? CONFIG.sepalWidth : CONFIG.petalWidth;
      const dCount = CONFIG.dewPerPetal;
      const atS = new Float32Array(dCount);
      const atV = new Float32Array(dCount);
      const radii = new Float32Array(dCount);
      for (let i = 0; i < dCount; i++) atS[i] = rng.uniform(0.34, 0.90);
      for (let i = 0; i < dCount; i++) atV[i] = rng.uniform(-0.75, 0.75);
      for (let i = 0; i < dCount; i++) radii[i] = rng.uniform(0.016, 0.034);

      const n = Math.max(5, Math.floor((2 * 0.034) / (spacing * 0.8)));
      const diskA = [];
      const diskB = [];
      for (let ia = 0; ia < n; ia++) {
        const a = -1 + (2 * ia) / Math.max(1, n - 1);
        for (let ib = 0; ib < n; ib++) {
          const b = -1 + (2 * ib) / Math.max(1, n - 1);
          if (Math.hypot(a, b) <= 1.0) {
            diskA.push(a);
            diskB.push(b);
          }
        }
      }

      const perDrop = diskA.length;
      const count = dCount * perDrop;
      const step = new Uint16Array(count);
      const across = new Float32Array(count);
      const lift = new Float32Array(count);
      const tiltV = new Float32Array(count);
      const tiltS = new Float32Array(count);
      const color = new Float32Array(count * 3);
      const order = new Float32Array(count);
      const glintWhite = [255, 250, 255];

      for (let d = 0; d < dCount; d++) {
        const [shape, baseLift] = this._surface(atS[d], atV[d], width, this.wavePhase);
        const baseCol = this._petalColor(atS[d], atV[d]);
        const r = radii[d];
        const baseAcross = atV[d] * shape * width;
        for (let p = 0; p < perDrop; p++) {
          const a = diskA[p];
          const b = diskB[p];
          const s = clamp(atS[d] + (a * r) / CONFIG.lilyLength, 0, 1);
          const dome = Math.sqrt(Math.max(1.0 - a * a - b * b, 0.0));
          const c = mixColor(baseCol, glintWhite, 0.12 + 0.50 * smoothstep(0.2, 1.0, -a));
          const shade = 0.74 + 0.26 * dome;
          const idx = d * perDrop + p;
          const idx3 = idx * 3;
          step[idx] = Math.round(s * this.STEPS);
          across[idx] = baseAcross + b * r;
          lift[idx] = baseLift + 0.008 + 0.75 * r * dome;
          tiltV[idx] = 1.1 * b;
          tiltS[idx] = 1.1 * a;
          color[idx3] = c[0] * shade;
          color[idx3 + 1] = c[1] * shade;
          color[idx3 + 2] = c[2] * shade;
          order[idx] = idx / count;
        }
      }

      return this._fields(lily, k, step, across, lift, tiltV, tiltS, color, DEW_M, order);
    }

    _fields(lilyVal, k, step, across, lift, tiltV, tiltS, color, materialVal, order) {
      const count = step.length;
      const lily = new Uint16Array(count);
      lily.fill(lilyVal);
      const row = new Uint16Array(count);
      row.fill(lilyVal * 2 + (k % 2));
      const phi = new Float32Array(count);
      phi.fill((TAU * k) / 6);
      const material = new Uint8Array(count);
      material.fill(materialVal);
      return { count, lily, row, step, phi, across, lift, tiltV, tiltS, color, material, order };
    }

    _stamens(spacing) {
      const pts = new Points();
      const up = [0.0, 1.0, 0.0];
      const ballRng = new Rng(2);
      for (let k = 0; k < 7; k++) {
        const angle = (TAU * (k + 0.5)) / 6;
        const isPistil = k === 6;
        const out = [Math.cos(angle), 0, Math.sin(angle)];
        const reach = isPistil ? 0.90 : 0.72;
        const spread = isPistil ? 0.14 : 0.46;
        const path = bezier(
          [
            [0, 0.05, 0],
            [out[0] * 0.17 * spread, reach * 0.4, out[2] * 0.17 * spread],
            [out[0] * 0.38 * spread, reach * 0.8, out[2] * 0.38 * spread],
            [out[0] * spread, reach, out[2] * spread],
          ],
          24
        );
        const radProfile = isPistil ? [0.022, 0.018, 0.020] : [0.018, 0.013, 0.009];
        const stem = tube(path, radProfile, spacing * 0.8);
        pts.add(stem.pos, stem.nrm, new Float32Array(CONFIG.palette.filament), STAMEN_M);

        if (isPistil) {
          const bCount = 900;
          const bPos = new Float32Array(bCount * 3);
          const bNrm = new Float32Array(bCount * 3);
          const px = path[path.length - 3];
          const py = path[path.length - 2];
          const pz = path[path.length - 1];
          for (let i = 0; i < bCount; i++) {
            const b = normVec([ballRng.normal(), ballRng.normal(), ballRng.normal()]);
            const lobes = 1.0 + 0.22 * Math.cos(3 * Math.atan2(b[2], b[0]));
            const i3 = i * 3;
            bNrm[i3] = b[0]; bNrm[i3 + 1] = b[1]; bNrm[i3 + 2] = b[2];
            bPos[i3] = px + b[0] * 0.058 * lobes;
            bPos[i3 + 1] = py + b[1] * 0.035 * lobes;
            bPos[i3 + 2] = pz + b[2] * 0.058 * lobes;
          }
          pts.add(bPos, bNrm, new Float32Array(CONFIG.palette.stigma), STAMEN_M);
        } else {
          const tangent = cross3(up, out);
          const px = path[path.length - 3];
          const py = path[path.length - 2];
          const pz = path[path.length - 1];
          const bar = new Float32Array(14 * 3);
          for (let i = 0; i < 14; i++) {
            const along = -1 + (2 * i) / 13;
            const i3 = i * 3;
            bar[i3] = px + 0.100 * along * tangent[0];
            bar[i3 + 1] = py - 0.030 * along * along;
            bar[i3 + 2] = pz + 0.100 * along * tangent[2];
          }
          const anther = tube(bar, [0.016, 0.036, 0.040, 0.036, 0.016], spacing * 0.7);
          pts.add(anther.pos, anther.nrm, new Float32Array(CONFIG.palette.anther), STAMEN_M);
        }
      }
      pts.close();
      return pts.build();
    }

    updateCurvesAndTurn(bloom, turn) {
      const stride = this.STEPS + 1;
      const stepLen = CONFIG.lilyLength / this.STEPS;
      for (let lily = 0; lily < this.count; lily++) {
        const b = bloom[lily];
        for (let kind = 0; kind < 2; kind++) {
          const openArr = kind ? this.curveOpen1 : this.curveOpen0;
          const rowBase = (lily * 2 + kind) * stride;
          let rCum = 0;
          let hCum = 0;
          for (let s = 0; s < stride; s++) {
            const theta = rad(this.curveClosed[s] + (openArr[s] - this.curveClosed[s]) * b);
            const sn = Math.sin(theta);
            const cs = Math.cos(theta);
            rCum += sn * stepLen;
            hCum += cs * stepLen;
            const idx = rowBase + s;
            this.curveSin[idx] = sn;
            this.curveCos[idx] = cs;
            this.curveR[idx] = Math.max(0.05 + rCum, 0.01);
            this.curveH[idx] = hCum;
          }
        }

        // worldFrames[lily] = frames[lily] @ turn
        const fBase = lily * 9;
        for (let r = 0; r < 3; r++) {
          const f0 = this.frames[fBase + r * 3];
          const f1 = this.frames[fBase + r * 3 + 1];
          const f2 = this.frames[fBase + r * 3 + 2];
          for (let c = 0; c < 3; c++) {
            this.worldFrames[fBase + r * 3 + c] =
              f0 * turn[c] + f1 * turn[3 + c] + f2 * turn[6 + c];
          }
        }

        // worldOrigins[lily] = origins[lily] @ turn
        const oBase = lily * 3;
        const ox = this.origins[oBase];
        const oy = this.origins[oBase + 1];
        const oz = this.origins[oBase + 2];
        this.worldOrigins[oBase] = ox * turn[0] + oy * turn[3] + oz * turn[6];
        this.worldOrigins[oBase + 1] = ox * turn[1] + oy * turn[4] + oz * turn[7];
        this.worldOrigins[oBase + 2] = ox * turn[2] + oy * turn[5] + oz * turn[8];
      }
      this.currentBloom = bloom;
    }

    placePoint(id, outPos, outIdx) {
      const stride = this.STEPS + 1;
      if (id < this.petals) {
        const lily = this.lily[id];
        const key = this.row[id] * stride + this.step[id];
        const lift = this.lift[id];
        const sn = this.curveSin[key];
        const cs = this.curveCos[key];
        const radial = this.curveR[key] - lift * cs;
        const height = this.curveH[key] + lift * sn;
        const across = this.across[id] * (0.55 + 0.45 * this.currentBloom[lily]);
        const c = this.cosPhi[id];
        const s = this.sinPhi[id];
        const sz = this.size[lily];
        const lx = (radial * c - across * s) * sz;
        const ly = height * sz;
        const lz = (radial * s + across * c) * sz;
        const f = lily * 9;
        const o = lily * 3;
        outPos[outIdx] =
          lx * this.worldFrames[f] + ly * this.worldFrames[f + 3] + lz * this.worldFrames[f + 6] + this.worldOrigins[o];
        outPos[outIdx + 1] =
          lx * this.worldFrames[f + 1] + ly * this.worldFrames[f + 4] + lz * this.worldFrames[f + 7] + this.worldOrigins[o + 1];
        outPos[outIdx + 2] =
          lx * this.worldFrames[f + 2] + ly * this.worldFrames[f + 5] + lz * this.worldFrames[f + 8] + this.worldOrigins[o + 2];
      } else {
        const rel = id - this.petals;
        const lily = Math.floor(rel / this.stamenCount);
        const point = rel - lily * this.stamenCount;
        const grow = 0.35 + 0.65 * this.currentBloom[lily];
        const grow2 = grow * grow;
        const sz = this.size[lily];
        const p3 = point * 3;
        const lx = this.stamenPos[p3] * grow2 * sz;
        const ly = this.stamenPos[p3 + 1] * grow * sz;
        const lz = this.stamenPos[p3 + 2] * grow2 * sz;
        const f = lily * 9;
        const o = lily * 3;
        outPos[outIdx] =
          lx * this.worldFrames[f] + ly * this.worldFrames[f + 3] + lz * this.worldFrames[f + 6] + this.worldOrigins[o];
        outPos[outIdx + 1] =
          lx * this.worldFrames[f + 1] + ly * this.worldFrames[f + 4] + lz * this.worldFrames[f + 7] + this.worldOrigins[o + 1];
        outPos[outIdx + 2] =
          lx * this.worldFrames[f + 2] + ly * this.worldFrames[f + 5] + lz * this.worldFrames[f + 8] + this.worldOrigins[o + 2];
      }
    }

    normalPoint(id, outNrm, outIdx) {
      const stride = this.STEPS + 1;
      let lx, ly, lz, lily;
      if (id < this.petals) {
        lily = this.lily[id];
        const key = this.row[id] * stride + this.step[id];
        const sn = this.curveSin[key];
        const cs = this.curveCos[key];
        const along = this.tiltS[id];
        const side = this.tiltV[id];
        const radial = along * sn - cs;
        const height = sn + along * cs;
        const c = this.cosPhi[id];
        const s = this.sinPhi[id];
        lx = radial * c - side * s;
        ly = height;
        lz = radial * s + side * c;
      } else {
        const rel = id - this.petals;
        lily = Math.floor(rel / this.stamenCount);
        const point = rel - lily * this.stamenCount;
        const p3 = point * 3;
        lx = this.stamenNrm[p3];
        ly = this.stamenNrm[p3 + 1];
        lz = this.stamenNrm[p3 + 2];
      }
      const f = lily * 9;
      const wx = lx * this.worldFrames[f] + ly * this.worldFrames[f + 3] + lz * this.worldFrames[f + 6];
      const wy = lx * this.worldFrames[f + 1] + ly * this.worldFrames[f + 4] + lz * this.worldFrames[f + 7];
      const wz = lx * this.worldFrames[f + 2] + ly * this.worldFrames[f + 5] + lz * this.worldFrames[f + 8];
      const len = Math.hypot(wx, wy, wz) || 1e-9;
      outNrm[outIdx] = wx / len;
      outNrm[outIdx + 1] = wy / len;
      outNrm[outIdx + 2] = wz / len;
    }
  }

  // =========================================================================
  // Blue Morpho Butterfly
  // =========================================================================
  class Butterfly {
    constructor(spacing) {
      const half = CONFIG.butterflySpan / 2;
      const step = (spacing * 0.75) / half;
      const foreAngles = [-12, 2, 22, 42, 58, 72];
      const foreVals = [0.40, 0.74, 0.96, 1.08, 0.80, 0.0];
      const hindAngles = [-84, -70, -48, -28, -8, 6];
      const hindVals = [0.0, 0.55, 0.80, 0.80, 0.66, 0.0];

      const wingX = [];
      const wingZ = [];
      const wingCol = [];

      for (let x = step * 0.5; x < 1.1; x += step) {
        for (let z = -1.1; z < 1.1; z += step) {
          const r = Math.hypot(x, z);
          const a = deg(Math.atan2(z, x));
          const fore = interp1D(a, foreAngles, foreVals);
          const hind = interp1D(a, hindAngles, hindVals);
          const limit = Math.max(fore, hind);
          if (r < limit && limit > 0) {
            const q = r / limit;
            let c = mixColor(CONFIG.palette.morphoLight, CONFIG.palette.morphoBlue, smoothstep(0.10, 0.62, q));
            c = mixColor(c, CONFIG.palette.morphoEdge, smoothstep(0.80, 0.88, q));
            if (Math.sin(a * 0.42) > 0.75) {
              c = mixColor(c, [230, 240, 255], smoothstep(0.90, 0.93, q));
            }
            wingX.push(x * half);
            wingZ.push(z * half);
            wingCol.push(c[0], c[1], c[2]);
          }
        }
      }

      this.wingCount = wingX.length;
      this.wingX = Float32Array.from(wingX);
      this.wingZ = Float32Array.from(wingZ);

      const bodyParts = [
        tube(
          Float32Array.from([0, 0, -0.52 * half, 0, 0.02 * half, 0, 0, 0.02 * half, 0.46 * half]),
          [0.02 * half, 0.06 * half, 0.07 * half, 0.10 * half, 0.07 * half, 0.05 * half],
          spacing * 0.6
        ),
      ];
      for (const sign of [-1, 1]) {
        bodyParts.push(
          tube(
            Float32Array.from([
              0, 0.03 * half, 0.42 * half,
              sign * 0.12 * half, 0.12 * half, 0.62 * half,
              sign * 0.24 * half, 0.16 * half, 0.80 * half,
            ]),
            [0.012],
            spacing * 0.6
          )
        );
      }

      let bodyCount = 0;
      for (let i = 0; i < bodyParts.length; i++) bodyCount += bodyParts[i].count;
      this.bodyCount = bodyCount;
      this.bodyPos = new Float32Array(bodyCount * 3);
      this.bodyNrm = new Float32Array(bodyCount * 3);
      let off = 0;
      for (let i = 0; i < bodyParts.length; i++) {
        this.bodyPos.set(bodyParts[i].pos, off * 3);
        this.bodyNrm.set(bodyParts[i].nrm, off * 3);
        off += bodyParts[i].count;
      }

      this.count = this.wingCount * 2 + this.bodyCount;
      this.color = new Float32Array(this.count * 3);
      this.material = new Uint8Array(this.count);
      this.material.fill(WING_M);

      const wc = Float32Array.from(wingCol);
      this.color.set(wc, 0);
      this.color.set(wc, this.wingCount * 3);
      for (let i = 0; i < this.bodyCount; i++) {
        const idx = (this.wingCount * 2 + i) * 3;
        this.color[idx] = 92;
        this.color[idx + 1] = 70;
        this.color[idx + 2] = 62;
      }

      this.worldPos = new Float32Array(this.count * 3);
      this.worldNrm = new Float32Array(this.count * 3);
    }

    static path(seconds) {
      const phase = (TAU * seconds) / CONFIG.loopSeconds;
      const early = CONFIG.introSeconds > 0 ? Math.max(0.0, -seconds / CONFIG.introSeconds) : 0.0;
      const orbit = phase - TAU * CONFIG.introTurns * Math.pow(early, 1.6);
      const height = 2.15 + 0.28 * Math.sin(2 * phase + 0.6) + 0.10 * Math.sin(5 * phase);
      return [
        2.30 * Math.sin(orbit) - 5.0 * Math.pow(early, 7),
        height - 6.6 * Math.pow(early, 1.4),
        (1.9 + 0.5 * early) * Math.cos(orbit),
      ];
    }

    updatePose(seconds, cxTilt, sxTilt) {
      const phase = (TAU * seconds) / CONFIG.loopSeconds;
      const beat = Math.sin(CONFIG.butterflyFlaps * phase);
      const flap = rad(24 + 40 * beat);
      const c = Math.cos(flap);
      const s = Math.sin(flap);

      const pPrev = Butterfly.path(seconds - 0.04);
      const pNext = Butterfly.path(seconds + 0.04);
      const ahead = normVec([
        pNext[0] - pPrev[0],
        (pNext[1] - pPrev[1]) * 0.6,
        pNext[2] - pPrev[2],
      ]);
      const side = normVec(cross3([-0.15, 1.0, 0.75], ahead));
      const up = cross3(ahead, side);
      const where = Butterfly.path(seconds);
      where[1] -= 0.05 * beat;

      // Combine local frame with camera tilt view.T
      const rot = [
        side[0], side[1] * cxTilt - side[2] * sxTilt, side[1] * sxTilt + side[2] * cxTilt,
        up[0], up[1] * cxTilt - up[2] * sxTilt, up[1] * sxTilt + up[2] * cxTilt,
        ahead[0], ahead[1] * cxTilt - ahead[2] * sxTilt, ahead[1] * sxTilt + ahead[2] * cxTilt,
      ];
      const wx = where[0];
      const wy = where[1] * cxTilt - where[2] * sxTilt;
      const wz = where[1] * sxTilt + where[2] * cxTilt;

      const rightNrmX = -s * rot[0] + c * rot[3];
      const rightNrmY = -s * rot[1] + c * rot[4];
      const rightNrmZ = -s * rot[2] + c * rot[5];
      const leftNrmX = s * rot[0] + c * rot[3];
      const leftNrmY = s * rot[1] + c * rot[4];
      const leftNrmZ = s * rot[2] + c * rot[5];

      const wCount = this.wingCount;
      for (let i = 0; i < wCount; i++) {
        const x = this.wingX[i];
        const z = this.wingZ[i];
        const rx = x * c;
        const ry = x * s;

        const r3 = i * 3;
        this.worldPos[r3] = rx * rot[0] + ry * rot[3] + z * rot[6] + wx;
        this.worldPos[r3 + 1] = rx * rot[1] + ry * rot[4] + z * rot[7] + wy;
        this.worldPos[r3 + 2] = rx * rot[2] + ry * rot[5] + z * rot[8] + wz;
        this.worldNrm[r3] = rightNrmX;
        this.worldNrm[r3 + 1] = rightNrmY;
        this.worldNrm[r3 + 2] = rightNrmZ;

        const l3 = (wCount + i) * 3;
        const lx = -rx;
        this.worldPos[l3] = lx * rot[0] + ry * rot[3] + z * rot[6] + wx;
        this.worldPos[l3 + 1] = lx * rot[1] + ry * rot[4] + z * rot[7] + wy;
        this.worldPos[l3 + 2] = lx * rot[2] + ry * rot[5] + z * rot[8] + wz;
        this.worldNrm[l3] = leftNrmX;
        this.worldNrm[l3 + 1] = leftNrmY;
        this.worldNrm[l3 + 2] = leftNrmZ;
      }

      const bOff = wCount * 2;
      for (let i = 0; i < this.bodyCount; i++) {
        const i3 = i * 3;
        const d3 = (bOff + i) * 3;
        const px = this.bodyPos[i3], py = this.bodyPos[i3 + 1], pz = this.bodyPos[i3 + 2];
        const nx = this.bodyNrm[i3], ny = this.bodyNrm[i3 + 1], nz = this.bodyNrm[i3 + 2];
        this.worldPos[d3] = px * rot[0] + py * rot[3] + pz * rot[6] + wx;
        this.worldPos[d3 + 1] = px * rot[1] + py * rot[4] + pz * rot[7] + wy;
        this.worldPos[d3 + 2] = px * rot[2] + py * rot[5] + pz * rot[8] + wz;
        this.worldNrm[d3] = nx * rot[0] + ny * rot[3] + nz * rot[6];
        this.worldNrm[d3 + 1] = nx * rot[1] + ny * rot[4] + nz * rot[7];
        this.worldNrm[d3 + 2] = nx * rot[2] + ny * rot[5] + nz * rot[8];
      }
    }
  }

  // =========================================================================
  // Intro Dust Trail
  // =========================================================================
  class Intro {
    constructor(width, height, arrive, weight, trailX, trailY, dots) {
      const rng = new Rng(5);
      this.width = width;
      this.height = height;
      const n = arrive.length;
      this.arrive = new Float32Array(n);
      const score = new Float32Array(n);

      for (let i = 0; i < n; i++) {
        const jitter = rng.uniform(-0.03, 0.03);
        this.arrive[i] =
          CONFIG.introFlight + clamp(arrive[i] + jitter, 0.0, 1.0) * (0.98 - CONFIG.introFlight);
        score[i] = rng.random() / weight[i];
      }

      const dotCount = Math.min(n, dots);
      const indices = new Int32Array(n);
      for (let i = 0; i < n; i++) indices[i] = i;
      indices.sort((a, b) => score[a] - score[b]);

      this.pick = indices.slice(0, dotCount);
      this.pick.sort((a, b) => a - b);

      this.startX = new Float32Array(dotCount);
      this.startY = new Float32Array(dotCount);
      this.driftX = new Float32Array(dotCount);
      this.driftY = new Float32Array(dotCount);

      const moments = new Float32Array(trailX.length);
      for (let i = 0; i < trailX.length; i++) {
        moments[i] = i / Math.max(1, trailX.length - 1);
      }

      for (let i = 0; i < dotCount; i++) {
        const pIdx = this.pick[i];
        const launch = this.arrive[pIdx] - CONFIG.introFlight;
        this.startX[i] = interp1D(launch, moments, trailX) + rng.normal(0, 0.022 * width);
        this.startY[i] = interp1D(launch, moments, trailY) + rng.normal(0, 0.022 * width);
        this.driftX[i] = rng.normal(0, 0.10) * width;
        this.driftY[i] = rng.uniform(0.02, 0.16) * width;
      }
    }

    draw(buf32, width, height, t, scene) {
      const refW = Math.min(width, height * (1080 / 1920));
      const dot = Math.max(1, Math.round((CONFIG.introDotSize * refW) / 1080));
      const dust = CONFIG.palette.dust;
      const tmpPos = [0, 0, 0];
      const invFlight = 1.0 / CONFIG.introFlight;

      for (let i = 0; i < this.pick.length; i++) {
        const id = this.pick[i];
        const p = 1.0 + (t - this.arrive[id]) * invFlight;
        if (p <= 0 || p >= 1) continue;

        scene.getBouquetWorldPos(id, tmpPos);
        const depth = CONFIG.cameraDistance - tmpPos[2];
        if (depth <= 0.1) continue;
        const scale = (scene.focal * scene.zoom) / depth;
        const tx = scene.cx + scale * (tmpPos[0] - scene.panX);
        const ty = scene.cy - scale * (tmpPos[1] - scene.panY);

        const ease = p * p * (3.0 - 2.0 * p);
        const arc = Math.sin(Math.PI * p);
        const x = Math.round(this.startX[i] * (1 - ease) + tx * ease + this.driftX[i] * arc);
        const y = Math.round(this.startY[i] * (1 - ease) + ty * ease + this.driftY[i] * arc);
        if (x < 0 || y < 0 || x >= width - dot || y >= height - dot) continue;

        const c3 = id * 3;
        let r = scene.color[c3];
        let g = scene.color[c3 + 1];
        let b = scene.color[c3 + 2];
        const peak = Math.max(r, g, b, 1.0);
        const boost = Math.max(1.0, 185.0 / peak);
        r *= boost;
        g *= boost;
        b *= boost;

        const dustMix = 0.85 * Math.pow(1.0 - p, 1.5);
        const fr = clamp(Math.round(r + (dust[0] - r) * dustMix), 0, 255);
        const fg = clamp(Math.round(g + (dust[1] - g) * dustMix), 0, 255);
        const fb = clamp(Math.round(b + (dust[2] - b) * dustMix), 0, 255);
        const packed = packRGBA(fr, fg, fb);

        for (let dy = 0; dy < dot; dy++) {
          const rowOff = (y + dy) * width + x;
          for (let dx = 0; dx < dot; dx++) {
            buf32[rowOff + dx] = packed;
          }
        }
      }
    }
  }

  // =========================================================================
  // Scene Renderer & Z-Buffered Cell Shading
  // =========================================================================
  class Scene {
    constructor(width, height, cellW, cellH) {
      this.width = width;
      this.height = height;
      this.cellW = cellW;
      this.cellH = cellH;
      this.cols = Math.ceil(width / cellW);
      this.rows = Math.ceil(height / cellH);
      this.cx = width / 2;
      this.cy = height / 2;

      const refWidth = Math.min(width, height * (1080 / 1920));
      this.focal = (refWidth * CONFIG.cameraDistance) / CONFIG.viewWidth;
      const coarse = ((0.80 * cellW) / this.focal) * CONFIG.cameraDistance;
      const spacing = clamp(coarse / CONFIG.closeupZoom, 0.025, 0.042);

      const { lilies: lilyDirs, roses: roseDirs } = arrange();
      const rng = new Rng(CONFIG.seed + 1);
      const pts = new Points();
      buildPaper(pts, spacing * CONFIG.paperGrain);
      buildRibbon(pts, coarse / 1.5);
      buildLeaves(pts, rng, spacing, roseDirs, lilyDirs);

      const kept = roseVisibility(spacing * 1.1);
      for (let i = 0; i < roseDirs.length; i++) {
        const cream = rng.random() < CONFIG.roseCreamRatio;
        const light = cream ? CONFIG.palette.roseCream : CONFIG.palette.rosePink;
        const dark = cream ? CONFIG.palette.roseCreamDark : CONFIG.palette.rosePinkDark;
        buildRose(pts, roseDirs[i], light, dark, rng.uniform(0, TAU), spacing * 1.1, lilyDirs, kept);
      }

      const built = pts.build();
      this.fixedPos = built.pos;
      this.fixedNrm = built.nrm;
      this.fixed = built.pos.length / 3;

      this.lilies = new Lilies(lilyDirs, spacing);
      this.petalEnd = this.fixed + this.lilies.petals;
      this.bouquet = this.fixed + this.lilies.totalPoints;

      this.butterfly = CONFIG.butterfly ? new Butterfly(coarse / 2.0) : null;
      this.totalPoints = this.bouquet + (this.butterfly ? this.butterfly.count : 0);

      this.color = new Float32Array(this.totalPoints * 3);
      this.material = new Uint8Array(this.totalPoints);

      this.color.set(built.col, 0);
      this.material.set(built.mat, 0);
      this.color.set(this.lilies.color, this.fixed * 3);
      this.material.set(this.lilies.material, this.fixed);
      if (this.butterfly) {
        this.color.set(this.butterfly.color, this.bouquet * 3);
        this.material.set(this.butterfly.material, this.bouquet);
      }

      this.chunks = built.chunks.slice();
      for (let i = 0; i < this.lilies.chunks.length; i++) {
        const c = this.lilies.chunks[i];
        this.chunks.push({
          ...c,
          start: this.fixed + c.start,
        });
      }
      for (let i = 0; i < this.chunks.length; i++) {
        this.chunks[i].isPaper = this.material[this.chunks[i].start] === PAPER_M ? 1 : 0;
      }

      this.detail = 1.0;
      const heroIdx = CONFIG.closeupLily;
      const fBase = heroIdx * 9;
      const oBase = heroIdx * 3;
      this.hero = [
        this.lilies.origins[oBase] + this.lilies.frames[fBase + 3] * 0.45,
        this.lilies.origins[oBase + 1] + this.lilies.frames[fBase + 4] * 0.45,
        this.lilies.origins[oBase + 2] + this.lilies.frames[fBase + 5] * 0.45,
      ];

      // Preallocate cell buffers
      const cellTotal = this.rows * this.cols;
      this.cellTotal = cellTotal;
      this.nearBuf = new Float32Array(cellTotal);
      this.nearFilled = new Float32Array(cellTotal);
      this.cellCount = new Uint16Array(cellTotal);
      this.cellR = new Float32Array(cellTotal);
      this.cellG = new Float32Array(cellTotal);
      this.cellB = new Float32Array(cellTotal);
      this.cellSparkle = new Float32Array(cellTotal);
      this.cellMat = new Uint8Array(cellTotal);
      this.cellFresh = new Float32Array(cellTotal);

      // Scratch arrays for projected visible points
      this.projCap = Math.min(this.totalPoints, 160000);
      this.projId = new Int32Array(this.projCap);
      this.projCell = new Int32Array(this.projCap);
      this.projDepth = new Float32Array(this.projCap);
      this.projPos = new Float32Array(this.projCap * 3);

      this.turn = new Float32Array(9);
      this.zoom = 1.0;
      this.panX = 0.0;
      this.panY = -CONFIG.centerHeight;

      const { arrive, weight } = this._introPlan();
      const { trailX, trailY } = this._trail();
      const scaledDots = Math.round(CONFIG.introDotsBase * clamp(refWidth / 900, 0.5, 1.0));
      this.intro = new Intro(width, height, arrive, weight, trailX, trailY, scaledDots);
    }

    _trail() {
      const tilt = rad(CONFIG.cameraTiltDeg);
      const st = Math.sin(tilt);
      const ct = Math.cos(tilt);
      const n = 240;
      const trailX = new Float32Array(n);
      const trailY = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const [x, y, z] = Butterfly.path((t - 1.0) * CONFIG.introSeconds);
        const zoom = this.focal / (CONFIG.cameraDistance - y * st - z * ct);
        const lifted = y * ct - z * st + CONFIG.centerHeight;
        trailX[i] = this.cx + zoom * x;
        trailY[i] = this.cy - zoom * lifted;
      }
      return { trailX, trailY };
    }

    _introPlan() {
      const arrive = new Float32Array(this.bouquet);
      const weight = new Float32Array(this.bouquet);
      for (let i = 0; i < this.bouquet; i++) {
        const y = i < this.fixed ? this.fixedPos[i * 3 + 1] : this.lilies.origins[this.lilies.owner[i - this.fixed] * 3 + 1];
        const climb = clamp((y + 5.2) / 7.0, 0, 1);
        const m = this.material[i];
        const isWrap = m === PAPER_M || m === RIBBON_M;
        const isLily = m === LILY_M || m === STAMEN_M || m === DEW_M;
        arrive[i] = isWrap ? 0.70 * climb : isLily ? 0.02 + 0.80 * climb : 0.05 + 0.80 * climb;
        weight[i] = isLily ? 2.0 : 1.0;
      }
      return { arrive, weight };
    }

    bloom(phase, t) {
      const count = this.lilies.count;
      const out = new Float32Array(count);
      const raw = ((t - CONFIG.bloomStart) / (CONFIG.bloomEnd - CONFIG.bloomStart)) * 1.30;
      for (let i = 0; i < count; i++) {
        const order = count > 1 ? 0.30 * (1 - i / (count - 1)) : 0;
        const opened = smoothstep(0, 1, raw - order);
        out[i] = opened * (1.0 - CONFIG.breath * (0.5 + 0.5 * Math.sin(2 * phase + this.lilies.offset[i])));
      }
      return out;
    }

    adapt(elapsedMs) {
      const change = elapsedMs > 26 ? 0.92 : 1.02;
      this.detail = clamp(this.detail * change, CONFIG.previewDetail, 1.0);
    }

    closeness(phase, t, closeupOverride) {
      if (closeupOverride !== null) {
        return closeupOverride;
      }
      if (t < 1) return 0.0;
      const [begin, full, leave, end] = CONFIG.closeupTimes;
      const u = phase / TAU;
      return smoothstep(begin, full, u) * smoothstep(end, leave, u);
    }

    getBouquetWorldPos(id, out) {
      if (id < this.fixed) {
        const i3 = id * 3;
        const px = this.fixedPos[i3], py = this.fixedPos[i3 + 1], pz = this.fixedPos[i3 + 2];
        const tn = this.turn;
        out[0] = px * tn[0] + py * tn[3] + pz * tn[6];
        out[1] = px * tn[1] + py * tn[4] + pz * tn[7];
        out[2] = px * tn[2] + py * tn[5] + pz * tn[8];
      } else {
        this.lilies.placePoint(id - this.fixed, out, 0);
      }
    }

    _ensureProjCap(needed) {
      if (needed <= this.projCap) return;
      this.projCap = Math.ceil(needed * 1.25);
      this.projId = new Int32Array(this.projCap);
      this.projCell = new Int32Array(this.projCap);
      this.projDepth = new Float32Array(this.projCap);
      this.projPos = new Float32Array(this.projCap * 3);
    }

    render(phase, t, userYaw, userTilt, userZoom, closeupOverride) {
      const seconds = t < 1 ? (t - 1.0) * CONFIG.introSeconds : (phase * CONFIG.loopSeconds) / TAU;
      const yaw = phase + CONFIG.closeupSlowdown * Math.sin(phase) + rad(CONFIG.startAngleDeg) + userYaw;
      const tilt = clamp(rad(CONFIG.cameraTiltDeg) + userTilt, rad(-12), rad(62));

      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cx = Math.cos(tilt), sx = Math.sin(tilt);
      const tn = this.turn;
      tn[0] = cy; tn[1] = sx * sy; tn[2] = -cx * sy;
      tn[3] = 0; tn[4] = cx; tn[5] = sx;
      tn[6] = sy; tn[7] = -sx * cy; tn[8] = cx * cy;

      const close = this.closeness(phase, t, closeupOverride);
      const zoom = Math.pow(CONFIG.closeupZoom, close) * userZoom;
      const baseZoom = Math.pow(CONFIG.closeupZoom, close);
      const shift = (1.0 - 1.0 / baseZoom) / (1.0 - 1.0 / CONFIG.closeupZoom);
      const hx = this.hero[0] * tn[0] + this.hero[1] * tn[3] + this.hero[2] * tn[6];
      const hy = this.hero[0] * tn[1] + this.hero[1] * tn[4] + this.hero[2] * tn[7];
      const panX = hx * shift;
      const panY = -CONFIG.centerHeight * (1.0 - shift) + hy * shift;

      this.zoom = zoom;
      this.panX = panX;
      this.panY = panY;

      const bloom = this.bloom(phase, t);
      this.lilies.updateCurvesAndTurn(bloom, tn);
      if (this.butterfly) {
        this.butterfly.updatePose(seconds, cx, sx);
      }

      const forming = t < 1;
      const near = this.nearBuf;
      near.fill(Infinity);
      this.cellCount.fill(0);
      this.cellR.fill(0);
      this.cellG.fill(0);
      this.cellB.fill(0);
      this.cellSparkle.fill(0);
      this.cellMat.fill(EMPTY_M);
      this.cellFresh.fill(0);

      const focalZoom = this.focal * zoom;
      const zoomRatioSq = Math.pow(baseZoom / CONFIG.closeupZoom, 2);
      const ageScale = CONFIG.introSeconds;
      const invIntroGlow = 1.0 / CONFIG.introGlow;

      let pCount = 0;
      const tmpPos = [0, 0, 0];

      // 1) Select visible chunks & project points into cell buffer
      for (let cIdx = 0; cIdx < this.chunks.length; cIdx++) {
        const ch = this.chunks[cIdx];
        const centerX = ch.cx * tn[0] + ch.cy * tn[3] + ch.cz * tn[6];
        const centerY = ch.cx * tn[1] + ch.cy * tn[4] + ch.cz * tn[7];
        const centerZ = ch.cx * tn[2] + ch.cy * tn[5] + ch.cz * tn[8];
        const scale = focalZoom / (CONFIG.cameraDistance - centerZ);
        const reach = ch.radius * scale * 1.15;
        if (Math.abs(scale * (centerX - panX)) >= this.cx + reach) continue;
        if (Math.abs(scale * (centerY - panY)) >= this.cy + reach) continue;

        const axisZ = ch.ax * tn[2] + ch.ay * tn[5] + ch.az * tn[8];
        if (!(axisZ > ch.hidden || (forming && ch.isPaper))) continue;

        const grain = ch.isPaper ? CONFIG.paperGrain * CONFIG.paperGrain : 1.0;
        const share = Math.min(1.0, 0.85 * this.detail * grain * zoomRatioSq);
        const take = Math.ceil(ch.count * share);
        this._ensureProjCap(pCount + take);

        const end = ch.start + take;
        for (let id = ch.start; id < end; id++) {
          if (forming) {
            const age = (t - this.intro.arrive[id]) * ageScale;
            if (age < 0) continue;
          }

          let wx, wy, wz;
          if (id < this.fixed) {
            const i3 = id * 3;
            const px = this.fixedPos[i3], py = this.fixedPos[i3 + 1], pz = this.fixedPos[i3 + 2];
            wx = px * tn[0] + py * tn[3] + pz * tn[6];
            wy = px * tn[1] + py * tn[4] + pz * tn[7];
            wz = px * tn[2] + py * tn[5] + pz * tn[8];
          } else {
            this.lilies.placePoint(id - this.fixed, tmpPos, 0);
            wx = tmpPos[0]; wy = tmpPos[1]; wz = tmpPos[2];
          }

          const d = CONFIG.cameraDistance - wz;
          const sc = focalZoom / d;
          const col = Math.floor((this.cx + sc * (wx - panX)) / this.cellW);
          const row = Math.floor((this.cy - sc * (wy - panY)) / this.cellH);
          if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) continue;

          const cell = row * this.cols + col;
          if (d < near[cell]) near[cell] = d;
          this.projId[pCount] = id;
          this.projCell[pCount] = cell;
          this.projDepth[pCount] = d;
          const p3 = pCount * 3;
          this.projPos[p3] = wx;
          this.projPos[p3 + 1] = wy;
          this.projPos[p3 + 2] = wz;
          pCount++;
        }
      }

      // Butterfly points
      if (this.butterfly) {
        const bCount = this.butterfly.count;
        this._ensureProjCap(pCount + bCount);
        const bPos = this.butterfly.worldPos;
        for (let i = 0; i < bCount; i++) {
          const i3 = i * 3;
          const wx = bPos[i3], wy = bPos[i3 + 1], wz = bPos[i3 + 2];
          const d = CONFIG.cameraDistance - wz;
          const sc = focalZoom / d;
          const col = Math.floor((this.cx + sc * (wx - panX)) / this.cellW);
          const row = Math.floor((this.cy - sc * (wy - panY)) / this.cellH);
          if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) continue;

          const cell = row * this.cols + col;
          if (d < near[cell]) near[cell] = d;
          this.projId[pCount] = this.bouquet + i;
          this.projCell[pCount] = cell;
          this.projDepth[pCount] = d;
          const p3 = pCount * 3;
          this.projPos[p3] = wx;
          this.projPos[p3 + 1] = wy;
          this.projPos[p3 + 2] = wz;
          pCount++;
        }
      }

      // 2) Filter front-most points and shade
      const depthTol = 0.040 / Math.sqrt(zoom);
      const petalShadow = CONFIG.palette.petalShadow;
      const psR = petalShadow[0] / 255.0 - 1.0;
      const psG = petalShadow[1] / 255.0 - 1.0;
      const psB = petalShadow[2] / 255.0 - 1.0;
      const tmpNrm = [0, 0, 0];

      for (let i = 0; i < pCount; i++) {
        const cell = this.projCell[i];
        const d = this.projDepth[i];
        const nearest = near[cell];
        if (d > nearest + depthTol) continue;

        const id = this.projId[i];
        const p3 = i * 3;
        const wx = this.projPos[p3];
        const wy = this.projPos[p3 + 1];
        const wz = this.projPos[p3 + 2];

        let nx, ny, nz;
        if (id < this.fixed) {
          const i3 = id * 3;
          const ax = this.fixedNrm[i3], ay = this.fixedNrm[i3 + 1], az = this.fixedNrm[i3 + 2];
          nx = ax * tn[0] + ay * tn[3] + az * tn[6];
          ny = ax * tn[1] + ay * tn[4] + az * tn[7];
          nz = ax * tn[2] + ay * tn[5] + az * tn[8];
        } else if (id < this.bouquet) {
          this.lilies.normalPoint(id - this.fixed, tmpNrm, 0);
          nx = tmpNrm[0]; ny = tmpNrm[1]; nz = tmpNrm[2];
        } else {
          const b3 = (id - this.bouquet) * 3;
          nx = this.butterfly.worldNrm[b3];
          ny = this.butterfly.worldNrm[b3 + 1];
          nz = this.butterfly.worldNrm[b3 + 2];
        }

        // View vector to camera at (0, 0, CAMERA_DISTANCE)
        const vx = -wx, vy = -wy, vz = CONFIG.cameraDistance - wz;
        const vLen = Math.hypot(vx, vy, vz) || 1e-9;
        const vnx = vx / vLen, vny = vy / vLen, vnz = vz / vLen;

        let facing = nx * vnx + ny * vny + nz * vnz;
        if (facing < 0) {
          nx = -nx; ny = -ny; nz = -nz;
          facing = -facing;
        }

        const keyDot = nx * KEY_LIGHT[0] + ny * KEY_LIGHT[1] + nz * KEY_LIGHT[2];
        const diffuse = Math.max((keyDot + 0.35) / 1.35, 0.0);
        const rimDot = Math.max(nx * RIM_LIGHT[0] + ny * RIM_LIGHT[1] + nz * RIM_LIGHT[2], 0.0);
        const rim = rimDot * (1.0 - facing) * (1.0 - facing);

        const hxL = KEY_LIGHT[0] + vnx, hyL = KEY_LIGHT[1] + vny, hzL = KEY_LIGHT[2] + vnz;
        const hLen = Math.hypot(hxL, hyL, hzL) || 1e-9;
        const mirror = Math.max((nx * hxL + ny * hyL + nz * hzL) / hLen, 0.0);

        const mat = this.material[id];
        const shine = SHINE_BY_MAT[mat];
        const ambient = AMBIENT_BY_MAT[mat];
        const light = ambient + (1.10 - ambient) * diffuse + 0.30 * rim;

        const c3 = id * 3;
        let r = this.color[c3] * light;
        let g = this.color[c3 + 1] * light;
        let b = this.color[c3 + 2] * light;

        if (mat === LILY_M || mat === DEW_M) {
          const shadow = clamp(1.05 - light, 0.0, 0.5) * 2.0;
          r *= 1.0 + shadow * psR;
          g *= 1.0 + shadow * psG;
          b *= 1.0 + shadow * psB;
        }

        const spec = 255.0 * shine * Math.pow(mirror, 24);
        r += spec;
        g += spec;
        b += spec;

        if (forming && id < this.bouquet) {
          const age = (t - this.intro.arrive[id]) * ageScale;
          const fresh = Math.exp(-age * invIntroGlow);
          const fBlend = 0.7 * fresh;
          r += (255 - r) * fBlend;
          g += (244 - g) * fBlend;
          b += (248 - b) * fBlend;
          if (fresh > this.cellFresh[cell]) this.cellFresh[cell] = fresh;
        }

        this.cellR[cell] += r;
        this.cellG[cell] += g;
        this.cellB[cell] += b;
        this.cellCount[cell]++;

        if (mat === DEW_M) {
          const glint = smoothstep(0.90, 0.985, mirror);
          if (glint > 0.2 && glint > this.cellSparkle[cell]) {
            this.cellSparkle[cell] = glint;
          }
        }
        if (d === nearest) {
          this.cellMat[cell] = mat;
        }
      }

      // 3) Contact shadows, brightness, sparkle
      const cols = this.cols;
      const rows = this.rows;
      const nearFilled = this.nearFilled;
      for (let i = 0; i < this.cellTotal; i++) {
        nearFilled[i] = Number.isFinite(near[i]) ? near[i] : 99.0;
      }

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const idx = row * cols + col;
          const cnt = this.cellCount[idx];
          if (cnt === 0) continue;

          const f = nearFilled[idx];
          const up = row > 0 ? nearFilled[idx - cols] : 99.0;
          const dn = row + 1 < rows ? nearFilled[idx + cols] : 99.0;
          const lf = col > 0 ? nearFilled[idx - 1] : 99.0;
          const rt = col + 1 < cols ? nearFilled[idx + 1] : 99.0;
          const closest = Math.min(up, dn, lf, rt);
          const contact = 1.0 - CONFIG.outline * smoothstep(0.10, 0.50, f - closest);
          const mul = (contact * CONFIG.brightness) / cnt;

          let r = this.cellR[idx] * mul;
          let g = this.cellG[idx] * mul;
          let b = this.cellB[idx] * mul;

          const sp = Math.min(this.cellSparkle[idx], 1.0);
          if (sp > 0) {
            r += (255 - r) * sp;
            g += (255 - g) * sp;
            b += (255 - b) * sp;
          }
          if (this.cellSparkle[idx] > 0.45) {
            this.cellMat[idx] = DEW_M;
          }

          this.cellR[idx] = r;
          this.cellG[idx] = g;
          this.cellB[idx] = b;
        }
      }

      // 4) Close 1-cell gaps (2 passes)
      this._closeGaps();

      // 5) Close-up bottom fade vignette & clamp
      if (close > 0.001) {
        for (let row = 0; row < rows; row++) {
          const h = (row + 0.5) / rows;
          const fade = 1.0 - 0.92 * close * smoothstep(0.76, 0.93, h);
          if (fade >= 0.999) continue;
          const base = row * cols;
          for (let col = 0; col < cols; col++) {
            const idx = base + col;
            this.cellR[idx] *= fade;
            this.cellG[idx] *= fade;
            this.cellB[idx] *= fade;
          }
        }
      }

      return { forming, t, close };
    }

    _closeGaps() {
      const rows = this.rows;
      const cols = this.cols;
      const near = this.nearFilled;
      for (let pass = 0; pass < 2; pass++) {
        // Horizontal gaps
        for (let row = 0; row < rows; row++) {
          const base = row * cols;
          for (let col = 1; col < cols - 1; col++) {
            const idx = base + col;
            const before = near[idx - 1];
            const after = near[idx + 1];
            const mx = Math.max(before, after);
            if (mx < 99.0 && near[idx] > mx + 0.09 && Math.abs(before - after) < 0.16) {
              this.cellR[idx] = 0.5 * (this.cellR[idx - 1] + this.cellR[idx + 1]);
              this.cellG[idx] = 0.5 * (this.cellG[idx - 1] + this.cellG[idx + 1]);
              this.cellB[idx] = 0.5 * (this.cellB[idx - 1] + this.cellB[idx + 1]);
              this.cellMat[idx] = this.cellMat[idx - 1];
              near[idx] = mx;
            }
          }
        }
        // Vertical gaps
        for (let row = 1; row < rows - 1; row++) {
          const base = row * cols;
          for (let col = 0; col < cols; col++) {
            const idx = base + col;
            const before = near[idx - cols];
            const after = near[idx + cols];
            const mx = Math.max(before, after);
            if (mx < 99.0 && near[idx] > mx + 0.09 && Math.abs(before - after) < 0.16) {
              this.cellR[idx] = 0.5 * (this.cellR[idx - cols] + this.cellR[idx + cols]);
              this.cellG[idx] = 0.5 * (this.cellG[idx - cols] + this.cellG[idx + cols]);
              this.cellB[idx] = 0.5 * (this.cellB[idx - cols] + this.cellB[idx + cols]);
              this.cellMat[idx] = this.cellMat[idx - cols];
              near[idx] = mx;
            }
          }
        }
      }
    }
  }

  // =========================================================================
  // Code-Art Glyph Atlas & Painter
  // =========================================================================
  class Painter {
    constructor(canvas, cssWidth, cssHeight, renderScale) {
      this.canvas = canvas;
      this.cssWidth = cssWidth;
      this.cssHeight = cssHeight;
      this.renderScale = renderScale;
      this.width = Math.max(200, Math.round(cssWidth * renderScale));
      this.height = Math.max(200, Math.round(cssHeight * renderScale));

      canvas.width = this.width;
      canvas.height = this.height;
      this.ctx = canvas.getContext("2d", { alpha: false });

      const refWidth = Math.min(this.width, this.height * (1080 / 1920));
      const fontSize = Math.max(8, Math.round((CONFIG.charSize * refWidth) / 1080));
      const weight = CONFIG.bold ? "700" : "400";
      this.codeFont = `${weight} ${fontSize}px ${CONFIG.fontStack}`;

      this.ctx.font = this.codeFont;
      this.cellW = Math.max(5, Math.round(this.ctx.measureText("0").width));
      this.cellH = Math.max(6, Math.round(fontSize * CONFIG.lineHeight));

      this.hudSize = Math.max(12, Math.round((CONFIG.hudSize * refWidth) / 1080));
      this.hudMargin = Math.max(18, Math.round((CONFIG.hudMargin * refWidth) / 1080));

      this.scene = new Scene(this.width, this.height, this.cellW, this.cellH);
      this.imageData = this.ctx.createImageData(this.width, this.height);
      this.buf32 = new Uint32Array(this.imageData.data.buffer);
      this.bgPacked = packRGBA(CONFIG.background[0], CONFIG.background[1], CONFIG.background[2]);

      this._buildAtlas();
    }

    _buildAtlas() {
      const charSet = new Set([" "]);
      for (let m = 0; m < CONFIG.tokens.length; m++) {
        for (let t = 0; t < 3; t++) {
          const str = CONFIG.tokens[m][t];
          for (let i = 0; i < str.length; i++) charSet.add(str[i]);
        }
      }
      for (let i = 0; i < CONFIG.shimmerChars.length; i++) {
        charSet.add(CONFIG.shimmerChars[i]);
      }

      const chars = Array.from(charSet).sort();
      this.blankIdx = chars.indexOf(" ");

      const cw = this.cellW;
      const ch = this.cellH;
      const cellPixels = cw * ch;
      this.atlas = new Uint8Array(chars.length * cellPixels);

      const off = document.createElement("canvas");
      off.width = cw;
      off.height = ch;
      const octx = off.getContext("2d", { willReadFrequently: true });
      octx.font = this.codeFont;
      octx.textBaseline = "middle";
      octx.textAlign = "left";

      const fillFloor = CONFIG.cellFill;
      const fillSpan = 1.0 - fillFloor;
      for (let i = 0; i < chars.length; i++) {
        octx.clearRect(0, 0, cw, ch);
        octx.fillStyle = "#ffffff";
        octx.fillText(chars[i], 0, ch * 0.54);
        const data = octx.getImageData(0, 0, cw, ch).data;
        const base = i * cellPixels;
        for (let p = 0; p < cellPixels; p++) {
          const ink = data[p * 4 + 3] / 255.0;
          this.atlas[base + p] = Math.round(255 * (fillFloor + fillSpan * ink));
        }
      }

      // Flatten token lookup tables (27 token slots)
      this.tokenChars = [];
      for (let m = 0; m < CONFIG.tokens.length; m++) {
        for (let tier = 0; tier < 3; tier++) {
          const text = CONFIG.tokens[m][tier];
          const arr = new Uint16Array(text.length);
          for (let j = 0; j < text.length; j++) arr[j] = chars.indexOf(text[j]);
          this.tokenChars.push(arr);
        }
      }

      this.shimmerIdx = new Uint16Array(CONFIG.shimmerChars.length);
      for (let i = 0; i < CONFIG.shimmerChars.length; i++) {
        this.shimmerIdx[i] = chars.indexOf(CONFIG.shimmerChars[i]);
      }

      // Per-material code flow speeds (chars/sec) for living code animation
      this.flowSpeeds = new Float32Array([
        0.0,  // EMPTY
        2.2,  // LILY
        1.4,  // STAMEN
        2.2,  // ROSE
        1.1,  // LEAF
        1.1,  // PAPER
        1.1,  // RIBBON
        6.5,  // WING
        5.0,  // DEW
      ]);
    }

    draw(seconds, userYaw, userTilt, userZoom, closeupOverride) {
      const phase = TAU * ((((seconds - CONFIG.introSeconds) / CONFIG.loopSeconds) % 1.0 + 1.0) % 1.0);
      const t = CONFIG.introSeconds > 0 ? seconds / CONFIG.introSeconds : 1.0;

      const { forming } = this.scene.render(phase, t, userYaw, userTilt, userZoom, closeupOverride);

      const buf32 = this.buf32;
      buf32.fill(this.bgPacked);

      const rows = this.scene.rows;
      const cols = this.scene.cols;
      const cw = this.cellW;
      const ch = this.cellH;
      const cellPixels = cw * ch;
      const width = this.width;
      const height = this.height;
      const atlas = this.atlas;

      const cellR = this.scene.cellR;
      const cellG = this.scene.cellG;
      const cellB = this.scene.cellB;
      const cellMat = this.scene.cellMat;
      const cellFresh = this.scene.cellFresh;
      const shimmerIdx = this.shimmerIdx;
      const shimmerLen = shimmerIdx.length;
      const shimmerTick = Math.floor(seconds * 24);

      const matShift = new Int32Array(9);
      for (let m = 0; m < 9; m++) {
        matShift[m] = Math.floor(seconds * this.flowSpeeds[m]);
      }

      for (let row = 0; row < rows; row++) {
        const py0 = row * ch;
        const maxDy = Math.min(ch, height - py0);
        if (maxDy <= 0) break;
        const rowBase = row * cols;

        for (let col = 0; col < cols; col++) {
          const idx = rowBase + col;
          const rRaw = cellR[idx];
          const gRaw = cellG[idx];
          const bRaw = cellB[idx];
          const light = 0.30 * rRaw + 0.59 * gRaw + 0.11 * bRaw;
          if (light < 6.0) continue;

          const r = clamp(Math.round(rRaw), 0, 255);
          const g = clamp(Math.round(gRaw), 0, 255);
          const b = clamp(Math.round(bRaw), 0, 255);

          const mat = cellMat[idx];
          let glyphIdx;
          if (forming && cellFresh[idx] > 0.35) {
            glyphIdx = shimmerIdx[(col * 3 + row * 7 + shimmerTick) % shimmerLen];
          } else {
            const tier = (light > 52 ? 1 : 0) + (light > 118 ? 1 : 0);
            const tok = this.tokenChars[mat * 3 + tier];
            let pos = col + 5 * row;
            if (mat === DEW_M) {
              pos += matShift[mat] + col + row;
            } else {
              pos -= matShift[mat];
            }
            const mod = ((pos % tok.length) + tok.length) % tok.length;
            glyphIdx = tok[mod];
          }

          if (glyphIdx === this.blankIdx) continue;

          const px0 = col * cw;
          const maxDx = Math.min(cw, width - px0);
          if (maxDx <= 0) continue;

          const gBase = glyphIdx * cellPixels;
          for (let dy = 0; dy < maxDy; dy++) {
            const dstRow = (py0 + dy) * width + px0;
            const srcRow = gBase + dy * cw;
            for (let dx = 0; dx < maxDx; dx++) {
              const alpha = atlas[srcRow + dx];
              // Multiply glyph intensity with cell RGB; keep background floor dark when low
              const pr = (r * alpha + 127) >> 8;
              const pg = (g * alpha + 127) >> 8;
              const pb = (b * alpha + 127) >> 8;
              buf32[dstRow + dx] = packRGBA(pr, pg, pb);
            }
          }
        }
      }

      if (forming) {
        this.scene.intro.draw(buf32, width, height, t, this.scene);
      }

      this.ctx.putImageData(this.imageData, 0, 0);
      this._drawHud(seconds);
    }

    _drawHud(seconds) {
      const ctx = this.ctx;
      const lines = CONFIG.hudLines;
      const alpha = clamp(seconds / 1.2, 0.0, 1.0);
      if (alpha <= 0.01) return;

      const lineH = Math.round(this.hudSize * 1.38);
      const margin = this.hudMargin;
      const top = this.height - margin - lineH * lines.length;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
      ctx.shadowBlur = 10;

      for (let i = 0; i < lines.length; i++) {
        const item = lines[i];
        ctx.font = `${item.weight || "400"} ${this.hudSize}px ${CONFIG.fontStack}`;
        ctx.fillStyle = item.color;
        ctx.fillText(item.text, margin, top + i * lineH);
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // Interactive Bootstrap & Event Loop
  // =========================================================================
  function init() {
    const canvas = document.getElementById("stage");
    const btnReplay = document.getElementById("btn-replay");
    const btnPause = document.getElementById("btn-pause");
    const btnCloseup = document.getElementById("btn-closeup");
    const hint = document.getElementById("hint");
    if (!canvas) return;

    const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let painter = null;
    let seconds = 0.0;
    let paused = false;
    let closeupOverride = null; // null = auto cycle, 1.0 = locked focus

    let userYaw = 0.0;
    let userTilt = 0.0;
    let userZoom = 1.0;
    let targetYaw = 0.0;
    let targetTilt = 0.0;
    let targetZoom = 1.0;
    let yawVel = 0.0;
    let tiltVel = 0.0;

    let dragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let hintDismissed = false;

    function dismissHint() {
      if (hintDismissed || !hint) return;
      hintDismissed = true;
      hint.classList.add("is-hidden");
    }

    setTimeout(dismissHint, 6000);

    function buildPainter() {
      const cssW = Math.max(320, window.innerWidth);
      const cssH = Math.max(320, window.innerHeight);
      const dpr = window.devicePixelRatio || 1;
      const renderScale = Math.min(dpr, 1.5);
      painter = new Painter(canvas, cssW, cssH, renderScale);
    }

    function syncPauseBtn() {
      if (!btnPause) return;
      btnPause.textContent = paused ? "play" : "pause";
      btnPause.setAttribute("aria-pressed", paused ? "true" : "false");
    }

    function syncCloseupBtn() {
      if (!btnCloseup) return;
      const active = closeupOverride !== null;
      btnCloseup.setAttribute("aria-pressed", active ? "true" : "false");
      btnCloseup.textContent = active ? "wide" : "focus";
    }

    function replay() {
      seconds = 0.0;
      paused = false;
      targetYaw = 0.0;
      targetTilt = 0.0;
      targetZoom = 1.0;
      yawVel = 0.0;
      tiltVel = 0.0;
      syncPauseBtn();
      dismissHint();
    }

    function togglePause() {
      paused = !paused;
      syncPauseBtn();
      dismissHint();
    }

    function toggleCloseup() {
      closeupOverride = closeupOverride === null ? 1.0 : null;
      syncCloseupBtn();
      dismissHint();
    }

    if (btnReplay) btnReplay.addEventListener("click", replay);
    if (btnPause) btnPause.addEventListener("click", togglePause);
    if (btnCloseup) btnCloseup.addEventListener("click", toggleCloseup);

    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      yawVel = 0;
      tiltVel = 0;
      canvas.classList.add("dragging");
      if (canvas.setPointerCapture) {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      dismissHint();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;

      const dYaw = dx * 0.0065;
      const dTilt = dy * 0.0045;
      targetYaw += dYaw;
      targetTilt = clamp(targetTilt + dTilt, rad(-22), rad(22));
      yawVel = dYaw * 0.85;
      tiltVel = dTilt * 0.85;
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      canvas.classList.remove("dragging");
      if (canvas.releasePointerCapture && e && e.pointerId !== undefined) {
        try {
          canvas.releasePointerCapture(e.pointerId);
        } catch (_) {}
      }
    }

    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = Math.exp(-e.deltaY * 0.001);
        targetZoom = clamp(targetZoom * factor, 0.78, 1.85);
        dismissHint();
      },
      { passive: false }
    );

    window.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePause();
      } else if (e.key === "r" || e.key === "R") {
        replay();
      } else if (e.key === "f" || e.key === "F") {
        toggleCloseup();
      }
    });

    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(buildPainter, 140);
    });

    buildPainter();
    syncPauseBtn();
    syncCloseupBtn();

    // Wait briefly for JetBrains Mono if available, then rebuild atlas cleanly
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (painter) painter._buildAtlas();
      });
    }

    let lastTime = performance.now();
    const motionScale = prefersReducedMotion ? 0.35 : 1.0;

    function frame(now) {
      const dt = Math.min((now - lastTime) / 1000.0, 0.1);
      lastTime = now;

      if (!paused) {
        seconds += dt * motionScale;
      }

      if (!dragging) {
        targetYaw += yawVel;
        targetTilt = clamp(targetTilt + tiltVel, rad(-22), rad(22));
        const damp = Math.pow(0.05, dt);
        yawVel *= damp;
        tiltVel *= damp;
      }

      const lerp = 1.0 - Math.exp(-14 * dt);
      userYaw += (targetYaw - userYaw) * lerp;
      userTilt += (targetTilt - userTilt) * lerp;
      userZoom += (targetZoom - userZoom) * lerp;

      if (painter) {
        const startDraw = performance.now();
        painter.draw(seconds, userYaw, userTilt, userZoom, closeupOverride);
        painter.scene.adapt(performance.now() - startDraw);
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
