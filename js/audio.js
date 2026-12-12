// 声音引擎：沿用《涂鸦乐队》的实时合成（FM 电钢琴、八音盒、Karplus-Strong 拨弦、贝斯、鼓组、pad），不用任何录音。
// 全局一个时钟：BPM 100，四和弦循环 Fmaj7 – G – Em7 – Am7，五声音阶，所以所有物体一起响也和谐。

export let BPM = 100, S16 = 60 / BPM / 4;
export const STEPS = 64; // 4 小节一循环
// 只能在 ensureAudio 之前调用（延迟线按当时的速度建）
export function setBPM(b) { BPM = b; S16 = 60 / b / 4; }
const CHD = { Fmaj7: [5, 9, 0, 4], G: [7, 11, 2], Em7: [4, 7, 11, 2], Am7: [9, 0, 4, 7] };
export const PROG = ['Fmaj7', 'G', 'Em7', 'Am7'];
const PENT = [0, 2, 4, 7, 9];
export const mtof = m => 440 * 2 ** ((m - 69) / 12);
const pcOf = m => ((m % 12) + 12) % 12;
export const chordAt = s => PROG[Math.floor(s / 16) % 4];
export const chordPcs = s => CHD[chordAt(s)];

// 在 [lo, hi] 之间按序号取和弦音（idx 可以是 0..1 的比例，也可以是整数序号）
export function chordTones(s, lo, hi) {
  const pcs = chordPcs(s), out = [];
  for (let m = lo; m <= hi; m++) if (pcs.includes(pcOf(m))) out.push(m);
  return out;
}
export function chordToneAt(s, frac, lo = 60, hi = 84) {
  const t = chordTones(s, lo, hi); return t[Math.max(0, Math.min(t.length - 1, Math.round(frac * (t.length - 1))))];
}
export function pentAt(frac, lo = 60, hi = 88) {
  const t = []; for (let m = lo; m <= hi; m++) if (PENT.includes(pcOf(m))) t.push(m);
  return t[Math.max(0, Math.min(t.length - 1, Math.round(frac * (t.length - 1))))];
}
export const root = s => 36 + CHD[chordAt(s)][0] + (CHD[chordAt(s)][0] < 4 ? 12 : 0);

export const A = { ac: null, muted: false };
let ac, master, comp, revIn, dlyIn, padBus, noiseBuf, step = 0, abs = 0, nextT = 0;
const stepFns = [];

export function ensureAudio() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
  ac = A.ac = new AC();
  comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .25;
  master = ac.createGain(); master.gain.value = A.muted ? 0 : .85; master.connect(comp); comp.connect(ac.destination);
  const len = ac.sampleRate * 2.4, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
  const rev = ac.createConvolver(); rev.buffer = ir; revIn = ac.createGain(); const ro = ac.createGain(); ro.gain.value = .3;
  revIn.connect(rev); rev.connect(ro); ro.connect(master);
  padBus = ac.createGain(); padBus.gain.value = .9; padBus.connect(master);
  dlyIn = ac.createGain(); const dly = ac.createDelay(1);
  const fb = ac.createGain(), dlp = ac.createBiquadFilter(), dOut = ac.createGain();
  dly.delayTime.value = S16 * 3; fb.gain.value = .32; dlp.type = 'lowpass'; dlp.frequency.value = 2600; dOut.gain.value = .4;
  dlyIn.connect(dly); dly.connect(dlp); dlp.connect(fb); fb.connect(dly); dlp.connect(dOut); dOut.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  nextT = ac.currentTime + .1; step = 0;
  if (ac.state !== 'running') ac.resume();
  setInterval(tick, 25);
}
export function setMuted(m) {
  A.muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : .85, ac.currentTime, .05);
}
export const now = () => ac ? ac.currentTime : 0;
// 节拍回调：fn(step, time, absStep)，提前 0.12 秒排程；可以注册多个
export function onStep(fn) { stepFns.push(fn); }
// 录屏用：把总输出接一路到 MediaStream
export function tapStream() { const d = ac.createMediaStreamDestination(), g = ac.createGain(); g.gain.value = .8; comp.connect(g); g.connect(d); return d.stream; }
function tick() {
  const t = ac.currentTime;
  if (nextT < t - .2) nextT = t + .05; // 标签页切走回来后不补一大堆音
  while (nextT < t + .12) { for (const f of stepFns) f(step, nextT, abs); nextT += S16; step = (step + 1) % STEPS; abs++; }
}

function out(g, wet, pan, dest, dl) {
  let n = g;
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); n = p; }
  n.connect(dest || master);
  if (wet) { const s = ac.createGain(); s.gain.value = wet; n.connect(s); s.connect(revIn); }
  if (dl) { const s = ac.createGain(); s.gain.value = dl; n.connect(s); s.connect(dlyIn); }
}
function env(t, peak, a, dec) { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + dec); return g; }
function osc(type, f, t, end) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(end); return o; }
function noise(t, end) { const n = ac.createBufferSource(); n.buffer = noiseBuf; n.start(t, Math.random() * 1.5); n.stop(end); return n; }
function fm(t, f, ratio, idx0, idx1, idxT, amp, dec, pan, wet, dl) {
  const c = osc('sine', f, t, t + dec + .1), m = osc('sine', f * ratio, t, t + dec + .1), mg = ac.createGain();
  mg.gain.setValueAtTime(f * idx0, t); mg.gain.exponentialRampToValueAtTime(f * idx1, t + idxT);
  m.connect(mg); mg.connect(c.frequency);
  const g = env(t, amp, .005, dec); c.connect(g); out(g, wet, pan, master, dl);
}
const ok = () => ac && !A.muted;

export function piano(t, m, v = .7, pan = 0) {
  if (!ok()) return; const f = mtof(m), b = .4 + v;
  fm(t, f, 1, 1.5 * b, .05, .8, .19 * v, 1.9, pan, .25, .12);
  fm(t, f * 1.0025, 1, 1.1 * b, .04, .7, .11 * v, 1.6, pan * .5, .25, .12);
  const o = osc('sine', f * 4, t, t + .15), g = env(t, .045 * v, .001, .09); o.connect(g); out(g, .1, pan);
}
export function bell(t, m, v = .7, pan = 0) {
  if (!ok()) return; const f = mtof(m), sum = ac.createGain();
  for (const [r, a, d] of [[1, .15, 2], [2, .05, 1], [3.01, .028, .45], [4.16, .014, .25]]) {
    const o = osc('sine', f * r, t, t + d + .05), g = env(t, a * v, .002, d); o.connect(g); g.connect(sum);
  }
  out(sum, .4, pan, master, .3);
}
const ksCache = new Map();
function ksBuf(m) {
  if (ksCache.has(m)) return ksCache.get(m);
  const sr = ac.sampleRate, f = mtof(m), N = Math.max(2, Math.round(sr / f - .5)), len = Math.floor(sr * 1.8);
  const buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0), damp = .997 - Math.min(.006, f / 300000);
  let p = 0; for (let i = 0; i < N; i++) { p = p * .45 + (Math.random() * 2 - 1) * .55; d[i] = p; }
  for (let i = N; i < len; i++) { const a = d[i - N], c = i - N - 1 >= 0 ? d[i - N - 1] : a; d[i] = damp * .5 * (a + c); }
  const o = { buf, rate: f / (sr / (N + .5)) }; ksCache.set(m, o); return o;
}
export function pluck(t, m, v = .7, pan = 0) {
  if (!ok()) return; const { buf, rate } = ksBuf(m), s = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = buf; s.playbackRate.value = rate; hp.type = 'highpass'; hp.frequency.value = 90;
  g.gain.setValueAtTime(.6 * v, t); g.gain.setValueAtTime(.6 * v, t + 1.45); g.gain.linearRampToValueAtTime(0, t + 1.75);
  s.connect(hp); hp.connect(g); out(g, .3, pan, master, .14); s.start(t); s.stop(t + 1.8);
}
export function bass(t, m, v = .7, dur = .3, pan = 0) {
  if (!ok()) return; const f = mtof(m), lp = ac.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1500, t); lp.frequency.exponentialRampToValueAtTime(520, t + .25);
  const end = t + dur + .15, a = osc('sine', f, t, end), b = osc('triangle', f, t, end), g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.42 * v, t + .012); g.gain.setValueAtTime(.36 * v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .12);
  a.connect(lp); b.connect(lp); lp.connect(g); out(g, .04, pan);
}
export function kick(t, v = .7, pan = 0) {
  if (!ok()) return; const o = osc('sine', 150, t, t + .5); o.frequency.exponentialRampToValueAtTime(44, t + .13);
  const g = env(t, .9 * v, .002, .42); o.connect(g); out(g, 0, pan);
}
export function tom(t, v = .7, f0 = 140, pan = 0) {
  if (!ok()) return; const o = osc('sine', f0, t, t + .45); o.frequency.exponentialRampToValueAtTime(f0 * .6, t + .3);
  const g = env(t, .6 * v, .003, .38); o.connect(g); out(g, .15, pan);
}
export function snare(t, v = .7, pan = 0) {
  if (!ok()) return; const n = noise(t, t + .25), hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
  const g = env(t, .45 * v, .002, .19); n.connect(hp); hp.connect(g); out(g, .2, pan);
  const o = osc('triangle', 190, t, t + .15); o.frequency.exponentialRampToValueAtTime(140, t + .1);
  const g2 = env(t, .35 * v, .002, .1); o.connect(g2); out(g2, 0, pan);
}
export function clap(t, v = .7, pan = 0) {
  if (!ok()) return; const n = noise(t, t + .3), bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1;
  const g = ac.createGain(); g.gain.setValueAtTime(0, t);
  for (let k = 0; k < 3; k++) { const tt = t + k * .011; g.gain.setValueAtTime(.8 * v, tt); g.gain.exponentialRampToValueAtTime(.06 * v, tt + .01); }
  g.gain.setValueAtTime(.7 * v, t + .033); g.gain.exponentialRampToValueAtTime(.0008, t + .24);
  n.connect(bp); bp.connect(g); out(g, .25, pan);
}
export function hat(t, v = .5, open = false, pan = 0) {
  if (!ok()) return; const n = noise(t, t + .35), hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7500;
  const g = env(t, .2 * v, .001, open ? .3 : .045); n.connect(hp); hp.connect(g); out(g, .1, pan);
}
export function block(t, v = .6, f = 900, pan = 0) {
  if (!ok()) return; const o = osc('sine', f, t, t + .12), g = env(t, .35 * v, .001, .07); o.connect(g); out(g, .2, pan);
}
export function pad(t, s, dur) {
  if (!ok()) return; const pcs = chordPcs(s), notes = pcs.map(pc => 53 + ((pc - 5 + 12) % 12));
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .4;
  lp.frequency.setValueAtTime(600, t); lp.frequency.linearRampToValueAtTime(1000, t + dur * .6); lp.frequency.linearRampToValueAtTime(700, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.04, t + Math.min(.5, dur * .3)); g.gain.setValueAtTime(.04, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + .6);
  for (const m of notes) for (const d of [-7, 7]) { const o = osc('sawtooth', mtof(m), t, t + dur + .7); o.detune.value = d; o.connect(lp); }
  lp.connect(g); out(g, .5, 0, padBus);
}
// 小鸟/小鸡的“啾”：正弦哨音，先微扬再下滑
export function peep(t, m, v = .6, pan = 0) {
  if (!ok()) return; const f = mtof(m), len = .11, g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18 * v, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + len);
  const o = osc('sine', f * .97, t, t + len + .02); o.frequency.linearRampToValueAtTime(f * 1.06, t + .018); o.frequency.exponentialRampToValueAtTime(f * .78, t + len);
  o.connect(g); out(g, .25, pan, master, .1);
}
// 小猫“喵”：锯齿波 + 共振峰，音高先升后降
export function meow(t, m = 76, v = .6, pan = 0) {
  if (!ok()) return; const f = mtof(m), dur = .45, src = osc('sawtooth', f * .9, t, t + dur + .05);
  src.frequency.linearRampToValueAtTime(f * 1.12, t + .12); src.frequency.exponentialRampToValueAtTime(f * .8, t + dur);
  const sum = ac.createGain(), g = ac.createGain();
  for (const [a, b, q] of [[700, 1100, 6], [1700, 1300, 8], [3000, 2800, 10]]) {
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(a * .7, t); bp.frequency.linearRampToValueAtTime(a, t + .12); bp.frequency.linearRampToValueAtTime(b * .8, t + dur);
    src.connect(bp); bp.connect(sum);
  }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5 * v, t + .05); g.gain.setValueAtTime(.45 * v, t + dur * .6); g.gain.linearRampToValueAtTime(0, t + dur);
  sum.connect(g); out(g, .25, pan);
}
// 变身魔法：一串八音盒上行琶音
export function magic(t) {
  [0, 1, 2, 3, 4, 5, 6].forEach((k, i) => bell(t + i * .05, pentAt(.35 + k * .09, 60, 96), .55 - i * .03, (i - 3) * .15));
}
// 落地“咚”
export function thud(t, size = 1, pan = 0) {
  if (!ok()) return; tom(t, .5 + .3 * size, 180 - 60 * size, pan); hat(t, .25, false, pan);
}
// 画画时跟着笔尖的轻声拨弦
export function sketchNote(frac, pan) { if (ac) pluck(ac.currentTime + .01, pentAt(frac, 62, 86), .28, pan); }

// 喇叭：小车“嘀嘀”（高）、卡车/公交“嘟——”（低）
export function horn(t, low = false, pan = 0, twice = true) {
  if (!ok()) return;
  const f = low ? 196 : 440, n = twice ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const t0 = t + i * (low ? .32 : .16), dur = low ? .26 : .11, lp = ac.createBiquadFilter(), g = ac.createGain();
    lp.type = 'lowpass'; lp.frequency.value = low ? 900 : 2200;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.16, t0 + .01); g.gain.setValueAtTime(.16, t0 + dur); g.gain.linearRampToValueAtTime(0, t0 + dur + .04);
    for (const r of [1, 1.26]) { const o = osc('square', f * r, t0, t0 + dur + .06); o.connect(lp); }
    lp.connect(g); out(g, .12, pan);
  }
}
// 小猪“哼哼”：低沉锯齿 + 鼻音共振峰，两声
export function oink(t, v = .6, pan = 0) {
  if (!ok()) return;
  for (let i = 0; i < 2; i++) {
    const t0 = t + i * .17, dur = .13, src = osc('sawtooth', 210, t0, t0 + dur + .03);
    src.frequency.linearRampToValueAtTime(260, t0 + .04); src.frequency.exponentialRampToValueAtTime(150, t0 + dur);
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 3;
    const bp2 = ac.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 2200; bp2.Q.value = 6;
    const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.55 * v, t0 + .015); g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
    src.connect(bp); src.connect(bp2); bp.connect(g); bp2.connect(g); out(g, .15, pan);
  }
}
// 橡皮擦掉：“噗”一声，加一个小下滑音
export function poof(t, pan = 0) {
  if (!ok()) return;
  const n = noise(t, t + .3), bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.5;
  bp.frequency.setValueAtTime(2400, t); bp.frequency.exponentialRampToValueAtTime(400, t + .25);
  const g = env(t, .35, .005, .22); n.connect(bp); bp.connect(g); out(g, .3, pan);
  const o = osc('sine', 900, t, t + .25); o.frequency.exponentialRampToValueAtTime(300, t + .2);
  const g2 = env(t, .12, .005, .18); o.connect(g2); out(g2, .2, pan);
}
// 页面切到后台时暂停声音（也省电）
export function suspend() { if (ac && ac.state === 'running') ac.suspend(); }
export function resume() { if (ac && ac.state !== 'running') ac.resume(); }
// 水花：“扑通”——低沉的气泡音 + 一点水声
export function splash(t, size = 1, pan = 0) {
  if (!ok()) return;
  const n = noise(t, t + .45), bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .9;
  bp.frequency.setValueAtTime(1800, t); bp.frequency.exponentialRampToValueAtTime(500, t + .35);
  const g = env(t, .28 * size, .004, .35); n.connect(bp); bp.connect(g); out(g, .35, pan);
  const o = osc('sine', 260, t, t + .2); o.frequency.exponentialRampToValueAtTime(720, t + .12);
  const g2 = env(t, .22 * size, .003, .12); o.connect(g2); out(g2, .3, pan);
}
// 雪橇铃：几颗小铃铛错开一点一起响 + 一点金属沙沙声
export function jingle(t, v = .5, pan = 0) {
  if (!ok()) return;
  const sum = ac.createGain();
  for (let k = 0; k < 3; k++) {
    const t0 = t + k * .014 + Math.random() * .01, f = 2400 + Math.random() * 1300;
    for (const [r, a, d] of [[1, .05, .24], [1.51, .03, .15], [2.37, .018, .09]]) { const o = osc('sine', f * r, t0, t0 + d + .03), g = env(t0, a * v, .001, d); o.connect(g); g.connect(sum); }
  }
  const n = noise(t, t + .14), hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
  const gn = env(t, .1 * v, .002, .09); n.connect(hp); hp.connect(gn); gn.connect(sum);
  out(sum, .3, pan, master, .12);
}
// 圣诞老人“吼吼吼”：低沉锯齿波 + “哦”的共振峰，三声往下走
export function hoho(t, v = .6, pan = 0) {
  if (!ok()) return;
  for (let i = 0; i < 3; i++) {
    const t0 = t + i * .21, dur = .17, f = 150 - i * 12, src = osc('sawtooth', f, t0, t0 + dur + .03);
    src.frequency.linearRampToValueAtTime(f * 1.08, t0 + .03); src.frequency.exponentialRampToValueAtTime(f * .8, t0 + dur);
    const sum = ac.createGain(), g = ac.createGain();
    for (const [fr, q] of [[480, 5], [820, 7], [2600, 9]]) { const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = q; src.connect(bp); bp.connect(sum); }
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.9 * v, t0 + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
    sum.connect(g); out(g, .2, pan);
  }
}
