// 1. Import from the official Deno Standard Library
import Context from "https://deno.land";

// 2. Setup the context (empty args since it's just a library)
const context = new Context({
  args: [],
  env: {},
});

// 3. Fetch and Instantiate
const response = await fetch('http://localhost/simplechess.wasm');
const wasmBytes = await response.arrayBuffer();
const { instance } = await WebAssembly.instantiate(wasmBytes, {
  "wasi_snapshot_preview1": context.exports,
  // Some C++ compilers still expect a few 'env' stubs
  "env": { 
    "memory": new WebAssembly.Memory({ initial: 256 }),
    "emscripten_memcpy_big": (dest, src, n) => { /* stub */ }
  }
});

// 4. Access your library
const chess = instance.exports;
console.log("Functions found:", Object.keys(chess));

