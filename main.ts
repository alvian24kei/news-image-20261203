// News Image — 3 December 2026.
// Copies the bundled front-page image (entry.png) to the output directory
// after validating it is a whole PNG of at most 1024x1024 pixels.
// No network. Deterministic: the same bytes are written on every run.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const target = join(outDir, "entry.png");

const bytes = readFileSync(source);

// The file must start with the PNG signature.
if (!bytes.subarray(0, 8).equals(PNG_MAGIC)) {
  throw new Error("entry.png is not a PNG file");
}

// The first chunk must be IHDR; read its width and height.
const ihdrLength = bytes.readUInt32BE(8);
const ihdrType = bytes.subarray(12, 16).toString("ascii");
if (ihdrType !== "IHDR" || ihdrLength !== 13) {
  throw new Error("entry.png has no valid IHDR chunk");
}
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
if (width > 1024 || height > 1024) {
  throw new Error(`entry.png is ${width}x${height}, over the 1024x1024 limit`);
}
if (bytes.length > 1048576) {
  throw new Error(`entry.png is ${bytes.length} bytes, over the 1 MiB limit`);
}

// Walk the chunk chain: every chunk must fit inside the file and the file
// must end exactly on the IEND chunk, so the image is whole, not truncated.
let offset = 8;
let sawIEND = false;
while (offset + 8 <= bytes.length) {
  const chunkLength = bytes.readUInt32BE(offset);
  const chunkType = bytes.subarray(offset + 4, offset + 8).toString("ascii");
  const chunkEnd = offset + 12 + chunkLength;
  if (chunkEnd > bytes.length) {
    throw new Error(`entry.png chunk ${chunkType} runs past the end of the file`);
  }
  offset = chunkEnd;
  if (chunkType === "IEND") {
    sawIEND = true;
    break;
  }
}
if (!sawIEND || offset !== bytes.length) {
  throw new Error("entry.png does not end on a complete IEND chunk");
}

mkdirSync(outDir, { recursive: true });
writeFileSync(target, bytes);
console.log(`wrote ${target} (${width}x${height}, ${bytes.length} bytes)`);
