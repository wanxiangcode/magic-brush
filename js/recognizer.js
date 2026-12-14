// 涂鸦识别（主线程这一侧）：笔画 → 28×28 位图 → Worker 里的 QuickDraw 345 类 MobileViT（fp16 ONNX）。
// 为了更准更稳：同一幅画按几种“画法”（线粗细、留白、轻微旋转）各渲染一张，一次批量推理，取几何平均（测试时增强 TTA）。
import { LABELS } from './labels.js';

const VARIANT = new URLSearchParams(location.search).get('model') || 'fp16'; // fp16 默认；int8 量化版准确率掉得厉害，别用
let worker = null, loading = null, isReady = false, seq = 0;
const pending = new Map();

function call(msg, transfer) {
  return new Promise((ok, bad) => { const id = ++seq; pending.set(id, { ok, bad }); worker.postMessage({ ...msg, id }, transfer || []); });
}
export function loadModel() {
  if (loading) return loading;
  worker = new Worker(new URL('./recog-worker.js', import.meta.url));
  worker.onmessage = e => {
    const m = e.data, p = pending.get(m.id); if (!p) return; pending.delete(m.id);
    m.type === 'error' ? p.bad(new Error(m.message)) : p.ok(m);
  };
  worker.onerror = e => { for (const p of pending.values()) p.bad(new Error(e.message || 'worker error')); pending.clear(); };
  loading = call({ type: 'init', variant: VARIANT }).then(() => { isReady = true; return true; });
  loading.catch(() => { loading = null; try { worker.terminate(); } catch (e) { } });
  return loading;
}
export const ready = () => isReady;

/* ---------- 位图 ---------- */
const BIG = 112;
const big = document.createElement('canvas'); big.width = big.height = BIG;
const small = document.createElement('canvas'); small.width = small.height = 28;
// 两张都用软件渲染（willReadFrequently）：显卡加速的缩放结果和软件不同，会让同一幅画在不同电脑上认成不同东西
const bg = big.getContext('2d', { willReadFrequently: true }), sg = small.getContext('2d', { willReadFrequently: true });
// 每种视角：lw = 28 像素尺度下的线宽，pad = 留白比例，rot = 旋转（弧度）
// 实测（tests/sketches.js）：模型对线宽很敏感；三种线宽/留白一起投票最稳，旋转反而变差
export const VIEWS = [
  { lw: 1.1, pad: .08, rot: 0 },
  { lw: 1.4, pad: .10, rot: 0 },
  { lw: 1.7, pad: .12, rot: 0 },
];
export function rasterize(strokes, v = VIEWS[0], out = new Float32Array(784), off = 0) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const st of strokes) for (const [x, y] of st) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  let P = strokes;
  if (v.rot) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, c = Math.cos(v.rot), s = Math.sin(v.rot);
    P = strokes.map(st => st.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]));
    x0 = 1e9; y0 = 1e9; x1 = -1e9; y1 = -1e9;
    for (const st of P) for (const [x, y] of st) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  const size = Math.max(x1 - x0, y1 - y0, 1), pad = BIG * v.pad, k = (BIG - pad * 2) / size;
  const ox = (BIG - (x1 - x0) * k) / 2, oy = (BIG - (y1 - y0) * k) / 2;
  bg.fillStyle = '#000'; bg.fillRect(0, 0, BIG, BIG);
  bg.strokeStyle = '#fff'; bg.fillStyle = '#fff'; bg.lineWidth = BIG / 28 * v.lw; bg.lineCap = 'round'; bg.lineJoin = 'round';
  for (const st of P) {
    if (st.length === 1) { bg.beginPath(); bg.arc((st[0][0] - x0) * k + ox, (st[0][1] - y0) * k + oy, bg.lineWidth / 2, 0, 7); bg.fill(); continue; }
    bg.beginPath(); st.forEach(([x, y], i) => { const X = (x - x0) * k + ox, Y = (y - y0) * k + oy; i ? bg.lineTo(X, Y) : bg.moveTo(X, Y); }); bg.stroke();
  }
  sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high';
  sg.clearRect(0, 0, 28, 28); sg.drawImage(big, 0, 0, 28, 28);
  const px = sg.getImageData(0, 0, 28, 28).data;
  for (let i = 0; i < 784; i++) out[off + i] = px[i * 4] / 255;
  return out;
}

/* ---------- 自定义类别：用模型输出当“特征”，和存好的样本比相似度（不用重新训练） ---------- */
const PROTOS = []; // { label, vec }
export async function addPrototype(label, strokes) {
  const p = await probs(strokes); PROTOS.push({ label, vec: p.map(Math.sqrt) });
}
function nearestProto(p) {
  if (!PROTOS.length) return null;
  const q = p.map(Math.sqrt); let best = null;
  for (const pr of PROTOS) { let s = 0; for (let i = 0; i < q.length; i++) s += q[i] * pr.vec[i]; if (!best || s > best.sim) best = { label: pr.label, sim: s }; }
  return best; // Bhattacharyya 系数，0..1
}

export async function probs(strokes, views = VIEWS) {
  if (!isReady) await loadModel();
  const n = views.length, data = new Float32Array(784 * n);
  views.forEach((v, i) => rasterize(strokes, v, data, i * 784));
  const { logits } = await call({ type: 'run', data, n }, [data.buffer]);
  // 每个视角做 log-softmax，平均后再 softmax = 几何平均
  const acc = new Float64Array(345);
  for (let j = 0; j < n; j++) {
    let m = -1e9; for (let i = 0; i < 345; i++) m = Math.max(m, logits[j * 345 + i]);
    let z = 0; for (let i = 0; i < 345; i++) z += Math.exp(logits[j * 345 + i] - m);
    const lz = m + Math.log(z); for (let i = 0; i < 345; i++) acc[i] += (logits[j * 345 + i] - lz) / n;
  }
  let m = -1e9; for (const v of acc) m = Math.max(m, v);
  let z = 0; const p = Array.from(acc, v => { const e = Math.exp(v - m); z += e; return e; });
  return p.map(v => v / z);
}

export async function classify(strokes, views = VIEWS) {
  const p = await probs(strokes, views);
  const top = p.map((v, i) => ({ label: LABELS[i], p: v })).sort((a, b) => b.p - a.p).slice(0, 5);
  const near = nearestProto(p);
  if (near && near.sim > .82 && near.label !== top[0].label) top.unshift({ label: near.label, p: near.sim, proto: true });
  return top;
}

/* ---------- 手写数字（MNIST）：按 MNIST 的习惯渲染——数字缩进 20×20 的框里、按重心居中、粗笔画 ---------- */
export const DIGIT_LW = [1.9, 2.5, 3.1];
export function rasterDigit(strokes, lw = 2.5, out = new Float32Array(784), off = 0, scale = 1) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const st of strokes) for (const [x, y] of st) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const size = Math.max(x1 - x0, y1 - y0, 1), k = BIG * 20 / 28 / size;
  const ox = (BIG - (x1 - x0) * k) / 2, oy = (BIG - (y1 - y0) * k) / 2;
  bg.fillStyle = '#000'; bg.fillRect(0, 0, BIG, BIG);
  bg.strokeStyle = '#fff'; bg.fillStyle = '#fff'; bg.lineWidth = BIG / 28 * lw; bg.lineCap = 'round'; bg.lineJoin = 'round';
  for (const st of strokes) {
    bg.beginPath(); st.forEach(([x, y], i) => { const X = (x - x0) * k + ox, Y = (y - y0) * k + oy; i ? bg.lineTo(X, Y) : bg.moveTo(X, Y); });
    if (st.length === 1) bg.lineTo((st[0][0] - x0) * k + ox + .1, (st[0][1] - y0) * k + oy);
    bg.stroke();
  }
  sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high';
  sg.clearRect(0, 0, 28, 28); sg.drawImage(big, 0, 0, 28, 28);
  const px = sg.getImageData(0, 0, 28, 28).data, v = new Float32Array(784);
  let sx = 0, sy = 0, sm = 0;
  for (let i = 0; i < 784; i++) { v[i] = px[i * 4] / 255; sx += (i % 28) * v[i]; sy += Math.floor(i / 28) * v[i]; sm += v[i]; }
  const dx = Math.round(13.5 - sx / (sm || 1)), dy = Math.round(13.5 - sy / (sm || 1));
  for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
    const X = x - dx, Y = y - dy;
    out[off + y * 28 + x] = X >= 0 && X < 28 && Y >= 0 && Y < 28 ? v[Y * 28 + X] * scale : 0;
  }
  return out;
}
// 返回 [{ digit, p }]（几个线宽取平均概率）；模型没载入时返回 null
export async function digitProbs(strokes, scale = 1) {
  if (!isReady) await loadModel();
  const n = DIGIT_LW.length, data = new Float32Array(784 * n);
  DIGIT_LW.forEach((lw, i) => rasterDigit(strokes, lw, data, i * 784, scale));
  const { logits } = await call({ type: 'digits', data, n });
  if (!logits) return null;
  const acc = new Float64Array(10);
  for (let j = 0; j < n; j++) {
    let m = -1e9; for (let i = 0; i < 10; i++) m = Math.max(m, logits[j * 10 + i]);
    let z = 0; for (let i = 0; i < 10; i++) z += Math.exp(logits[j * 10 + i] - m);
    for (let i = 0; i < 10; i++) acc[i] += Math.exp(logits[j * 10 + i] - m) / z / n;
  }
  return Array.from(acc, (p, digit) => ({ digit, p })).sort((a, b) => b.p - a.p);
}
