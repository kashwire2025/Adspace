import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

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

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, pixelAt) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0;
    for (let x = 0; x < width; x += 1) {
      const offset = y * stride + 1 + x * 4;
      const [r, g, b, a] = pixelAt(x, y);
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      raw[offset + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const NAVY = [5, 26, 48, 255];
const WHITE = [255, 255, 255, 255];

function inTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d2 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const d3 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNegative && hasPositive);
}

function pixelAt(x, y, size, scale) {
  const nx = x / size;
  const ny = y / size;
  const sx = nx * scale + (1 - scale) / 2;
  const sy = ny * scale + (1 - scale) / 2;

  const inOuter = inTriangle(sx, sy, 0.5, 0.16, 0.18, 0.84, 0.82, 0.84);
  const inInner = inTriangle(sx, sy, 0.5, 0.4, 0.34, 0.72, 0.66, 0.72);

  if (inOuter && !inInner) {
    const inCrossbar = sx > 0.36 && sx < 0.64 && sy > 0.5 && sy < 0.58;
    return inCrossbar ? NAVY : WHITE;
  }

  return NAVY;
}

const targets = [
  ["icon-192.png", 192, 1],
  ["icon-512.png", 512, 1],
  ["icon-maskable-512.png", 512, 0.72],
];

for (const [name, size, scale] of targets) {
  writeFileSync(
    new URL(`../public/${name}`, import.meta.url),
    encodePng(size, size, (x, y) => pixelAt(x, y, size, scale)),
  );
}
