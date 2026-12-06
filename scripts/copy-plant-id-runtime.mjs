// Copies the browser runtime for plant recognition into public/ so the site serves it itself
// (worker scripts can't load from another domain). Runs on postinstall, locally and on Vercel.
import fs from 'node:fs';

const out = 'public/plant-id/vendor';
fs.mkdirSync(out, { recursive: true });
const files = {
  'node_modules/@huggingface/transformers/dist/transformers.min.js': 'transformers.min.js',
  // Plain (non-JSEP) ONNX Runtime build: CPU/WebAssembly only, smallest, works on every Safari.
  'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs': 'ort-wasm-simd-threaded.mjs',
  'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm': 'ort-wasm-simd-threaded.wasm',
};
for (const [from, to] of Object.entries(files)) {
  if (!fs.existsSync(from)) {
    console.warn(`plant-id runtime: missing ${from} (run npm install)`);
    continue;
  }
  fs.copyFileSync(from, `${out}/${to}`);
}
console.log(`plant-id runtime copied to ${out}`);
