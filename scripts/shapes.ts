/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';

/** Width divided by height, read from the first bytes of a WebP file. */
function shape(file: Buffer): number {
  const kind = file.toString('latin1', 12, 16);
  if (kind === 'VP8X') return (file.readUIntLE(24, 3) + 1) / (file.readUIntLE(27, 3) + 1);
  if (kind === 'VP8L') {
    const bits = file.readUInt32LE(21);
    return ((bits & 0x3fff) + 1) / (((bits >> 14) & 0x3fff) + 1);
  }
  return (file.readUInt16LE(26) & 0x3fff) / (file.readUInt16LE(28) & 0x3fff);
}

/** The shape of every bottle photo by its file name, so a shelf can be laid out before the photos have loaded. */
export function bottleShapes(): Record<string, number> {
  const folder = new URL('../src/assets/bottles/', import.meta.url);
  return Object.fromEntries(
    readdirSync(folder)
      .filter((f) => f.endsWith('.webp'))
      .map((f) => [f.slice(0, -5), +shape(readFileSync(new URL(f, folder))).toFixed(3)]),
  );
}
