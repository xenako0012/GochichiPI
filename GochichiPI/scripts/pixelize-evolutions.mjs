/**
 * Conversor determinista a Pixel Art de 16 bits y generador de hojas de
 * animación de 4 fotogramas (`*-sheet.png`) para las 9 formas de criaturas
 * de RelicPocket (etapas 1..3 de Escarabajo, Conejo-Flor y Medusa; en
 * EVOLUTION_TARGETS el campo `stage` vale 2/3/4 porque es la intensidad
 * de animación heredada, no la etapa de juego).
 *
 * OJO: convierte EN SITIO los PNG de public/evolutions. Sin
 * PIXEL_BACKUP_DIR apuntando a las ilustraciones HD originales, una
 * segunda ejecución pixelizaría el pixel art ya generado y lo degradaría;
 * por eso main() se niega a procesar un PNG ya indexado sin respaldo.
 *
 * - Usa exclusivamente módulos nativos de Node (`node:fs`, `node:path`, `node:zlib`)
 *   para no añadir dependencias externas al repositorio.
 * - Conserva una copia de respaldo de las ilustraciones HD originales en un
 *   directorio externo de trabajo (`BACKUP_DIR`) si se proporciona por entorno,
 *   de modo que la conversión sea repetible e idempotente.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const EVOLUTIONS_DIR = path.join(ROOT_DIR, "public", "evolutions");

const PIXEL_SCALE = 4;

/* ============================================================================
 * 1. CÓDEC PNG PURO (DECODE RGBA / RGB / INDEXED + ENCODE RGBA OPTIMIZADO)
 * ============================================================================ */

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePng(buf) {
  if (buf.subarray(0, 8).compare(PNG_SIG) !== 0) {
    throw new Error("Firma PNG inválida");
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let palette = null;
  let trns = null;
  const idatChunks = [];

  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    const data = buf.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len;

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === "PLTE") {
      palette = data;
    } else if (type === "tRNS") {
      trns = data;
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      break;
    }
  }

  if (bitDepth !== 8) {
    throw new Error(`Profundidad de bits no soportada: ${bitDepth}`);
  }

  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 3 ? 1 : 0;
  if (!channels) {
    throw new Error(`ColorType PNG no soportado: ${colorType}`);
  }

  const bpp = channels;
  const stride = width * bpp;
  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const raw = new Uint8Array(height * stride);

  let inPos = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[inPos];
    inPos += 1;
    const rowStart = y * stride;
    const prevRowStart = (y - 1) * stride;

    for (let x = 0; x < stride; x += 1) {
      const byte = inflated[inPos];
      inPos += 1;
      const left = x >= bpp ? raw[rowStart + x - bpp] : 0;
      const up = y > 0 ? raw[prevRowStart + x] : 0;
      const upLeft = y > 0 && x >= bpp ? raw[prevRowStart + x - bpp] : 0;

      let val = byte;
      if (filter === 1) val = (byte + left) & 0xff;
      else if (filter === 2) val = (byte + up) & 0xff;
      else if (filter === 3) val = (byte + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) val = (byte + paethPredictor(left, up, upLeft)) & 0xff;
      raw[rowStart + x] = val;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  if (colorType === 6) {
    rgba.set(raw);
  } else if (colorType === 2) {
    for (let i = 0, j = 0; i < raw.length; i += 3, j += 4) {
      rgba[j] = raw[i];
      rgba[j + 1] = raw[i + 1];
      rgba[j + 2] = raw[i + 2];
      rgba[j + 3] = 255;
    }
  } else if (colorType === 3) {
    if (!palette) throw new Error("PNG indexado sin PLTE");
    for (let i = 0; i < raw.length; i += 1) {
      const idx = raw[i];
      const j = i * 4;
      rgba[j] = palette[idx * 3] ?? 0;
      rgba[j + 1] = palette[idx * 3 + 1] ?? 0;
      rgba[j + 2] = palette[idx * 3 + 2] ?? 0;
      rgba[j + 3] = trns && idx < trns.length ? trns[idx] : 255;
    }
  }

  return { width, height, data: rgba };
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/**
 * Codifica una imagen RGBA como PNG indexado (PLTE + tRNS) si tiene <= 256
 * colores únicos, o RGBA filtrado si supera 256 colores. Como nuestro pixel art
 * está cuantizado a ~48 colores, genera PNGs colorType=3 ultra ligeros (~15-35 KB)
 * idénticos al formato de los sprites base de Etapa 1.
 */
function encodePng(width, height, rgba) {
  const colorMap = new Map();
  const paletteRgb = [];
  const paletteAlpha = [];
  const indexed = new Uint8Array(width * height);
  let canIndex = true;

  // Reservamos índice 0 para transparente puro
  colorMap.set(0, 0);
  paletteRgb.push(0, 0, 0);
  paletteAlpha.push(0);

  for (let i = 0, p = 0; i < rgba.length; i += 4, p += 1) {
    const a = rgba[i + 3];
    if (a === 0) {
      indexed[p] = 0;
      continue;
    }
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const key = ((a << 24) | (r << 16) | (g << 8) | b) >>> 0;
    let idx = colorMap.get(key);
    if (idx === undefined) {
      idx = paletteAlpha.length;
      if (idx >= 256) {
        canIndex = false;
        break;
      }
      colorMap.set(key, idx);
      paletteRgb.push(r, g, b);
      paletteAlpha.push(a);
    }
    indexed[p] = idx;
  }

  if (canIndex) {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8; // bitDepth
    ihdr[9] = 3; // colorType = Indexed
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const plte = Buffer.from(paletteRgb);
    const trns = Buffer.from(paletteAlpha);

    const raw = Buffer.alloc(height * (1 + width));
    for (let y = 0; y < height; y += 1) {
      const rowOut = y * (1 + width);
      raw[rowOut] = 0; // filtro None para índices repetidos en bloques 4x4
      raw.set(indexed.subarray(y * width, (y + 1) * width), rowOut + 1);
    }
    const idat = zlib.deflateSync(raw, { level: 9 });

    return Buffer.concat([
      PNG_SIG,
      makeChunk("IHDR", ihdr),
      makeChunk("PLTE", plte),
      makeChunk("tRNS", trns),
      makeChunk("IDAT", idat),
      makeChunk("IEND", Buffer.alloc(0)),
    ]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc(height * (1 + stride));
  for (let y = 0; y < height; y += 1) {
    const rowOut = y * (1 + stride);
    raw[rowOut] = 0;
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowOut + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    PNG_SIG,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", idat),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ============================================================================
 * 2. CONVERSIÓN DE ILUSTRACIÓN HD A REJILLA PIXEL ART DE 16 BITS
 * ============================================================================ */

function luma(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function findAlphaBounds(img, alphaMin = 28) {
  let minX = img.width;
  let minY = img.height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < img.height; y += 1) {
    for (let x = 0; x < img.width; x += 1) {
      const a = img.data[(y * img.width + x) * 4 + 3];
      if (a >= alphaMin) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    return { minX: 0, minY: 0, maxX: img.width - 1, maxY: img.height - 1 };
  }
  return { minX, minY, maxX, maxY };
}

const BAYER_2X2 = [
  [-0.375, 0.125],
  [0.375, -0.125],
];

function quantizePalette(gridW, gridH, rgba, maxColors = 46, ditherAmp = 6) {
  const samples = [];
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] > 0) {
      samples.push([rgba[i], rgba[i + 1], rgba[i + 2]]);
    }
  }
  if (samples.length === 0) return rgba;

  // Ordenamos por tono/luminancia para elegir semillas iniciales deterministas y bien repartidas
  const sorted = [...samples].sort((a, b) => luma(a[0], a[1], a[2]) - luma(b[0], b[1], b[2]));
  const k = Math.min(maxColors, sorted.length);
  const centroids = [];
  for (let i = 0; i < k; i += 1) {
    const idx = Math.min(sorted.length - 1, Math.floor(((i + 0.5) / k) * sorted.length));
    centroids.push([...sorted[idx]]);
  }
  // Aseguramos extremos oscuros (contornos/ojos) y claros (brillos)
  centroids[0] = [...sorted[0]];
  centroids[centroids.length - 1] = [...sorted[sorted.length - 1]];

  for (let iter = 0; iter < 12; iter += 1) {
    const sums = Array.from({ length: k }, () => [0, 0, 0, 0]);
    for (let s = 0; s < samples.length; s += 1) {
      const [r, g, b] = samples[s];
      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c += 1) {
        const dr = (r - centroids[c][0]) * 1.0;
        const dg = (g - centroids[c][1]) * 1.15;
        const db = (b - centroids[c][2]) * 0.9;
        const dist = dr * dr + dg * dg + db * db;
        if (dist < bestDist) {
          bestDist = dist;
          best = c;
        }
      }
      sums[best][0] += r;
      sums[best][1] += g;
      sums[best][2] += b;
      sums[best][3] += 1;
    }
    for (let c = 0; c < k; c += 1) {
      if (sums[c][3] > 0) {
        centroids[c][0] = sums[c][0] / sums[c][3];
        centroids[c][1] = sums[c][1] / sums[c][3];
        centroids[c][2] = sums[c][2] / sums[c][3];
      }
    }
  }

  const out = new Uint8Array(rgba.length);
  for (let y = 0; y < gridH; y += 1) {
    for (let x = 0; x < gridW; x += 1) {
      const idx = (y * gridW + x) * 4;
      if (rgba[idx + 3] === 0) continue;
      const d = BAYER_2X2[y & 1][x & 1] * ditherAmp;
      const r = Math.max(0, Math.min(255, rgba[idx] + d));
      const g = Math.max(0, Math.min(255, rgba[idx + 1] + d));
      const b = Math.max(0, Math.min(255, rgba[idx + 2] + d));

      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c += 1) {
        const dr = (r - centroids[c][0]) * 1.0;
        const dg = (g - centroids[c][1]) * 1.15;
        const db = (b - centroids[c][2]) * 0.9;
        const dist = dr * dr + dg * dg + db * db;
        if (dist < bestDist) {
          bestDist = dist;
          best = c;
        }
      }
      out[idx] = Math.round(centroids[best][0]);
      out[idx + 1] = Math.round(centroids[best][1]);
      out[idx + 2] = Math.round(centroids[best][2]);
      out[idx + 3] = 255;
    }
  }
  return out;
}

/**
 * Convierte una ilustración HD en una rejilla lógica pixel-art limpia
 * preservando líneas interiores, brillos oculares y silueta exterior.
 */
function convertHdToLogicalGrid(srcImg, targetBodyH, pad, outlineRgb, maxColors = 48) {
  const bounds = findAlphaBounds(srcImg, 28);
  const cropW = bounds.maxX - bounds.minX + 1;
  const cropH = bounds.maxY - bounds.minY + 1;

  const bodyH = targetBodyH;
  const bodyW = Math.max(16, Math.round((cropW / cropH) * bodyH));
  const gridW = bodyW + pad * 2;
  const gridH = bodyH + pad * 2;

  const rgba = new Uint8Array(gridW * gridH * 4);
  const covGrid = new Float32Array(gridW * gridH);

  for (let gy = 0; gy < bodyH; gy += 1) {
    const sy0 = bounds.minY + Math.floor((gy / bodyH) * cropH);
    const sy1 = Math.max(sy0 + 1, bounds.minY + Math.floor(((gy + 1) / bodyH) * cropH));

    for (let gx = 0; gx < bodyW; gx += 1) {
      const sx0 = bounds.minX + Math.floor((gx / bodyW) * cropW);
      const sx1 = Math.max(sx0 + 1, bounds.minX + Math.floor(((gx + 1) / bodyW) * cropW));

      let sumA = 0;
      let count = 0;
      let wSum = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;

      let darkCount = 0;
      let minL = 999;
      let darkR = 0;
      let darkG = 0;
      let darkB = 0;

      let brightCount = 0;
      let maxL = -1;
      let brightR = 255;
      let brightG = 255;
      let brightB = 255;

      let opaqueCount = 0;

      for (let sy = sy0; sy < sy1; sy += 1) {
        for (let sx = sx0; sx < sx1; sx += 1) {
          const p = (sy * srcImg.width + sx) * 4;
          const a = srcImg.data[p + 3];
          sumA += a / 255;
          count += 1;
          if (a >= 72) {
            const r = srcImg.data[p];
            const g = srcImg.data[p + 1];
            const b = srcImg.data[p + 2];
            const w = a / 255;
            sumR += r * w;
            sumG += g * w;
            sumB += b * w;
            wSum += w;
            opaqueCount += 1;

            const l = luma(r, g, b);
            if (l < 78) darkCount += 1;
            if (l < minL) {
              minL = l;
              darkR = r;
              darkG = g;
              darkB = b;
            }
            if (l > 218) brightCount += 1;
            if (l > maxL) {
              maxL = l;
              brightR = r;
              brightG = g;
              brightB = b;
            }
          }
        }
      }

      const cov = count > 0 ? sumA / count : 0;
      const dx = gx + pad;
      const dy = gy + pad;
      covGrid[dy * gridW + dx] = cov;

      if (cov < 0.34 || wSum <= 0) continue;

      let r = sumR / wSum;
      let g = sumG / wSum;
      let b = sumB / wSum;
      const meanL = luma(r, g, b);

      // Conserva líneas oscuras interiores (visor, ojos, boca, nervaduras)
      if (opaqueCount > 0 && darkCount / opaqueCount >= 0.22 && minL < meanL - 34) {
        const mix = 0.58;
        r = r * (1 - mix) + darkR * mix;
        g = g * (1 - mix) + darkG * mix;
        b = b * (1 - mix) + darkB * mix;
      } else if (opaqueCount > 0 && brightCount / opaqueCount >= 0.2 && maxL > meanL + 44) {
        // Conserva brillos puntuales de ojos, estrellas y cristales
        const mix = 0.56;
        r = r * (1 - mix) + brightR * mix;
        g = g * (1 - mix) + brightG * mix;
        b = b * (1 - mix) + brightB * mix;
      }

      const outIdx = (dy * gridW + dx) * 4;
      rgba[outIdx] = Math.round(r);
      rgba[outIdx + 1] = Math.round(g);
      rgba[outIdx + 2] = Math.round(b);
      rgba[outIdx + 3] = 255;
    }
  }

  // Limpia islas diminutas de ruido y convierte burbujas/estrellas sueltas en destellos limpios
  const visited = new Uint8Array(gridW * gridH);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  const components = [];
  let largestCompId = -1;
  let largestCompSize = 0;

  for (let y = 0; y < gridH; y += 1) {
    for (let x = 0; x < gridW; x += 1) {
      const p = y * gridW + x;
      if (visited[p] || rgba[p * 4 + 3] === 0) continue;
      const comp = [];
      const queue = [p];
      visited[p] = 1;
      while (queue.length > 0) {
        const cur = queue.pop();
        comp.push(cur);
        const cx0 = cur % gridW;
        const cy0 = Math.floor(cur / gridW);
        for (const [dx, dy] of dirs) {
          const nx = cx0 + dx;
          const ny = cy0 + dy;
          if (nx < 0 || nx >= gridW || ny < 0 || ny >= gridH) continue;
          const np = ny * gridW + nx;
          if (!visited[np] && rgba[np * 4 + 3] > 0) {
            visited[np] = 1;
            queue.push(np);
          }
        }
      }
      if (comp.length > largestCompSize) {
        largestCompSize = comp.length;
        largestCompId = components.length;
      }
      components.push(comp);
    }
  }

  const isSmallDetached = new Uint8Array(gridW * gridH);
  components.forEach((comp, idx) => {
    if (idx === largestCompId) return;
    if (comp.length <= 3) {
      // Polvo residual de recorte (<4 px lógicos): lo limpiamos para silueta impecable
      for (const p of comp) {
        rgba[p * 4 + 3] = 0;
      }
    } else if (comp.length <= 12) {
      // Islas pequeñas legítimas (estrellas cósmicas o pétalos flotantes): no oscurecer como borde pesado
      for (const p of comp) {
        isSmallDetached[p] = 1;
      }
    }
  });

  // Refuerza contorno pixel-art limpio de 1px en el cuerpo principal evitando halos claros
  for (let y = 1; y < gridH - 1; y += 1) {
    for (let x = 1; x < gridW - 1; x += 1) {
      const p = y * gridW + x;
      const idx = p * 4;
      if (rgba[idx + 3] === 0 || isSmallDetached[p]) continue;
      const isEdge =
        rgba[((y - 1) * gridW + x) * 4 + 3] === 0 ||
        rgba[((y + 1) * gridW + x) * 4 + 3] === 0 ||
        rgba[(y * gridW + (x - 1)) * 4 + 3] === 0 ||
        rgba[(y * gridW + (x + 1)) * 4 + 3] === 0;

      if (isEdge) {
        const cov = covGrid[p];
        const pxLuma = luma(rgba[idx], rgba[idx + 1], rgba[idx + 2]);
        if (pxLuma < 228) {
          const mix = cov < 0.72 ? 0.62 : 0.36;
          rgba[idx] = Math.round(rgba[idx] * (1 - mix) + outlineRgb[0] * mix);
          rgba[idx + 1] = Math.round(rgba[idx + 1] * (1 - mix) + outlineRgb[1] * mix);
          rgba[idx + 2] = Math.round(rgba[idx + 2] * (1 - mix) + outlineRgb[2] * mix);
        }
      }
    }
  }

  const quantized = quantizePalette(gridW, gridH, rgba, maxColors, 6);
  return { width: gridW, height: gridH, data: quantized };
}

function upscaleNearest(grid, scale = PIXEL_SCALE) {
  const outW = grid.width * scale;
  const outH = grid.height * scale;
  const out = new Uint8Array(outW * outH * 4);

  for (let gy = 0; gy < grid.height; gy += 1) {
    for (let gx = 0; gx < grid.width; gx += 1) {
      const sIdx = (gy * grid.width + gx) * 4;
      const a = grid.data[sIdx + 3];
      if (a === 0) continue;
      const r = grid.data[sIdx];
      const g = grid.data[sIdx + 1];
      const b = grid.data[sIdx + 2];

      for (let dy = 0; dy < scale; dy += 1) {
        const rowStart = ((gy * scale + dy) * outW + gx * scale) * 4;
        for (let dx = 0; dx < scale; dx += 1) {
          const dIdx = rowStart + dx * 4;
          out[dIdx] = r;
          out[dIdx + 1] = g;
          out[dIdx + 2] = b;
          out[dIdx + 3] = a;
        }
      }
    }
  }
  return { width: outW, height: outH, data: out };
}

/* ============================================================================
 * 3. MOTOR DE ANIMACIÓN PIXEL-ART POR ESPECIE Y ETAPA (4 FOTOGRAMAS)
 * ============================================================================ */

function setPx(buf, w, h, x, y, r, g, b, a = 255) {
  if (x < 0 || x >= w || y < 0 || y >= h) return;
  const idx = (y * w + x) * 4;
  buf[idx] = r;
  buf[idx + 1] = g;
  buf[idx + 2] = b;
  buf[idx + 3] = a;
}

function drawSparkleCross(buf, w, h, cx, cy, coreRgb, armRgb, armLen = 1) {
  setPx(buf, w, h, cx, cy, coreRgb[0], coreRgb[1], coreRgb[2]);
  if (armLen >= 1) {
    setPx(buf, w, h, cx - 1, cy, armRgb[0], armRgb[1], armRgb[2]);
    setPx(buf, w, h, cx + 1, cy, armRgb[0], armRgb[1], armRgb[2]);
    setPx(buf, w, h, cx, cy - 1, armRgb[0], armRgb[1], armRgb[2]);
    setPx(buf, w, h, cx, cy + 1, armRgb[0], armRgb[1], armRgb[2]);
  }
}

/**
 * Genera 4 fotogramas lógicos de animación pixel-art mediante muestreo inverso
 * por regiones anatómicas (sin subpíxeles ni interpolación borrosa), añadiendo
 * destellos pixelados propios de cada criatura.
 */
function buildSpeciesFrames(baseGrid, species, stage) {
  const { width: W, height: H, data: src } = baseGrid;
  const cx = W / 2;
  const frames = [];

  for (let f = 0; f < 4; f += 1) {
    if (f === 0) {
      frames.push({ width: W, height: H, data: new Uint8Array(src) });
      continue;
    }

    const dst = new Uint8Array(W * H * 4);

    for (let y = 0; y < H; y += 1) {
      const ny = y / H;
      for (let x = 0; x < W; x += 1) {
        const nx = (x - cx) / (W / 2); // -1..1
        const absNx = Math.abs(nx);
        const signX = nx < 0 ? -1 : 1;

        let sx = x;
        let sy = y;

        if (species === "escarabajo") {
          // Respiración continua del cuerpo completo (sin cortes horizontales)
          const bodyBob = f === 1 ? 1 : f === 2 ? 2 : f === 3 ? 1 : 0;
          sy = y + bodyBob;

          // Alas / capa de élitros laterales (se abren suavemente hasta las puntas inferiores)
          if (ny > 0.26 && absNx > 0.28) {
            const wX = Math.min(1, (absNx - 0.28) / 0.24);
            const wY = Math.min(1, (ny - 0.26) / 0.16);
            const maxFlutter = f === 1 ? 1.4 : f === 2 ? (stage >= 3 ? 2.6 : 2.0) : f === 3 ? 1.0 : 0;
            const flutter = Math.round(wX * wY * maxFlutter);
            sx = x - signX * flutter;
            if (f === 2 && flutter >= 2) sy += 1;
          }

          // Hojas superiores en etapa 1 se mecen suavemente
          if (stage === 1 && ny < 0.34) {
            const leafW = Math.max(0, (0.34 - ny) / 0.24);
            const sway = Math.round(leafW * (f === 1 ? -1.5 : f === 3 ? 1.5 : 0));
            sx = x - sway;
          }

          // Patitas centrales alternan paso sin tocar las puntas exteriores de la capa
          if (ny >= 0.8 && absNx <= 0.26) {
            if (f === 1 && nx < -0.04) sy += 1;
            else if (f === 3 && nx > 0.04) sy += 1;
          }
        } else if (species === "conejo-flor") {
          // Bote alegre continuo sin costuras
          const bodyBob = f === 1 ? 1 : f === 2 ? 2 : f === 3 ? 1 : 0;
          sy = y + bodyBob;

          // Orejas largas y flores naranjas superiores con peso gradual desde la frente
          if (ny < 0.4) {
            const earW = Math.min(1, Math.max(0, (0.4 - ny) / 0.26));
            const dir = f === 1 ? -2 : f === 3 ? 2 : 0;
            sx = x - Math.round(earW * dir);
          }

          // Corola / alas y vestido de pétalos laterales respirando de forma orgánica
          if (stage >= 2 && ny > 0.24 && absNx > 0.26) {
            const petalW = Math.min(1, (absNx - 0.26) / 0.26);
            const maxBloom = f === 1 ? 1.3 : f === 2 ? 2.2 : f === 3 ? 1.0 : 0;
            sx -= signX * Math.round(petalW * maxBloom);
          }

          // Ondulación suave de las puntas inferiores del vestido floral
          if (stage >= 3 && ny >= 0.74) {
            const hemW = (ny - 0.74) / 0.26;
            const wave = Math.round(hemW * 1.6 * Math.sin(nx * 3.2 + f * (Math.PI / 2)));
            sy += wave;
          }
        } else if (species === "medusa") {
          // Propulsión acuática continua + campana elástica + tentáculos sinusoidales continuos
          const floatOffset = f === 1 ? 1 : f === 2 ? 3 : f === 3 ? 2 : 0;
          sy = y + floatOffset;

          if (ny < 0.46) {
            // Peso nulo en ny=0 y ny=0.46 para transición C0 perfecta con los tentáculos
            const bellY = Math.sin((ny / 0.46) * Math.PI);
            const bellX = Math.min(1, Math.max(0, (absNx - 0.18) / 0.32));
            const pulse = f === 1 ? (stage >= 2 ? 2.1 : 1.4) : f === 2 && stage >= 2 ? -1.2 : 0;
            sx = x - signX * Math.round(bellY * bellX * pulse);
          } else {
            const depth = (ny - 0.46) / 0.54; // 0 en la unión, 1 en las puntas
            const amp = (stage === 1 ? 1.4 : stage === 2 ? 2.4 : 3.2) * depth;
            const waveDx = Math.round(amp * Math.sin(depth * 4.4 - f * (Math.PI / 2)));
            sx = x - waveDx;
          }
        }

        if (sx >= 0 && sx < W && sy >= 0 && sy < H) {
          const sIdx = (sy * W + sx) * 4;
          if (src[sIdx + 3] > 0) {
            const dIdx = (y * W + x) * 4;
            dst[dIdx] = src[sIdx];
            dst[dIdx + 1] = src[sIdx + 1];
            dst[dIdx + 2] = src[sIdx + 2];
            dst[dIdx + 3] = 255;
          }
        }
      }
    }

    // Detalles pixel-art animados exclusivos por especie (destellos, polen, pétalos, burbujas)
    if (species === "escarabajo" && stage >= 2) {
      // Destello ámbar/dorado en las puntas de los cuernos o gema pectoral
      const glintY = Math.round(H * 0.14);
      const glintX = Math.round(cx + (f === 1 ? -W * 0.14 : f === 2 ? W * 0.14 : 0));
      if (f === 1 || f === 2) {
        drawSparkleCross(dst, W, H, glintX, glintY, [255, 249, 196], [245, 166, 35], 1);
      }
      if (stage === 4 && f === 2) {
        // Pulso luminoso en el rombo ámbar del pecho de Arboris Supremo
        drawSparkleCross(dst, W, H, Math.round(cx), Math.round(H * 0.55), [255, 252, 220], [255, 190, 50], 1);
      }
    } else if (species === "conejo-flor" && stage >= 2) {
      // Pétalos/chispas florales ascendentes alrededor de Lunareja y Celestina
      const p1x = Math.round(W * 0.16);
      const p1y = Math.round(H * (0.64 - f * 0.04));
      const p2x = Math.round(W * 0.84);
      const p2y = Math.round(H * (0.52 - ((f + 1) % 4) * 0.04));
      setPx(dst, W, H, p1x, p1y, 255, 120, 72);
      setPx(dst, W, H, p1x + 1, p1y, 226, 58, 52);
      if (stage >= 3) {
        drawSparkleCross(dst, W, H, p2x, p2y, [255, 240, 180], [255, 145, 66], 1);
      }
    } else if (species === "medusa" && stage >= 2) {
      // Burbujas y estrellas bioluminiscentes flotando junto a la campana cósmica
      const s1x = Math.round(W * 0.15);
      const s1y = Math.round(H * (0.34 - f * 0.03));
      const s2x = Math.round(W * 0.85);
      const s2y = Math.round(H * (0.28 - ((f + 2) % 4) * 0.025));
      if (f === 1 || f === 3) {
        drawSparkleCross(dst, W, H, s1x, s1y, [255, 255, 255], [127, 212, 242], 1);
      }
      if (stage >= 3 && (f === 2 || f === 3)) {
        drawSparkleCross(dst, W, H, s2x, s2y, [255, 255, 255], [255, 168, 228], 1);
      }
    }

    frames.push({ width: W, height: H, data: dst });
  }

  return frames;
}

function packHorizontalSheet(upscaledFrames) {
  const frameW = upscaledFrames[0].width;
  const frameH = upscaledFrames[0].height;
  const sheetW = frameW * upscaledFrames.length;
  const sheetData = new Uint8Array(sheetW * frameH * 4);

  upscaledFrames.forEach((frame, fIdx) => {
    for (let y = 0; y < frameH; y += 1) {
      const srcStart = y * frameW * 4;
      const dstStart = (y * sheetW + fIdx * frameW) * 4;
      sheetData.set(frame.data.subarray(srcStart, srcStart + frameW * 4), dstStart);
    }
  });

  return { width: sheetW, height: frameH, data: sheetData };
}

/* ============================================================================
 * 4. EJECUCIÓN PRINCIPAL (9 EVOLUCIONES + 3 BASES = 12 HOJAS DE ANIMACIÓN)
 * ============================================================================ */

const EVOLUTION_TARGETS = [
  {
    name: "escarabajo-intermedia",
    species: "escarabajo",
    stage: 2,
    logicalH: 82,
    pad: 7,
    outline: [15, 38, 29],
    colors: 44,
  },
  {
    name: "escarabajo-final",
    species: "escarabajo",
    stage: 3,
    logicalH: 94,
    pad: 7,
    outline: [15, 38, 29],
    colors: 48,
  },
  {
    name: "escarabajo-suprema",
    species: "escarabajo",
    stage: 4,
    logicalH: 106,
    pad: 8,
    outline: [15, 38, 29],
    colors: 52,
  },
  {
    name: "conejo-flor-intermedia",
    species: "conejo-flor",
    stage: 2,
    logicalH: 82,
    pad: 7,
    outline: [58, 15, 24],
    colors: 44,
  },
  {
    name: "conejo-flor-final",
    species: "conejo-flor",
    stage: 3,
    logicalH: 94,
    pad: 7,
    outline: [58, 15, 24],
    colors: 48,
  },
  {
    name: "conejo-flor-suprema",
    species: "conejo-flor",
    stage: 4,
    logicalH: 106,
    pad: 8,
    outline: [58, 15, 24],
    colors: 52,
  },
  {
    name: "medusa-intermedia",
    species: "medusa",
    stage: 2,
    logicalH: 84,
    pad: 7,
    outline: [24, 19, 61],
    colors: 46,
  },
  {
    name: "medusa-final",
    species: "medusa",
    stage: 3,
    logicalH: 98,
    pad: 7,
    outline: [24, 19, 61],
    colors: 50,
  },
  {
    name: "medusa-suprema",
    species: "medusa",
    stage: 4,
    logicalH: 110,
    pad: 8,
    outline: [24, 19, 61],
    colors: 56,
  },
];

function main() {
  const backupDir = process.env.PIXEL_BACKUP_DIR || "";
  if (backupDir) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  console.log("=== Conversión 16-bit Pixel Art + Hojas de Animación (3 etapas × 3 especies) ===");

  for (const item of EVOLUTION_TARGETS) {
    const publicPng = path.join(EVOLUTIONS_DIR, `${item.name}.png`);
    const backupPng = backupDir ? path.join(backupDir, `${item.name}.png`) : "";

    if (backupPng && !fs.existsSync(backupPng)) {
      fs.copyFileSync(publicPng, backupPng);
    }

    const sourcePath = backupPng && fs.existsSync(backupPng) ? backupPng : publicPng;
    const srcBuf = fs.readFileSync(sourcePath);
    // Guarda anti-degradación: colorType 3 = PNG indexado, es decir, ya
    // es la salida pixel art de una ejecución anterior. Sin respaldo HD
    // no se reprocesa (antes se degradaba en silencio).
    if (sourcePath === publicPng && srcBuf[25] === 3 && !process.env.PIXEL_FORCE) {
      console.warn(
        `[SKIP] ${item.name}: ya es pixel art indexado y no hay PIXEL_BACKUP_DIR con el HD original. ` +
          "Define PIXEL_BACKUP_DIR o PIXEL_FORCE=1 si de verdad quieres reprocesarlo.",
      );
      continue;
    }
    const srcImg = decodePng(srcBuf);

    const logicalGrid = convertHdToLogicalGrid(
      srcImg,
      item.logicalH,
      item.pad,
      item.outline,
      item.colors,
    );

    // 1. Sprite estático en Pixel Art 4x
    const staticUpscaled = upscaleNearest(logicalGrid, PIXEL_SCALE);
    const staticPng = encodePng(staticUpscaled.width, staticUpscaled.height, staticUpscaled.data);
    fs.writeFileSync(publicPng, staticPng);

    // 2. Hoja de 4 fotogramas animados en Pixel Art 4x
    const logicalFrames = buildSpeciesFrames(logicalGrid, item.species, item.stage);
    const upscaledFrames = logicalFrames.map((f) => upscaleNearest(f, PIXEL_SCALE));
    const sheet = packHorizontalSheet(upscaledFrames);
    const sheetPng = encodePng(sheet.width, sheet.height, sheet.data);
    const sheetPath = path.join(EVOLUTIONS_DIR, `${item.name}-sheet.png`);
    fs.writeFileSync(sheetPath, sheetPng);

    console.log(
      `[OK] ${item.name}: HD ${srcImg.width}x${srcImg.height} (${Math.round(srcBuf.length / 1024)}KB)` +
        ` -> PixelArt ${staticUpscaled.width}x${staticUpscaled.height} (${Math.round(staticPng.length / 1024)}KB)` +
        ` + Sheet 4f ${sheet.width}x${sheet.height} (${Math.round(sheetPng.length / 1024)}KB)`,
    );
  }
}

main();
