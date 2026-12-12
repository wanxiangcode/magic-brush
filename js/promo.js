// 宣传片导演：地址带 ?promo 时由 main.js 载入。
// 按 120 BPM 的节拍自动画简笔画 → 用真实模型识别 → 落地变身；叠加卡点大字幕、鼓点、变身闪光，
// 同时用 MediaRecorder 把 1920×1080 画面 + 合成器声音录下来，POST 给 tools/promo_server.py 存进 video/。
// ?promo&norec 只演不录（调试用）。
import * as AU from './audio.js';
import { SKETCHES } from '../tests/sketches.js';
import { EXTRA } from '../tools/promo-sketches.js';

const Q = new URLSearchParams(location.search), NOREC = Q.has('norec');
const BPM = 120, VW = 1920, VH = 1080, K = 1.5; // 游戏逻辑坐标 ×1.5 = 视频坐标
const ALL = { ...SKETCHES, ...EXTRA };
const CANDY = ['#ff4f8b', '#ffb21e', '#2fbf71', '#3d8bff', '#9b6bff', '#ff7a3d'];
const FONT = '"ZCOOL KuaiLe","Microsoft YaHei","PingFang SC",sans-serif';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const backOut = p => { const c = 2.2; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2; };
const easeInOut = p => p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;

/* ---------- 脚本（单位：16 分音符；16 = 一小节 = 2 秒） ---------- */
const DRAWS = [
  { key: 'car2', at: 4, pop: 32, x: 640, y: 380, s: 330 },
  { key: 'sun', at: 36, pop: 48, x: 1060, y: 150, s: 170 },
  { key: 'fish', at: 50, pop: 64, x: 330, y: 380, s: 180 },
  { key: 'flower', at: 66, pop: 80, x: 900, y: 380, s: 160 },
  { key: 'cat', at: 82, pop: 96, x: 560, y: 370, s: 180 },
  { key: 'cloud', at: 98, pop: 112, x: 430, y: 130, s: 200 },
  { key: 'banana', at: 114, pop: 128, x: 1090, y: 370, s: 190 },
  { key: 'house', at: 130, pop: 144, x: 210, y: 330, s: 230 },
  { key: 'bird', at: 146, pop: 160, x: 780, y: 230, s: 150 },
  { key: 'peppa', at: 168, pop: 192, x: 700, y: 330, s: 240 },
  { key: 'rainbow', at: 210, pop: 224, x: 640, y: 175, s: 320 },
  { key: 'icecream', at: 225, pop: 232, x: 300, y: 380, s: 150 },
  { key: 'snowman', at: 233, pop: 240, x: 990, y: 360, s: 180 },
  { key: 'apple', at: 241, pop: 248, x: 780, y: 390, s: 130 },
  { key: 'umbrella', at: 249, pop: 256, x: 470, y: 350, s: 160 },
];
const CAPS = [
  { at: 0, end: 8, text: '随手画一笔' },
  { at: 8, end: 31, text: '它就活了！' },
  { at: 34, end: 62, text: 'AI 一眼认出来' },
  { at: 64, end: 94, text: '小鱼跳进池塘' },
  { at: 96, end: 126, text: '每样东西都会动' },
  { at: 128, end: 158, text: '还会一起合奏' },
  { at: 160, end: 190, text: '点一下 就下雨' },
  { at: 192, end: 206, text: '连小猪佩奇都认识！' },
  { at: 206, end: 222, text: '拖起来 扔出去！' },
  { at: 224, end: 255, text: '345 种东西 随便画' },
  { at: 288, end: 320, text: '快来画一个试试！', y: 820 },
];
const TAP_CLOUD = 166, GRAB = 200, THROW = 204, OUTRO = 256, END = 320, STOP = 330;

/* ---------- 工具 ---------- */
function place(strokes, cx, cy, size, seed) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const st of strokes) for (const [x, y] of st) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const k = size / Math.max(x1 - x0, y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647 - .5) * 2.2;
  return strokes.map(st => st.map(([x, y]) => [cx + (x - mx) * k + r(), cy + (y - my) * k + r()]));
}

export async function run(mb) {
  AU.setBPM(BPM);
  const st = document.createElement('style');
  st.textContent = '.top,#hint,#bubble,#loader,#xmasBtn,#xmas{display:none!important} #promo{position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#000;z-index:9;pointer-events:none}';
  document.head.appendChild(st);
  mb.hideHint();
  const vc = document.createElement('canvas'); vc.id = 'promo'; vc.width = VW; vc.height = VH; document.body.appendChild(vc);
  const g = vc.getContext('2d');
  const status = t => { document.title = t; console.log('[promo]', t); };

  const save = async (blob, name) => (await fetch('/save?name=' + encodeURIComponent(name), { method: 'POST', body: blob })).text();
  status('等待模型…');
  for (let i = 0; i < 400 && !mb.ready(); i++) await new Promise(r => setTimeout(r, 100));
  await new Promise(r => setTimeout(r, 600)); // 原型（小猪佩奇）注册完
  try { await document.fonts.load(`100px ${FONT}`, '神笔马良画'); } catch (e) { }

  // 预先识别（用的就是游戏里同一个模型，只是提前算好，保证卡点）
  if (Q.has('calib')) { // 在真实浏览器里跑识别回归，结果存到 video/calib.txt
    const t = await import('../tests/sketches.js'), res = await t.runAll(mb), rows = [...res.rows];
    for (const [k, v] of Object.entries(EXTRA)) { const r = await mb.classify(v.s); rows.push(`${v.expect.includes(r[0].label) ? '✓' : '✗'} ${k}: ${r.slice(0, 3).map(x => x.label + ' ' + (x.p * 100).toFixed(0)).join(', ')}`); }
    await save(new Blob([res.score + '\n' + rows.join('\n')]), 'calib.txt'); status('CALIB DONE'); return;
  }
  // 手抖是随机的：同一幅画换几种抖法，取模型真正认对的那一版（结果都是模型自己算的）
  const log = [];
  for (const [i, d] of DRAWS.entries()) {
    const want = d.key.startsWith('peppa') ? ['piggy'] : (ALL[d.key].expect || []);
    for (let k = 0; k < 16; k++) {
      d.strokes = place(ALL[d.key].s, d.x, d.y, d.s, i * 97 + 13 + k * 7919);
      const r = await mb.classify(d.strokes);
      d.label = r[0].label;
      log.push(`${d.key} try${k}: ${r.slice(0, 3).map(x => x.label + ' ' + (x.p * 100).toFixed(0)).join(', ')}`);
      if (!want.length || want.includes(d.label)) break;
    }
    d.pts = d.strokes.reduce((a, s) => a + s.length, 0);
  }
  console.log('[promo] 识别结果', DRAWS.map(d => `${d.key}→${d.label}`).join(' '));
  if (!NOREC) fetch('/save?name=promo-log.txt', { method: 'POST', body: log.join('\n') });

  AU.ensureAudio();
  for (let i = 0; i < 50 && !(AU.A.ac && AU.A.ac.state === 'running'); i++) await new Promise(r => setTimeout(r, 100));

  /* ---------- 录制 ---------- */
  let rec = null, chunks = [], mime = '';
  if (!NOREC) {
    const stream = vc.captureStream(60);
    for (const tr of AU.tapStream().getAudioTracks()) stream.addTrack(tr);
    mime = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
    rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 14e6, audioBitsPerSecond: 256e3 });
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  }

  /* ---------- 状态 ---------- */
  let t0 = null, started = false, done = false;
  const q = []; // 按音频时间触发的画面事件
  const at = (t, f) => q.push({ t, f });
  let pulse = 0, punch = 0, flash = 0, focus = [VW / 2, VH / 2];
  const bubbles = [], fired = new Set();
  const cursor = { x: 640, y: 700, vis: 0, click: 0 };
  let activeDraw = null;

  /* ---------- 伴奏（和游戏里物体的合奏同一个时钟、同一套和弦） ---------- */
  AU.onStep((s, t, abs) => {
    if (t0 === null) {
      if (abs % 16 !== 0 || abs < 8) return;
      t0 = t; at(t, () => { started = true; if (rec) rec.start(500); status('录制中…'); });
    }
    const r = Math.round((t - t0) / AU.S16); if (r < 0 || r > END + 2) return;
    const b = r % 16, root = AU.root(s);
    const kickAt = () => { AU.kick(t, .95); at(t, () => { pulse = 1; }); };
    // 画画时笔尖“弹琴”
    const d = DRAWS.find(d => r >= d.at && r < d.pop - 1);
    if (d && r % 2 === 0) AU.pluck(t, AU.pentAt(clamp(.25 + .6 * ((r - d.at) / (d.pop - d.at)) + .1 * Math.sin(r)), 64, 88), .32, (d.x / 1280 - .5));
    if (r < 32) { // 前奏：轻拍 + 军鼓渐强
      if (r % 2 === 0) AU.hat(t, .25);
      if (r % 4 === 0) AU.pluck(t, AU.chordToneAt(s, (r / 4) % 4 / 3, 60, 79), .35);
      if (r >= 16 && r % 4 === 0) AU.kick(t, .5);
      if (r >= 24) AU.snare(t, .15 + (r - 24) * .06);
      return;
    }
    if (r === OUTRO || r === 32) { AU.clap(t, .9); AU.tom(t, .8, 90); AU.magic(t); }
    if (r < OUTRO) {
      const drop = r >= 208 && r < 224; // 快速连画前的停顿 + 军鼓推进
      if (!drop && r % 4 === 0) kickAt();
      if (!drop && (b === 4 || b === 12)) AU.clap(t, .6);
      if (r % 4 === 2) AU.hat(t, .45, b === 14);
      else if (r % 2 === 1 && r > 64) AU.hat(t, .16);
      if (!drop && [0, 3, 6, 10, 12, 14].includes(b)) AU.bass(t, root + (b === 6 || b === 14 ? 12 : 0), .55, AU.S16 * 1.5);
      if (drop) { if (r >= 216 || r % 2 === 0) AU.snare(t, .2 + (r - 208) * .04); if (b === 0) AU.pad(t, s, 16 * AU.S16); }
      if (r % 64 >= 60 && !drop) AU.snare(t, .35);
      if (b === 0 && r % 32 === 0) AU.hat(t, .5, true);
    } else if (r <= END) { // 片尾：半拍律动 + 铃声琶音
      if (b === 0) { kickAt(); AU.pad(t, s, 16 * AU.S16); }
      if (b === 8) AU.clap(t, .5);
      if (r % 2 === 0) AU.bell(t, AU.chordToneAt(s, ((r / 2) % 6) / 5, 72, 91), .28, ((r / 2) % 6) / 5 - .5);
      if (b === 0 || b === 10) AU.bass(t, root, .5, AU.S16 * 3);
      if (r === END) { AU.kick(t, 1); AU.clap(t, .8); AU.magic(t); AU.bass(t, root - 12, .7, 1.2); }
    }
  });

  /* ---------- 画面 ---------- */
  const once = (k, f) => { if (!fired.has(k)) { fired.add(k); f(); } };
  function act(r) {
    for (const d of DRAWS) {
      if (r >= d.at && !d.inks) { d.inks = d.strokes.map(() => []); mb.ink.push(...d.inks); activeDraw = d; }
      if (d.inks && !d.o) {
        const p = clamp((r - d.at) / (d.pop - 1.5 - d.at)), n = Math.floor(easeInOut(p) * d.pts);
        let left = n, tip = null;
        d.strokes.forEach((s, i) => { const m = clamp(left, 0, s.length); d.inks[i].length = 0; for (let j = 0; j < m; j++) d.inks[i].push(s[j]); if (m) tip = s[m - 1]; left -= s.length; });
        if (tip) { cursor.x = tip[0]; cursor.y = tip[1]; }
      }
      if (r >= d.pop && !d.o) {
        for (const ink of d.inks) { const i = mb.ink.indexOf(ink); if (i >= 0) mb.ink.splice(i, 1); }
        d.o = mb.spawn(d.label, d.strokes);
        punch = 1; flash = .55; focus = [d.x * K, d.y * K];
        bubbles.push({ text: d.o.zh, x: d.x * K, y: (d.y - d.s * .55) * K, t: performance.now() });
        if (activeDraw === d) activeDraw = null;
      }
    }
    const sun = DRAWS.find(d => d.key === 'sun').o; if (sun && sun.p > .62) sun.p = .62; // 片子里一直是白天
    const cloud = DRAWS.find(d => d.key === 'cloud').o;
    if (cloud && r >= TAP_CLOUD) once('tap', () => { mb.tapObj(cloud); cursor.click = 1; });
    const car = DRAWS.find(d => d.key === 'car2').o;
    if (car && mb.objs.includes(car)) {
      if (r >= GRAB && r < THROW) {
        once('grab', () => { Object.assign(car, { state: 'held', jy: 0, jv: 0, rot: 0 }); cursor.click = 1; car._gx = car.x; car._gy = car.y; });
        const p = easeInOut(clamp((r - GRAB) / (THROW - GRAB)));
        car.x = car._gx + (640 - car._gx) * p * .3; car.y = car._gy - 230 * Math.sin(p * Math.PI * .5); car.rot = -.25 * p;
        cursor.x = car.x; cursor.y = car.y - car.hgt * .5;
      }
      if (r >= THROW) once('throw', () => { Object.assign(car, { state: 'fall', vx: car.x < 640 ? 900 : -900, vy: -1250, bounces: 0, spin: car.x < 640 ? 4 : -4 }); });
    }
  }
  function cursorTarget(r) {
    if (activeDraw) return null;
    if (r >= TAP_CLOUD - 4 && r < TAP_CLOUD + 2) { const c = DRAWS.find(d => d.key === 'cloud').o; if (c) return [c.x, c.y - c.hgt * .4]; }
    if (r >= GRAB - 4 && r < THROW + 2) { const c = DRAWS.find(d => d.key === 'car2').o; if (c) return [c.x, c.y - c.hgt * .5]; }
    const nx = DRAWS.find(d => d.at > r); if (nx && nx.at - r < 10) return nx.strokes[0][0];
    return null;
  }

  function drawText(text, x, y, size, age, opt = {}) {
    g.font = `${size}px ${FONT}`; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const chars = [...text], ws = chars.map(c => g.measureText(c).width), total = ws.reduce((a, b) => a + b, 0);
    let cx0 = x - total / 2;
    chars.forEach((ch, i) => {
      const a = age - i * .045, p = clamp(a / .32);
      if (p <= 0) { cx0 += ws[i]; return; }
      const sc = backOut(p) * (1 + pulse * .05), cxm = cx0 + ws[i] / 2, wob = Math.sin(performance.now() / 260 + i) * .04;
      g.save(); g.translate(cxm, y - (1 - p) * 40); g.rotate(wob + (opt.rot || 0)); g.scale(sc, sc);
      const fill = opt.fill || CANDY[(i + (opt.ci || 0)) % CANDY.length];
      g.lineWidth = size * .26; g.strokeStyle = '#2a2531'; g.fillStyle = '#2a2531';
      g.strokeText(ch, -ws[i] / 2 + 4, 7); g.fillText(ch, -ws[i] / 2 + 4, 7);
      g.strokeText(ch, -ws[i] / 2, 0);
      g.lineWidth = size * .13; g.strokeStyle = '#ffffff'; g.strokeText(ch, -ws[i] / 2, 0);
      g.fillStyle = fill; g.fillText(ch, -ws[i] / 2, 0);
      g.restore(); cx0 += ws[i];
    });
  }
  function drawPen(x, y, vis, click) {
    if (vis < .02) return;
    g.save(); g.globalAlpha = vis; g.translate(x, y);
    if (click > 0) { g.strokeStyle = `rgba(255,79,139,${click})`; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 30 + (1 - click) * 70, 0, Math.PI * 2); g.stroke(); }
    g.rotate(.62); g.shadowColor = 'rgba(42,37,49,.28)'; g.shadowBlur = 18; g.shadowOffsetY = 8;
    g.fillStyle = '#2a2531'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-13, -34); g.lineTo(13, -34); g.closePath(); g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#ffe1b8'; g.beginPath(); g.moveTo(-6, -17); g.lineTo(-15, -36); g.lineTo(15, -36); g.lineTo(6, -17); g.closePath(); g.fill();
    g.fillStyle = '#2a2531'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-6, -14); g.lineTo(6, -14); g.closePath(); g.fill();
    g.fillStyle = '#ff4f8b'; g.strokeStyle = '#2a2531'; g.lineWidth = 5;
    g.beginPath(); g.roundRect(-17, -150, 34, 116, 10); g.fill(); g.stroke();
    g.fillStyle = '#ffc93a'; g.beginPath(); g.roundRect(-17, -168, 34, 24, 8); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-9, -140, 6, 90);
    const tw = performance.now() / 120;
    for (let i = 0; i < 3; i++) { const a = tw + i * 2.1; g.fillStyle = CANDY[i]; g.beginPath(); g.arc(Math.cos(a) * 26, -20 + Math.sin(a) * 26, 5, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  function drawBubble(b, now) {
    const age = (now - b.t) / 1000; if (age > 1.7) return false;
    const p = backOut(clamp(age / .3)), out = clamp((1.7 - age) / .25);
    g.save(); g.translate(clamp(b.x, 260, VW - 260), clamp(b.y - age * 30, 300, VH)); g.scale(p, p); g.globalAlpha = out;
    g.font = `40px ${FONT}`; const a = g.measureText('变成了 ').width; g.font = `64px ${FONT}`; const w2 = g.measureText(b.text + '！').width, W = a + w2 + 60;
    g.fillStyle = '#ebe3d6'; g.beginPath(); g.roundRect(-W / 2, -46 + 8, W, 92, 46); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = '#ebe3d6'; g.lineWidth = 3; g.beginPath(); g.roundRect(-W / 2, -46, W, 92, 46); g.fill(); g.stroke();
    g.textBaseline = 'middle'; g.fillStyle = '#2a2531'; g.font = `40px ${FONT}`; g.fillText('变成了 ', -W / 2 + 30, 4);
    g.fillStyle = '#ff4f8b'; g.font = `64px ${FONT}`; g.fillText(b.text + '！', -W / 2 + 30 + a, 0);
    g.restore(); return true;
  }
  function drawBadge() {
    g.save(); g.globalAlpha = .9; g.translate(VW - 36, 44);
    g.font = `34px ${FONT}`; g.textBaseline = 'middle'; const w = g.measureText('神笔马良').width;
    g.fillStyle = '#fff'; g.strokeStyle = '#ebe3d6'; g.lineWidth = 3; g.beginPath(); g.roundRect(-w - 86, -30, w + 86, 60, 30); g.fill(); g.stroke();
    g.fillStyle = '#ff4f8b'; g.beginPath(); g.arc(-w - 52, 0, 22, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-w - 62, 10); g.lineTo(-w - 42, -10); g.stroke();
    g.fillStyle = '#2a2531'; g.fillText('神笔马良', -w - 22, 2); g.restore();
  }
  function drawOutro(age) {
    const p = clamp(age / .5);
    g.save(); g.fillStyle = `rgba(255,252,246,${.62 * p})`; g.fillRect(0, 0, VW, VH); g.restore();
    drawText('神笔马良', VW / 2, 400, 230, age, { ci: 0 });
    if (age > .7) {
      const a2 = age - .7, s = backOut(clamp(a2 / .35));
      g.save(); g.translate(VW / 2, 600); g.scale(s, s);
      g.font = `58px ${FONT}`; g.textBaseline = 'middle'; const txt = '画什么 · 变什么 · 动起来', w = g.measureText(txt).width + 90;
      g.fillStyle = '#ebe3d6'; g.beginPath(); g.roundRect(-w / 2, -50 + 8, w, 100, 50); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-w / 2, -50, w, 100, 50); g.fill();
      g.fillStyle = '#2a2531'; g.textAlign = 'center'; g.fillText(txt, 0, 3); g.restore();
    }
    if (age > 1.4) {
      const a3 = clamp((age - 1.4) / .4);
      g.save(); g.globalAlpha = a3; g.font = `44px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const t3 = '浏览器打开就能玩 · 免费 · 小朋友也会画', w3 = g.measureText(t3).width + 70;
      g.fillStyle = 'rgba(42,37,49,.78)'; g.beginPath(); g.roundRect(VW / 2 - w3 / 2, 712 - 38, w3, 76, 38); g.fill();
      g.fillStyle = '#fff'; g.fillText(t3, VW / 2, 714); g.restore();
    }
  }

  let last = performance.now(), coverSaved = false, sheetN = 0;
  const sheet = document.createElement('canvas'); sheet.width = 1920; sheet.height = 1080; const sg = sheet.getContext('2d'); // 每 3 秒一张缩略图，检查用
  mb.afterFrame.push(() => {
    const nowMs = performance.now(), dt = Math.min(.05, (nowMs - last) / 1000); last = nowMs;
    const an = AU.now(); q.sort((a, b) => a.t - b.t); while (q.length && q[0].t <= an) q.shift().f();
    const r = t0 === null ? -1 : (an - t0) / AU.S16;
    if (started && !done) act(r);
    // 光标
    const tgt = cursorTarget(r), drawing = !!activeDraw && r >= activeDraw.at;
    if (tgt && !drawing) { cursor.x += (tgt[0] - cursor.x) * Math.min(1, dt * 9); cursor.y += (tgt[1] - cursor.y) * Math.min(1, dt * 9); }
    const wantVis = started && r < OUTRO && (drawing || !!tgt || (r >= GRAB && r < THROW + 1));
    cursor.vis += ((wantVis ? 1 : 0) - cursor.vis) * Math.min(1, dt * 10);
    cursor.click = Math.max(0, cursor.click - dt * 2.2);

    // 合成：游戏画面（带变身冲击缩放 + 鼓点脉冲）
    const z = 1 + punch * .055 + pulse * .012;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fffcf6'; g.fillRect(0, 0, VW, VH);
    const fx = focus[0], fy = focus[1];
    g.setTransform(z, 0, 0, z, fx * (1 - z), fy * (1 - z));
    g.drawImage(mb.cv, 0, 0, VW, VH);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (flash > .01) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, VW, VH); }
    punch *= Math.exp(-dt * 7); pulse *= Math.exp(-dt * 9); flash *= Math.exp(-dt * 9);

    drawPen(cursor.x * K, cursor.y * K, cursor.vis, cursor.click);
    for (let i = bubbles.length - 1; i >= 0; i--) if (!drawBubble(bubbles[i], nowMs)) bubbles.splice(i, 1);
    // 字幕
    const sec = x => x * AU.S16;
    if (t0 === null || r < 0) drawText('随手画一笔', VW / 2, 170, 120, 10);
    for (const c of CAPS) {
      if (r < c.at || r > c.end) continue;
      const age = sec(r - c.at), out = clamp(sec(c.end - r) / .15);
      g.save(); g.globalAlpha = out; drawText(c.text, VW / 2, c.y || 170, c.text.length > 7 ? 104 : 120, age, { ci: c.at / 2 | 0, rot: -.02 }); g.restore();
    }
    if (r >= OUTRO) drawOutro(sec(r - OUTRO));
    if (r < OUTRO) drawBadge();
    if (r >= END) { const p = clamp(sec(r - END) / 1.2); g.fillStyle = `rgba(255,252,246,${p * .5})`; g.fillRect(0, 0, VW, VH); }

    if (!NOREC && r >= sheetN * 24 && sheetN < 16) { sg.drawImage(vc, (sheetN % 4) * 480, (sheetN >> 2) * 270, 480, 270); sheetN++; }
    if (!coverSaved && r >= OUTRO + 24 && !NOREC) { coverSaved = true; vc.toBlob(b => save(b, 'magic-brush-cover.png').then(p => console.log('[promo] 封面', p)), 'image/png'); }
    if (r >= STOP && !done) {
      done = true;
      if (!rec) { status('演示结束'); return; }
      rec.onstop = async () => {
        status('保存中…');
        const ext = mime.includes('mp4') ? 'mp4' : 'webm';
        const path = await save(new Blob(chunks, { type: mime.split(';')[0] }), `magic-brush-promo.${ext}`);
        sheet.toBlob(b => save(b, 'contact-sheet.png'), 'image/png');
        status('DONE ' + path);
      };
      rec.stop();
    }
  });
  status('就绪，等下一个小节开始');
}
