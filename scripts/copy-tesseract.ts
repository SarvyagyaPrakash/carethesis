import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("public/tesseract");
fs.mkdirSync(OUT_DIR, { recursive: true });

const filesToCopy: Array<{ src: string; dest: string }> = [
  {
    src: "node_modules/tesseract.js/dist/worker.min.js",
    dest: path.join(OUT_DIR, "worker.min.js"),
  },
  {
    src: "node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
    dest: path.join(OUT_DIR, "tesseract-core-relaxedsimd-lstm.wasm.js"),
  },
  {
    src: "node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm",
    dest: path.join(OUT_DIR, "tesseract-core-relaxedsimd-lstm.wasm"),
  },
  {
    src: "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
    dest: path.join(OUT_DIR, "tesseract-core-simd-lstm.wasm.js"),
  },
  {
    src: "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm",
    dest: path.join(OUT_DIR, "tesseract-core-simd-lstm.wasm"),
  },
  {
    src: "node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js",
    dest: path.join(OUT_DIR, "tesseract-core-lstm.wasm.js"),
  },
  {
    src: "node_modules/tesseract.js-core/tesseract-core-lstm.wasm",
    dest: path.join(OUT_DIR, "tesseract-core-lstm.wasm"),
  },
];

let copied = 0;
for (const f of filesToCopy) {
  if (fs.existsSync(f.src)) {
    fs.copyFileSync(f.src, f.dest);
    copied++;
  }
}
console.log(`Copied ${copied} Tesseract worker/core files to public/tesseract/`);
