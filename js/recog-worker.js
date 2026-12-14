// 识别放在 Worker 里跑：推理不卡画面。经典 Worker（不是 module），用 importScripts 载入 onnxruntime-web 的纯 wasm 版。
const BASE = new URL('../', self.location.href).href;
const LOCAL_MODEL = BASE + 'models/quickdraw-mobilevit-small-fp16.bin';
const REMOTE_MODEL = 'https://huggingface.co/Xenova/quickdraw-mobilevit-small/resolve/main/onnx/model_fp16.onnx';
const CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
let session = null, dsession = null, batchOK = true;
// 手写数字：ONNX 模型库里的 MNIST（Apache-2.0，26KB），输入 1×1×28×28，输出 10 类
const DIGIT_MODEL = BASE + 'models/mnist-12.bin';

async function init(variant) {
  try { importScripts(BASE + 'vendor/ort.wasm.min.js');
    // 文件名用 .js / .bin：B站 Toy 只收白名单后缀（.mjs、.onnx 会被过滤）
    ort.env.wasm.wasmPaths = { mjs: BASE + 'vendor/ort-wasm-simd-threaded.js', wasm: BASE + 'vendor/ort-wasm-simd-threaded.wasm' }; }
  catch (e) { importScripts(CDN + 'ort.wasm.min.js'); ort.env.wasm.wasmPaths = CDN; }
  ort.env.wasm.numThreads = 1; // 单线程：不需要跨源隔离，手机上更省电更稳
  const urls = variant === 'fp16' ? [LOCAL_MODEL, REMOTE_MODEL]
    : [`https://huggingface.co/Xenova/quickdraw-mobilevit-small/resolve/main/onnx/${variant === 'fp32' ? 'model' : 'model_' + variant}.onnx`];
  let buf = null;
  // 模型存进 Cache Storage，第二次打开不用再读 10MB（换模型时改 CACHE 名字）
  const CACHE = 'magic-brush-model-v1';
  for (const u of urls) {
    try {
      let r = self.caches ? await (await caches.open(CACHE)).match(u) : null;
      if (!r) { r = await fetch(u); if (r.ok && self.caches) (await caches.open(CACHE)).put(u, r.clone()).catch(() => { }); }
      if (r && r.ok) { buf = await r.arrayBuffer(); break; }
    } catch (e) { }
  }
  if (!buf) throw new Error('模型下载失败');
  session = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  await run(new Float32Array(784 * 2), 2); // 预热，同时探测能不能批量
  try { dsession = await ort.InferenceSession.create(await (await fetch(DIGIT_MODEL)).arrayBuffer(), { executionProviders: ['wasm'] }); } catch (e) { dsession = null; }
}
async function runDigits(data, n) {
  if (!dsession) return null;
  const name = dsession.inputNames[0], out = dsession.outputNames[0], res = new Float32Array(n * 10);
  for (let i = 0; i < n; i++) res.set((await dsession.run({ [name]: new ort.Tensor('float32', data.slice(i * 784, (i + 1) * 784), [1, 1, 28, 28]) }))[out].data, i * 10);
  return res;
}
async function run(data, n) {
  const name = session.inputNames[0], out = session.outputNames[0];
  if (batchOK) {
    try { const r = await session.run({ [name]: new ort.Tensor('float32', data, [n, 1, 28, 28]) }); return r[out].data; }
    catch (e) { batchOK = false; }
  }
  const res = new Float32Array(n * 345);
  for (let i = 0; i < n; i++) {
    const r = await session.run({ [name]: new ort.Tensor('float32', data.slice(i * 784, (i + 1) * 784), [1, 1, 28, 28]) });
    res.set(r[out].data, i * 345);
  }
  return res;
}
let q = Promise.resolve();
self.onmessage = e => {
  const m = e.data;
  q = q.then(async () => {
    try {
      if (m.type === 'init') { await init(m.variant); self.postMessage({ type: 'ready', id: m.id, batch: batchOK }); }
      else if (m.type === 'digits') { const logits = await runDigits(m.data, m.n); self.postMessage({ type: 'result', id: m.id, logits }); }
      else if (m.type === 'run') { const logits = new Float32Array(await run(m.data, m.n)); self.postMessage({ type: 'result', id: m.id, logits }, [logits.buffer]); }
    } catch (err) { self.postMessage({ type: 'error', id: m.id, message: String(err && err.message || err) }); }
  });
};
