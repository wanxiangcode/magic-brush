// 宣传片导演（61 秒版）：地址带 ?promo 时由 main.js 载入。
// 按 120 BPM 的节拍自动画简笔画 → 用真实模型识别 → 落地变身；叠加卡点大字幕、鼓点、变身闪光，
// 同时用 MediaRecorder 把 1920×1080 画面 + 合成器声音录下来，POST 给 tools/promo_server.py 存进 video/。
// ?promo&norec 只演不录（调试用）。
import * as AU from './audio.js';
import { SKETCHES } from '../tests/sketches.js';
import { EXTRA } from '../tools/promo-sketches.js';
import { DIGITS } from '../tests/digits.js';

const Q = new URLSearchParams(location.search), NOREC = Q.has('norec');
const BPM = 120, VW = 1920, VH = 1080, K = 1.5; // 游戏逻辑坐标 ×1.5 = 视频坐标
const ALL = { ...SKETCHES, ...EXTRA };
const CANDY = ['#ff4f8b', '#ffb21e', '#2fbf71', '#3d8bff', '#9b6bff', '#ff7a3d'];
const FONT = '"ZCOOL KuaiLe","Microsoft YaHei","PingFang SC",sans-serif';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const backOut = p => { const c = 2.2; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2; };
const easeInOut = p => p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;

/* ---------- 脚本（单位：16 分音符；8 个 = 1 秒，16 = 一小节 = 2 秒；488 = 61 秒） ---------- */
// key：简笔画；digit：手写数字（MNIST 认）；xmas：圣诞礼物包（点一下就画）
const DRAWS = [
  // 钩子：前 4 秒连着 4 样东西活过来
  { key: 'peppa', at: 0, pop: 13, x: 640, y: 330, s: 260 },
  { key: 'sun', at: 10, pop: 18, x: 1080, y: 140, s: 150 },
  { key: 'fish', at: 16, pop: 24, x: 290, y: 400, s: 170 },
  { key: 'car2', at: 22, pop: 31, x: 960, y: 390, s: 260 },
  // 基础
  { key: 'car', at: 54, pop: 70, x: 380, y: 390, s: 280 },
  { key: 'cloud', at: 72, pop: 86, x: 470, y: 130, s: 200 },
  { key: 'flower', at: 88, pop: 100, x: 900, y: 390, s: 150 },
  { key: 'cat', at: 104, pop: 118, x: 620, y: 380, s: 170 },
  { key: 'bird', at: 120, pop: 132, x: 820, y: 210, s: 140 },
  { key: 'house', at: 134, pop: 148, x: 1100, y: 340, s: 200 },
  // 数字
  { digit: 3, at: 156, pop: 166, x: 300, y: 330, s: 190 },
  { digit: 5, at: 168, pop: 178, x: 560, y: 330, s: 190 },
  { digit: 7, at: 180, pop: 190, x: 820, y: 330, s: 190 },
  { digit: 2, at: 192, pop: 202, x: 1060, y: 330, s: 190 },
  // 圣诞礼物包
  { xmas: 'xmas tree', at: 218, x: 190, gy: .55 },
  { xmas: 'santa', at: 230, x: 470, gy: .6 },
  { xmas: 'reindeer', at: 242, x: 850, gy: .6 },
  { xmas: 'snowman', at: 252, x: 1110, gy: .58 },
  { xmas: 'sleigh', at: 262, x: 640, gy: .24 },
  { xmas: 'snowflake', at: 272, x: 1040, gy: .17 },
  // 快速连画
  { key: 'rainbow', at: 352, pop: 364, x: 640, y: 170, s: 320 },
  { key: 'icecream', at: 364, pop: 372, x: 300, y: 390, s: 140 },
  { key: 'apple', at: 372, pop: 380, x: 780, y: 400, s: 120 },
  { key: 'umbrella', at: 380, pop: 388, x: 470, y: 360, s: 150 },
  { key: 'banana', at: 388, pop: 396, x: 1000, y: 380, s: 170 },
  { key: 'donut', at: 396, pop: 404, x: 600, y: 400, s: 120 },
];
const CAPS = [
  { at: 0, end: 13, text: '你随手画的…' },
  { at: 13, end: 30, text: '全都活了！！' },
  { at: 30, end: 40, text: '画什么 变什么' },
  { at: 54, end: 84, text: '画辆小车 自己开走' },
  { at: 88, end: 118, text: '点一下云 就下雨' },
  { at: 122, end: 152, text: '每样东西都会动' },
  { at: 156, end: 186, text: '写个数字 它会数数！' },
  { at: 188, end: 212, text: '1 到 9 全认识' },
  { at: 218, end: 246, text: '圣诞礼物包 来啦！' },
  { at: 248, end: 278, text: '点一下 神笔帮你画' },
  { at: 280, end: 310, text: '圣诞老人 来送礼物' },
  { at: 314, end: 344, text: '拖起来 扔出去！' },
  { at: 352, end: 410, text: '345 种东西 随便画' },
  { at: 456, end: 488, text: '快来画一个试试！', y: 820 },
];
const CLEAR = [40, 216], LOGO = 40, LOGO_END = 54;
const TAP_CLOUD = 104, TAP_SLEIGH = 284, TAP_GIFT = 302, GRAB = 316, THROW = 326, OUTRO = 416, END = 480, STOP = 496;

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
  const clearAll = () => document.getElementById('clear').click();
  const G = () => mb.GROUND;
  try { window.speechSynthesis && (speechSynthesis.speak = () => { }); } catch (e) { } // 录不进视频，干脆不念

  status('等待模型…');
  for (let i = 0; i < 400 && !mb.ready(); i++) await new Promise(r => setTimeout(r, 100));
  await new Promise(r => setTimeout(r, 600));
  try { await document.fonts.load(`100px ${FONT}`, '神笔马良画你随手的全都活了'); } catch (e) { }

  // 预先识别（游戏里同一个模型，提前算好保证卡点）。手抖是随机的：换几种抖法，取模型真正认对的那一版
  const log = [];
  for (const [i, d] of DRAWS.entries()) {
    if (d.xmas) continue;
    if (d.digit) {
      d.strokes = place(DIGITS[d.digit][0], d.x, d.y, d.s, 11 + i);
      const r = await mb.digitProbs(d.strokes); d.label = 'number ' + r[0].digit;
      log.push(`digit ${d.digit}: ${r[0].digit} ${(r[0].p * 100).toFixed(1)}`);
    } else {
      const want = d.key.startsWith('peppa') ? ['piggy'] : (ALL[d.key].expect || []);
      for (let k = 0; k < 16; k++) {
        d.strokes = place(ALL[d.key].s, d.x, d.y, d.s, i * 97 + 13 + k * 7919);
        const r = await mb.classify(d.strokes); d.label = r[0].label;
        log.push(`${d.key} try${k}: ${r.slice(0, 3).map(x => x.label + ' ' + (x.p * 100).toFixed(0)).join(', ')}`);
        if (!want.length || want.includes(d.label)) break;
      }
    }
    d.pts = d.strokes.reduce((a, s) => a + s.length, 0);
  }
  console.log('[promo] 识别结果', DRAWS.filter(d => !d.xmas).map(d => `${d.key || d.digit}→${d.label}`).join(' '));
  if (!NOREC) fetch('/save?name=promo61-log.txt', { method: 'POST', body: log.join('\n') });

  AU.ensureAudio();
  for (let i = 0; i < 50 && !(AU.A.ac && AU.A.ac.state === 'running'); i++) await new Promise(r => setTimeout(r, 100));

  /* ---------- 录制 ---------- */
  let rec = null, chunks = [], mime = '';
  if (!NOREC) {
    const stream = vc.captureStream(60);
    for (const tr of AU.tapStream().getAudioTracks()) stream.addTrack(tr);
    mime = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
    rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16e6, audioBitsPerSecond: 256e3 });
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  }

  /* ---------- 状态 ---------- */
  let t0 = null, recT = null, started = false, done = false;
  const q = [], at = (t, f) => q.push({ t, f });
  let pulse = 0, punch = 0, flash = 0, shake = 0, focus = [VW / 2, VH / 2];
  const bubbles = [], fired = new Set();
  const cursor = { x: 640, y: 330, vis: 0, click: 0 };
  let activeDraw = null, gift = null, sleigh = null, santa = null, cloud = null;

  /* ---------- 伴奏：开头就是满拍（钩子要“炸”），段落之间有停顿和军鼓推进 ---------- */
  const drops = [[208, 216], [344, 352]];
  AU.onStep((s, t, abs) => {
    if (t0 === null) {
      // 先空录 3 秒“热身”（无头浏览器刚开始录时会卡顿），正片从之后的整小节开始；剪辑时按 offset 切掉
      if (rec && recT === null) { recT = AU.now(); rec.start(500); status('热身录制…'); }
      if (abs % 16 !== 0 || abs < 8 || (recT !== null && t - recT < 3)) return;
      t0 = t; if (recT !== null) save(new Blob([String(t0 - recT)]), 'promo61-offset.txt');
      at(t, () => { started = true; cursor.vis = 1; cursor.x = DRAWS[0].strokes[0][0][0]; cursor.y = DRAWS[0].strokes[0][0][1]; status('录制中…'); });
    }
    const r = Math.round((t - t0) / AU.S16); if (r < 0 || r > END + 2) return;
    const b = r % 16, root = AU.root(s);
    const kickAt = (v = .95) => { AU.kick(t, v); at(t, () => { pulse = 1; }); };
    const d = DRAWS.find(d => !d.xmas && r >= d.at && r < d.pop - 1);
    if (d && r % 2 === 0) AU.pluck(t, AU.pentAt(clamp(.25 + .6 * ((r - d.at) / (d.pop - d.at)) + .1 * Math.sin(r)), 64, 88), .32, (d.x / 1280 - .5));
    if (r === 0) { AU.kick(t, 1); AU.clap(t, .9); AU.hat(t, .6, true); AU.bass(t, root - 12, .6, .8); }
    if (r === LOGO) { AU.kick(t, 1); AU.tom(t, 1, 80); AU.clap(t, 1); AU.magic(t); AU.bass(t, root - 12, .8, 1.4); }
    if (r > LOGO && r < LOGO_END) { if (r % 4 === 0) AU.bell(t, AU.chordToneAt(s, (r % 16) / 15, 72, 91), .35); return; }
    if (r < OUTRO) {
      const drop = drops.some(([a, z]) => r >= a && r < z);
      if (!drop && r % 4 === 0) kickAt();
      if (!drop && (b === 4 || b === 12)) AU.clap(t, .6);
      if (r % 4 === 2) AU.hat(t, .45, b === 14);
      else if (r % 2 === 1) AU.hat(t, .16);
      if (!drop && [0, 3, 6, 10, 12, 14].includes(b)) AU.bass(t, root + (b === 6 || b === 14 ? 12 : 0), .55, AU.S16 * 1.5);
      if (drop) { AU.snare(t, .2 + (r % 8) * .08); if (r % 8 === 0) AU.pad(t, s, 8 * AU.S16); }
      if (r >= 216 && r < 312 && r % 4 === 2) AU.jingle(t, .35, Math.sin(r) * .5); // 圣诞段：雪橇铃
      if (r === 216 || r === 352) { AU.clap(t, .9); AU.tom(t, .8, 90); AU.magic(t); }
    } else if (r <= END) { // 片尾
      if (b === 0) { kickAt(); AU.pad(t, s, 16 * AU.S16); }
      if (b === 8) AU.clap(t, .5);
      if (r % 2 === 0) AU.bell(t, AU.chordToneAt(s, ((r / 2) % 6) / 5, 72, 91), .28, ((r / 2) % 6) / 5 - .5);
      if (b === 0 || b === 10) AU.bass(t, root, .5, AU.S16 * 3);
      if (r === OUTRO) { AU.clap(t, .9); AU.tom(t, .8, 90); AU.magic(t); }
      if (r === END) { AU.kick(t, 1); AU.clap(t, .8); AU.magic(t); AU.bass(t, root - 12, .7, 1.2); }
    }
  });

  /* ---------- 画面 ---------- */
  const once = (k, f) => { if (!fired.has(k)) { fired.add(k); f(); } };
  const lx = x => x, gy = k => G() * k;
  function act(r) {
    for (const c of CLEAR) if (r >= c) once('clear' + c, () => { clearAll(); flash = 1; activeDraw = null; });
    if (r >= LOGO) once('logo', () => { shake = 1; });
    for (const d of DRAWS) {
      if (d.xmas) {
        if (r >= d.at && !d.o) {
          d.o = mb.spawnXmas(d.xmas, lx(d.x), gy(d.gy)); punch = .7; focus = [d.x * K, gy(d.gy) * K];
          if (d.xmas === 'sleigh') sleigh = d.o; if (d.xmas === 'santa') santa = d.o;
          cursor.x = d.x; cursor.y = gy(d.gy); cursor.click = 1;
        }
        continue;
      }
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
        punch = 1; flash = .55; focus = [d.x * K, d.y * K]; if (d.at < 40) shake = .6;
        bubbles.push({ text: d.o.zh, x: d.x * K, y: (d.y - d.s * .55) * K, t: performance.now() });
        if (d.key === 'cloud') cloud = d.o;
        if (activeDraw === d) activeDraw = null;
      }
    }
    for (const o of mb.objs) if (o.label === 'sun' && o.p > .62) o.p = .62; // 一直是白天
    if (cloud && r >= TAP_CLOUD) once('tapc', () => { if (mb.objs.includes(cloud)) { mb.tapObj(cloud); cursor.click = 1; } });
    if (sleigh && r >= TAP_SLEIGH) once('taps', () => { if (mb.objs.includes(sleigh)) { mb.tapObj(sleigh); cursor.click = 1; } });
    if (r >= TAP_SLEIGH + 2 && !gift) gift = mb.objs.filter(o => o.label === 'gift').at(-1) || null;
    if (gift && r >= TAP_GIFT) once('tapg', () => { if (mb.objs.includes(gift)) { mb.tapObj(gift); cursor.click = 1; punch = .8; flash = .4; } });
    if (santa && mb.objs.includes(santa)) {
      if (r >= GRAB && r < THROW) {
        once('grab', () => { Object.assign(santa, { state: 'held', jy: 0, jv: 0, rot: 0 }); cursor.click = 1; santa._gx = santa.x; santa._gy = santa.y; });
        const p = easeInOut(clamp((r - GRAB) / (THROW - GRAB)));
        santa.x = santa._gx + (640 - santa._gx) * p * .3; santa.y = santa._gy - 240 * Math.sin(p * Math.PI * .5); santa.rot = -.25 * p;
        cursor.x = santa.x; cursor.y = santa.y - santa.hgt * .5;
      }
      if (r >= THROW) once('throw', () => { Object.assign(santa, { state: 'fall', vx: santa.x < 640 ? 950 : -950, vy: -1300, bounces: 0, spin: santa.x < 640 ? 4 : -4 }); });
    }
  }
  function cursorTarget(r) {
    if (activeDraw) return null;
    const near = (a, o, k = .4) => r >= a - 5 && r < a + 2 && o && mb.objs.includes(o) ? [o.x, o.y - o.jy - o.hgt * k] : null;
    const t = near(TAP_CLOUD, cloud) || near(TAP_SLEIGH, sleigh) || near(TAP_GIFT, gift) || (r >= GRAB - 5 && r < THROW + 2 ? near(GRAB, santa, .5) || (santa ? [santa.x, santa.y - santa.hgt * .5] : null) : null);
    if (t) return t;
    const nx = DRAWS.find(d => d.at > r); if (nx && nx.at - r < 8) return nx.xmas ? [nx.x, gy(nx.gy)] : nx.strokes[0][0];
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
  function drawLogo(age) {
    const p = clamp(age / .12), out = clamp((LOGO_END - 40 - age / AU.S16) / 3);
    g.save(); g.globalAlpha = out;
    g.fillStyle = `rgba(255,252,246,${.75 * p})`; g.fillRect(0, 0, VW, VH);
    drawText('神笔马良', VW / 2, 470, 280, age * 1.6, { ci: 1 });
    if (age > .35) {
      const s = backOut(clamp((age - .35) / .3));
      g.translate(VW / 2, 700); g.scale(s, s); g.font = `62px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const txt = 'AI 涂鸦 · 画什么 活什么', w = g.measureText(txt).width + 100;
      g.fillStyle = '#2a2531'; g.beginPath(); g.roundRect(-w / 2, -52, w, 104, 52); g.fill();
      g.fillStyle = '#fff'; g.fillText(txt, 0, 3);
    }
    g.restore();
  }
  function drawOutro(age) {
    const p = clamp(age / .5);
    g.save(); g.fillStyle = `rgba(255,252,246,${.62 * p})`; g.fillRect(0, 0, VW, VH); g.restore();
    drawText('神笔马良', VW / 2, 380, 230, age, { ci: 0 });
    if (age > .7) {
      const s = backOut(clamp((age - .7) / .35));
      g.save(); g.translate(VW / 2, 580); g.scale(s, s);
      g.font = `58px ${FONT}`; g.textBaseline = 'middle'; const txt = '画什么 · 变什么 · 动起来', w = g.measureText(txt).width + 90;
      g.fillStyle = '#ebe3d6'; g.beginPath(); g.roundRect(-w / 2, -50 + 8, w, 100, 50); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-w / 2, -50, w, 100, 50); g.fill();
      g.fillStyle = '#2a2531'; g.textAlign = 'center'; g.fillText(txt, 0, 3); g.restore();
    }
    if (age > 1.4) {
      const a3 = clamp((age - 1.4) / .4);
      g.save(); g.globalAlpha = a3; g.font = `44px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const t3 = '浏览器打开就能玩 · 免费 · 圣诞礼物包 · 认数字', w3 = g.measureText(t3).width + 70;
      g.fillStyle = 'rgba(42,37,49,.78)'; g.beginPath(); g.roundRect(VW / 2 - w3 / 2, 692 - 38, w3, 76, 38); g.fill();
      g.fillStyle = '#fff'; g.fillText(t3, VW / 2, 694); g.restore();
    }
  }

  /* ---------- 封面：真实游戏画面 + 大字 + “我画的 → AI 变的”对比卡 ---------- */
  async function makeCover() {
    clearAll(); await new Promise(r => setTimeout(r, 300));
    const pig = mb.spawn('piggy', place(ALL.peppa.s, 640, G() - 150, 270, 5));
    const sa = mb.spawnXmas('santa', 905, G() * .8, false);
    mb.spawnXmas('xmas tree', 1160, G() * .75, false, 1.05);
    mb.spawnXmas('sleigh', 980, G() * .2, false, .9);
    mb.spawnXmas('snowflake', 1190, G() * .12, false, .8);
    const hold = [pig, sa].map(o => [o, o.x]);
    for (let i = 0; i < 26; i++) { await new Promise(r => setTimeout(r, 100)); for (const [o, x0] of hold) o.x = x0; }
    const c = document.createElement('canvas'); c.width = VW; c.height = VH; const x = c.getContext('2d');
    x.drawImage(mb.cv, 0, 0, VW, VH);
    // 顶部压一点暖色渐变，让大字更跳
    const gr = x.createLinearGradient(0, 0, 0, 520); gr.addColorStop(0, 'rgba(255,240,220,.55)'); gr.addColorStop(1, 'rgba(255,240,220,0)'); x.fillStyle = gr; x.fillRect(0, 0, VW, 520);
    const gsave = g; // 借用 drawText（画在 g 上），画完再拷到封面
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, VW, VH);
    drawText('随手画一笔', 600, 150, 150, 9, { ci: 3, rot: -.03 });
    drawText('它就活了！', 640, 330, 210, 9, { ci: 0, rot: -.03 });
    x.drawImage(vc, 0, 0);
    // 对比卡：左下角“我画的”简笔画
    const cx0 = 250, cy0 = 760, cw = 360, ch = 330;
    x.save(); x.translate(cx0, cy0); x.rotate(-.07);
    x.fillStyle = 'rgba(42,37,49,.25)'; x.beginPath(); x.roundRect(-cw / 2 + 10, -ch / 2 + 14, cw, ch, 28); x.fill();
    x.fillStyle = '#fff'; x.strokeStyle = '#2a2531'; x.lineWidth = 6; x.beginPath(); x.roundRect(-cw / 2, -ch / 2, cw, ch, 28); x.fill(); x.stroke();
    const sk = place(ALL.peppa.s, 0, 20, 230, 9);
    x.strokeStyle = '#2a2531'; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round';
    for (const stt of sk) { x.beginPath(); stt.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke(); }
    x.font = `54px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#ff4f8b'; x.beginPath(); x.roundRect(-110, -ch / 2 - 40, 220, 76, 38); x.fill();
    x.fillStyle = '#fff'; x.fillText('我画的', 0, -ch / 2 - 1);
    x.restore();
    // 箭头指向变出来的佩奇
    const tx = pig.x * K - pig.s * K * .45, ty = (pig.y - pig.hgt * .45) * K;
    x.save(); x.strokeStyle = '#ff4f8b'; x.fillStyle = '#ff4f8b'; x.lineWidth = 18; x.lineCap = 'round';
    const sx = cx0 + 170, sy = cy0 - 120, mx = (sx + tx) / 2, my = Math.min(sy, ty) - 120;
    x.shadowColor = 'rgba(255,255,255,.9)'; x.shadowBlur = 0;
    x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo(mx, my, tx, ty); x.stroke();
    const a = Math.atan2(ty - my, tx - mx);
    x.beginPath(); x.moveTo(tx + Math.cos(a) * 26, ty + Math.sin(a) * 26); x.lineTo(tx + Math.cos(a + 2.4) * 46, ty + Math.sin(a + 2.4) * 46); x.lineTo(tx + Math.cos(a - 2.4) * 46, ty + Math.sin(a - 2.4) * 46); x.closePath(); x.fill();
    x.font = `60px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const lw = x.measureText('AI 变的！').width + 60, lx0 = mx, ly0 = my + 40;
    x.fillStyle = '#2a2531'; x.beginPath(); x.roundRect(lx0 - lw / 2, ly0 - 42, lw, 84, 42); x.fill();
    x.fillStyle = '#ffd84d'; x.fillText('AI 变的！', lx0, ly0 + 2);
    x.restore();
    // 右上角标
    x.save(); x.translate(VW - 40, 60); x.font = `44px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'right';
    const bw = x.measureText('神笔马良').width + 110;
    x.fillStyle = '#fff'; x.strokeStyle = '#2a2531'; x.lineWidth = 5; x.beginPath(); x.roundRect(-bw, -40, bw, 80, 40); x.fill(); x.stroke();
    x.fillStyle = '#ff4f8b'; x.beginPath(); x.arc(-bw + 44, 0, 26, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(-bw + 32, 12); x.lineTo(-bw + 56, -12); x.stroke();
    x.fillStyle = '#2a2531'; x.fillText('神笔马良', -26, 3); x.restore();
    return c;
  }

  if (Q.has('cover')) {
    const c = await makeCover(); await save(await new Promise(ok => c.toBlob(ok, 'image/png')), 'magic-brush-cover-61s.png');
    g.drawImage(c, 0, 0); status('DONE'); return;
  }
  let last = performance.now(), sheetN = 0;
  const sheet = document.createElement('canvas'); sheet.width = 1920; sheet.height = 1080; const sg = sheet.getContext('2d');
  mb.afterFrame.push(() => {
    if (done === 'cover') return;
    const nowMs = performance.now(), dt = Math.min(.05, (nowMs - last) / 1000); last = nowMs;
    const an = AU.now(); q.sort((a, b) => a.t - b.t); while (q.length && q[0].t <= an) q.shift().f();
    const r = t0 === null ? -1 : (an - t0) / AU.S16;
    if (started && !done) act(r);
    const tgt = cursorTarget(r), drawing = !!activeDraw && r >= activeDraw.at;
    if (tgt && !drawing) { cursor.x += (tgt[0] - cursor.x) * Math.min(1, dt * 10); cursor.y += (tgt[1] - cursor.y) * Math.min(1, dt * 10); }
    const wantVis = started && r < OUTRO && !(r >= LOGO && r < LOGO_END) && (drawing || !!tgt || (r >= GRAB && r < THROW + 1));
    cursor.vis += ((wantVis ? 1 : 0) - cursor.vis) * Math.min(1, dt * 12);
    cursor.click = Math.max(0, cursor.click - dt * 2.2);

    const z = 1 + punch * .06 + pulse * .012, sh = shake * 18;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fffcf6'; g.fillRect(0, 0, VW, VH);
    const fx = focus[0], fy = focus[1], ox = (Math.random() - .5) * sh, oy = (Math.random() - .5) * sh;
    g.setTransform(z, 0, 0, z, fx * (1 - z) + ox, fy * (1 - z) + oy);
    g.drawImage(mb.cv, 0, 0, VW, VH);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (flash > .01) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, VW, VH); }
    punch *= Math.exp(-dt * 7); pulse *= Math.exp(-dt * 9); flash *= Math.exp(-dt * 8); shake *= Math.exp(-dt * 7);

    drawPen(cursor.x * K, cursor.y * K, cursor.vis, cursor.click);
    for (let i = bubbles.length - 1; i >= 0; i--) if (!drawBubble(bubbles[i], nowMs)) bubbles.splice(i, 1);
    const sec = x => x * AU.S16;
    if (t0 === null || r < 0) drawText('你随手画的…', VW / 2, 170, 120, 10);
    for (const c of CAPS) {
      if (r < c.at || r > c.end) continue;
      const age = sec(r - c.at) + (c.at === 0 ? .8 : 0), out = clamp(sec(c.end - r) / .15), big = c.at < 40;
      g.save(); g.globalAlpha = out; drawText(c.text, VW / 2, c.y || (big ? 190 : 170), big ? 150 : (c.text.length > 7 ? 104 : 120), age, { ci: c.at / 2 | 0, rot: -.02 }); g.restore();
    }
    if (r >= LOGO && r < LOGO_END) drawLogo(sec(r - LOGO));
    if (r >= OUTRO) drawOutro(sec(r - OUTRO));
    if (r < OUTRO && !(r >= LOGO && r < LOGO_END)) drawBadge();
    if (r >= END) { const p = clamp(sec(r - END) / 1.2); g.fillStyle = `rgba(255,252,246,${p * .5})`; g.fillRect(0, 0, VW, VH); }

    if (!NOREC && r >= sheetN * 32 && sheetN < 16) { sg.drawImage(vc, (sheetN % 4) * 480, (sheetN >> 2) * 270, 480, 270); sheetN++; }
    if (r >= STOP && !done) {
      done = true;
      const finish = async () => {
        done = 'cover'; status('做封面…');
        const c = await makeCover();
        if (!NOREC) await save(await new Promise(ok => c.toBlob(ok, 'image/png')), 'magic-brush-cover-61s.png');
        g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0);
        status('DONE');
      };
      if (!rec) { finish(); return; }
      rec.onstop = async () => {
        status('保存中…');
        const ext = mime.includes('mp4') ? 'mp4' : 'webm';
        await save(new Blob(chunks, { type: mime.split(';')[0] }), `magic-brush-promo-61s-raw.${ext}`);
        await save(await new Promise(ok => sheet.toBlob(ok, 'image/png')), 'contact-sheet-61s.png');
        finish();
      };
      rec.stop();
    }
  });
  status('就绪，等下一个小节开始');
}
