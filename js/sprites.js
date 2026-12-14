// 造型：糖果色 + 深紫描边 + 小脸，和《涂鸦乐队》一个画风。
// 专门画的造型用“单位坐标”：原点在脚底中心，向上为负，最大边约 1，外面已经 scale(s) 和朝向翻转。

export const INK = '#2a2531';
export const CANDY = ['#ff4f8b', '#f5a400', '#10afc4', '#7b5cff', '#ff6a2b', '#33c07a', '#4a8bff', '#ffc93a'];
export const PCOL = ['#ff5b5b', '#ff9a3c', '#ffc93a', '#33c07a', '#4a8bff'];
const TAU = Math.PI * 2, LW = .035;
// 描边：很细的半透明深色（原来是粗黑线）。五官（眼睛、嘴巴）还是用 INK。
const OUT = 'rgba(42,37,49,.3)', OUTK = .32, OW = .01;

export function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
function ol(g, fill, lw = LW) { g.fillStyle = fill; g.fill(); g.lineWidth = lw * OUTK; g.strokeStyle = OUT; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
// 多个圆连成一团（云、树冠、花瓣）：先描粗边再填色，得到只有外轮廓的描边
function blob(g, list, fill, lw = LW) {
  g.strokeStyle = OUT; g.lineWidth = lw * 2 * OUTK; g.fillStyle = OUT;
  for (const [x, y, r] of list) { circ(g, x, y, r); g.stroke(); }
  g.fillStyle = fill;
  for (const [x, y, r] of list) { circ(g, x, y, r); g.fill(); }
}
function eyes(g, x1, x2, y, r, blink) {
  g.fillStyle = INK;
  for (const x of [x1, x2]) {
    if (blink) { g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.lineWidth = r * .7; g.strokeStyle = INK; g.stroke(); continue; }
    circ(g, x, y, r); g.fill();
    g.fillStyle = '#fff'; circ(g, x - r * .3, y - r * .35, r * .35); g.fill(); g.fillStyle = INK;
  }
}
const happyEye = (g, x, y, r) => { g.beginPath(); g.arc(x, y + r * .4, r, Math.PI * 1.15, Math.PI * 1.85); g.lineWidth = r * .55; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); };
function smile(g, x, y, r, lw = .02) { g.beginPath(); g.arc(x, y - r * .4, r, Math.PI * .2, Math.PI * .8); g.lineWidth = lw; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); }
function cheeks(g, x1, x2, y, r) { g.fillStyle = 'rgba(255,111,145,.45)'; for (const x of [x1, x2]) { g.beginPath(); g.ellipse(x, y, r, r * .6, 0, 0, TAU); g.fill(); } }
const pickS = (arr, o) => arr[Math.floor(Math.abs(o.seed) * 7.31) % arr.length];
const blinkAt = (T, seed) => ((T + seed * 3.7) % 3.6) < .12;
const vib = (o, T) => o.state === 'act' && !o.stopped ? Math.sin(T * 40) * .006 : 0;
function wheel(g, x, y, r, o) {
  circ(g, x, y, r); ol(g, INK);
  circ(g, x, y, r * .47); g.fillStyle = '#e8e2d8'; g.fill();
  g.save(); g.translate(x, y); g.rotate(o.wheel || 0); g.strokeStyle = '#8a8296'; g.lineWidth = .025; const h = r * .47;
  g.beginPath(); g.moveTo(-h, 0); g.lineTo(h, 0); g.moveTo(0, -h); g.lineTo(0, h); g.stroke(); g.restore();
}
function siren(g, x, y, T) {
  const on = Math.floor(T * 6) % 2;
  rr(g, x - .1, y - .08, .1, .08, .03); ol(g, on ? '#ff5b5b' : '#ffd0d0', .025);
  rr(g, x, y - .08, .1, .08, .03); ol(g, on ? '#dfe9ff' : '#4a8bff', .025);
}

const CAR_COL = { car: '#ff4f8b', 'police car': '#4a8bff', ambulance: '#ffffff', firetruck: '#ff5b5b', 'pickup truck': '#33c07a', van: '#10afc4', bus: '#f5a400', 'school bus': '#ffc93a', truck: '#7b5cff' };
const FISH_COL = { fish: '#ff9a3c', whale: '#4a8bff', shark: '#8fa3bf', dolphin: '#10afc4' };
const BIRD_COL = { bird: '#4a8bff', parrot: '#33c07a', duck: '#ffc93a', owl: '#b07a4f' };

export const CRAFT = {
  car(g, o, T) {
    const col = CAR_COL[o.label] || o.col;
    g.translate(0, vib(o, T));
    rr(g, -.32, -.68, .54, .28, [.13, .13, .02, .02]); ol(g, mix(col, '#ffffff', .25));
    rr(g, -.26, -.63, .42, .17, .06); g.fillStyle = '#bfe8ff'; g.fill();
    rr(g, -.5, -.47, 1, .32, .1); ol(g, col);
    g.fillStyle = mix(col, '#ffffff', .45); rr(g, -.44, -.36, .88, .05, .03); g.fill();
    if (o.label === 'ambulance') { g.fillStyle = '#ff5b5b'; g.fillRect(-.12, -.42, .06, .18); g.fillRect(-.18, -.36, .18, .06); }
    if (o.label === 'police car' || o.label === 'ambulance') siren(g, -.07, -.68, T);
    circ(g, .46, -.36, .045); ol(g, '#ffd84d', .025);
    eyes(g, .0, .12, -.55, .032, blinkAt(T, o.seed) || o.sleep);
    smile(g, .32, -.27, .05);
    wheel(g, -.28, -.14, .14, o); wheel(g, .28, -.14, .14, o);
  },
  // 大卡车：前面车头、后面大货箱、三个轮子；消防车加梯子和警灯，皮卡是敞口车斗
  truck(g, o, T) {
    const col = CAR_COL[o.label] || '#7b5cff', fire = o.label === 'firetruck', pick = o.label === 'pickup truck';
    g.translate(0, vib(o, T) * 1.5);
    rr(g, -.5, -.2, .98, .07, .02); ol(g, '#5b5466', .025);
    if (pick) {
      rr(g, -.5, -.42, .6, .24, .03); ol(g, col);
      g.beginPath(); g.moveTo(-.46, -.42); g.lineTo(.06, -.42); g.strokeStyle = mix(col, INK, .4); g.lineWidth = .05; g.stroke();
      rr(g, -.4, -.52, .12, .1, .03); ol(g, '#b07a4f', .025); rr(g, -.24, -.5, .1, .08, .02); ol(g, '#ffc93a', .025);
    } else {
      const box = fire ? col : '#f6f1e7';
      rr(g, -.5, -.74, .64, .56, .05); ol(g, box);
      g.fillStyle = fire ? '#fff3e0' : col; rr(g, -.46, -.5, .56, .07, .03); g.fill();
      if (!fire) { g.fillStyle = mix(col, '#ffffff', .5); rr(g, -.46, -.66, .56, .05, .03); g.fill(); }
      if (fire) {
        g.strokeStyle = INK; g.lineWidth = .03; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-.46, -.8); g.lineTo(.12, -.86); g.moveTo(-.46, -.74); g.lineTo(.12, -.8); g.stroke();
        g.strokeStyle = '#e8e2d8'; g.lineWidth = .018; g.beginPath(); g.moveTo(-.46, -.8); g.lineTo(.12, -.86); g.moveTo(-.46, -.74); g.lineTo(.12, -.8); g.stroke();
        g.strokeStyle = INK; g.lineWidth = .02; for (let k = 0; k < 6; k++) { const x = -.42 + k * .1; g.beginPath(); g.moveTo(x, -.75 - k * .01); g.lineTo(x, -.8 - k * .01); g.stroke(); }
        circ(g, -.3, -.4, .07); ol(g, '#ffd84d', .025);
      }
    }
    rr(g, .12, -.58, .36, .4, [.12, .05, .02, .02]); ol(g, col);
    rr(g, .2, -.52, .2, .14, .04); g.fillStyle = '#bfe8ff'; g.fill(); g.lineWidth = .025; g.strokeStyle = INK; g.stroke();
    if (fire) siren(g, .25, -.58, T);
    circ(g, .46, -.27, .04); ol(g, '#ffd84d', .025);
    rr(g, .42, -.22, .08, .05, .02); ol(g, '#c9c3d6', .02);
    eyes(g, .26, .35, -.46, .026, blinkAt(T, o.seed) || o.sleep);
    // 排气管
    rr(g, .1, -.7, .04, .14, .02); ol(g, '#8a8296', .02);
    wheel(g, -.37, -.13, .11, o); wheel(g, -.14, -.13, .11, o); wheel(g, .32, -.13, .11, o);
  },
  // 公交车/校车：长长的车身，一排窗户，前门
  bus(g, o, T) {
    const school = o.label === 'school bus', col = school ? '#ffc93a' : '#f5a400';
    g.translate(0, vib(o, T));
    rr(g, -.5, -.62, 1, .46, [.08, .12, .05, .05]); ol(g, col);
    g.fillStyle = school ? INK : '#fff3e0'; rr(g, -.48, -.33, .96, .04, .01); g.fill();
    for (let k = 0; k < 4; k++) { rr(g, -.45 + k * .17, -.55, .13, .14, .03); ol(g, '#bfe8ff', .025); }
    rr(g, .25, -.55, .2, .14, [.03, .08, .03, .03]); ol(g, '#bfe8ff', .025);
    rr(g, .24, -.37, .09, .2, .02); ol(g, mix(col, INK, .25), .025);
    rr(g, -.3, -.7, .3, .08, .03); ol(g, '#2a2531', .02);
    g.fillStyle = '#ffd84d'; g.font = 'bold .06px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(-.15, -.66); if ((o.face || 1) < 0) g.scale(-1, 1); g.fillText(school ? 'SCHOOL' : '1路', 0, 0); g.restore();
    circ(g, .46, -.24, .04); ol(g, '#ffd84d', .025);
    eyes(g, .32, .41, -.49, .026, blinkAt(T, o.seed) || o.sleep);
    wheel(g, -.3, -.14, .11, o); wheel(g, .3, -.14, .11, o);
  },
  // 卡通小猪：两条腿站着走路，圆脑袋正面朝前、大鼻子、穿蓝裙子（原创造型）
  piggy(g, o, T) {
    const pink = '#ffb3c7', dark = '#f48fb1', ph = o.moving ? T * 8 : 0, sw = Math.sin(ph) * .05;
    g.lineCap = 'round'; g.lineJoin = 'round';
    // 腿和鞋
    for (const [x, k] of [[-.07, 1], [.07, -1]]) {
      const dx = sw * k, lift = o.moving ? Math.max(0, Math.sin(ph * k)) * .03 : 0;
      g.beginPath(); g.moveTo(x, -.26); g.lineTo(x + dx, -.04 - lift); g.strokeStyle = OUT; g.lineWidth = .04 + OW; g.stroke(); g.strokeStyle = pink; g.lineWidth = .04; g.stroke();
      g.beginPath(); g.ellipse(x + dx + .02 * Math.sign(x || 1), -.03 - lift, .06, .035, 0, 0, TAU); ol(g, '#2a2531', .02);
    }
    // 小卷尾巴
    g.beginPath(); g.moveTo(-.16, -.36); g.bezierCurveTo(-.28, -.36, -.28, -.46, -.22, -.46); g.bezierCurveTo(-.17, -.46, -.19, -.4, -.23, -.41);
    g.strokeStyle = OUT; g.lineWidth = .025 + OW; g.stroke(); g.strokeStyle = pink; g.lineWidth = .025; g.stroke();
    // 手臂（走路时前后摆）
    for (const k of [-1, 1]) {
      const a = sw * k * 3;
      g.beginPath(); g.moveTo(.11 * k, -.44); g.lineTo(.24 * k + a * .3, -.32 + Math.abs(a) * .1);
      g.strokeStyle = OUT; g.lineWidth = .038 + OW; g.stroke(); g.strokeStyle = pink; g.lineWidth = .038; g.stroke();
    }
    // 裙子
    g.beginPath(); g.moveTo(-.1, -.5); g.lineTo(.1, -.5); g.quadraticCurveTo(.16, -.36, .2, -.24); g.quadraticCurveTo(0, -.19, -.2, -.24); g.quadraticCurveTo(-.16, -.36, -.1, -.5); g.closePath(); ol(g, '#4a8bff');
    g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y] of [[-.08, -.33], [.07, -.38], [.0, -.28], [.11, -.29]]) { circ(g, x, y, .016); g.fill(); }
    rr(g, -.09, -.52, .18, .05, .025); ol(g, '#ffffff', .02);
    // 头
    const bob = o.moving ? Math.abs(Math.sin(ph)) * .015 : 0;
    g.translate(0, -bob);
    g.beginPath(); g.moveTo(-.17, -.84); g.lineTo(-.2, -.99); g.lineTo(-.07, -.9); g.closePath(); ol(g, dark);
    g.beginPath(); g.moveTo(.17, -.84); g.lineTo(.2, -.99); g.lineTo(.07, -.9); g.closePath(); ol(g, dark);
    circ(g, 0, -.72, .21); ol(g, pink);
    g.beginPath(); g.ellipse(0, -.67, .085, .06, 0, 0, TAU); ol(g, dark, .025);
    g.fillStyle = INK; circ(g, -.03, -.67, .016); g.fill(); circ(g, .03, -.67, .016); g.fill();
    eyes(g, -.08, .08, -.78, .026, blinkAt(T, o.seed) || o.sleep);
    cheeks(g, -.14, .14, -.66, .035); smile(g, 0, -.58, .045, .018);
  },
  // 小猪：原创造型（粉色圆身子、扁鼻子、卷尾巴）
  pig(g, o, T) {
    const col = '#ffb3c7', dark = '#f48fb1', walk = o.moving ? T * 9 : 0;
    g.lineCap = 'round';
    const tail = Math.sin(T * 5) * .03;
    g.beginPath(); g.moveTo(-.34, -.38); g.bezierCurveTo(-.48, -.4 + tail, -.46, -.55, -.38, -.52); g.bezierCurveTo(-.32, -.5, -.38, -.44, -.42, -.47);
    g.strokeStyle = OUT; g.lineWidth = .03 + OW; g.stroke(); g.strokeStyle = col; g.lineWidth = .03; g.stroke();
    [[-.2, 0], [-.08, Math.PI], [.1, Math.PI], [.22, 0]].forEach(([x, ph]) => {
      const sw = Math.sin(walk + ph) * .04;
      rr(g, x - .045 + sw, -.2, .09, .2, .03); ol(g, dark);
    });
    g.beginPath(); g.ellipse(0, -.36, .36, .22, 0, 0, TAU); ol(g, col);
    circ(g, .3, -.5, .2); ol(g, col);
    g.beginPath(); g.moveTo(.18, -.62); g.lineTo(.16, -.8); g.lineTo(.3, -.68); g.closePath(); ol(g, dark);
    g.beginPath(); g.moveTo(.34, -.68); g.lineTo(.44, -.8); g.lineTo(.44, -.6); g.closePath(); ol(g, dark);
    g.beginPath(); g.ellipse(.46, -.46, .07, .09, 0, 0, TAU); ol(g, dark);
    g.fillStyle = INK; circ(g, .44, -.48, .016); g.fill(); circ(g, .48, -.44, .016); g.fill();
    eyes(g, .26, .36, -.56, .028, blinkAt(T, o.seed) || o.sleep);
    cheeks(g, .22, .22, -.45, .035); smile(g, .33, -.38, .04);
  },
  sun(g, o, T) {
    g.save(); g.translate(0, -.5); g.rotate(T * .5); g.lineCap = 'round';
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU, r1 = k % 2 ? .44 : .49;
      g.beginPath(); g.moveTo(Math.cos(a) * .37, Math.sin(a) * .37); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      g.strokeStyle = OUT; g.lineWidth = .055 + OW; g.stroke(); g.strokeStyle = k % 2 ? '#ffb020' : '#ff9a3c'; g.lineWidth = .055; g.stroke();
    }
    g.restore();
    circ(g, 0, -.5, .33); ol(g, '#ffc93a');
    circ(g, -.08, -.6, .12); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill();
    happyEye(g, -.11, -.54, .06); happyEye(g, .11, -.54, .06);
    cheeks(g, -.19, .19, -.44, .05); smile(g, 0, -.4, .08, .025);
  },
  moon(g, o, T) {
    g.save(); g.translate(0, -.5); g.rotate(-.35);
    const R = .45, dx = .24, r = .38, x0 = (R * R - r * r + dx * dx) / (2 * dx), y0 = Math.sqrt(Math.max(0, R * R - x0 * x0));
    const a = Math.atan2(y0, x0), b = Math.atan2(y0, x0 - dx);
    g.beginPath(); g.arc(0, 0, R, a, TAU - a); g.arc(dx, 0, r, -b, b, true); g.closePath(); ol(g, '#ffe58a');
    g.restore();
    happyEye(g, -.26, -.5, .05); cheeks(g, -.3, -.3, -.4, .045); smile(g, -.2, -.36, .05);
  },
  cloud(g, o, T) {
    const N = o.night || 0, c = mix('#ffffff', '#c9c3e6', N);
    blob(g, [[-.3, -.22, .19], [-.08, -.36, .25], [.18, -.32, .21], [.36, -.2, .15], [0, -.17, .19], [-.44, -.13, .1], [.44, -.12, .1]], c);
    eyes(g, -.1, .1, -.28, .03, blinkAt(T, o.seed) || o.sleep); cheeks(g, -.18, .18, -.2, .04);
    circ(g, 0, -.2, .025); g.fillStyle = INK; g.fill();
  },
  star(g, o, T) {
    const N = o.night || 0;
    if (N > .05) { const rg = g.createRadialGradient(0, -.5, .1, 0, -.5, .8); rg.addColorStop(0, `rgba(255,230,120,${.5 * N})`); rg.addColorStop(1, 'rgba(255,230,120,0)'); g.fillStyle = rg; circ(g, 0, -.5, .8); g.fill(); }
    g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? .22 : .5; g.lineTo(Math.cos(a) * r, -.48 + Math.sin(a) * r); }
    g.closePath(); ol(g, '#ffc93a', .04);
    eyes(g, -.08, .08, -.5, .03, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.4, .05);
  },
  bird(g, o, T) {
    const col = BIRD_COL[o.label] || '#4a8bff', flap = Math.sin(T * (o.state === 'act' && !o.perched ? 14 : 3)) * (o.perched ? .15 : .7);
    g.beginPath(); g.moveTo(-.26, -.44); g.lineTo(-.5, -.6); g.lineTo(-.47, -.36); g.closePath(); ol(g, mix(col, INK, .2));
    g.beginPath(); g.ellipse(0, -.42, .3, .24, 0, 0, TAU); ol(g, col);
    g.beginPath(); g.ellipse(.06, -.35, .17, .12, 0, 0, TAU); g.fillStyle = mix(col, '#ffffff', .6); g.fill();
    g.beginPath(); g.moveTo(.27, -.48); g.lineTo(.44, -.43); g.lineTo(.27, -.38); g.closePath(); ol(g, '#ffb020', .025);
    eyes(g, .14, .14, -.5, .045, blinkAt(T, o.seed) || o.sleep);
    cheeks(g, .18, .18, -.41, .035);
    g.save(); g.translate(-.06, -.46); g.rotate(-flap * .6 - .2);
    g.beginPath(); g.ellipse(-.12, 0, .19, .09, 0, 0, TAU); ol(g, mix(col, INK, .15)); g.restore();
    g.strokeStyle = '#ffb020'; g.lineWidth = .03; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-.04, -.19); g.lineTo(-.05, 0); g.moveTo(.06, -.19); g.lineTo(.07, 0); g.stroke();
  },
  fish(g, o, T) {
    const col = FISH_COL[o.label] || o.col, wag = Math.sin(T * 9) * .07;
    g.beginPath(); g.moveTo(-.3, -.35); g.lineTo(-.52, -.54 + wag); g.lineTo(-.48, -.35); g.lineTo(-.52, -.16 + wag); g.closePath(); ol(g, mix(col, INK, .15));
    g.beginPath(); g.moveTo(-.12, -.52); g.quadraticCurveTo(.0, -.7, .12, -.54); ol(g, mix(col, INK, .15));
    g.beginPath(); g.ellipse(0, -.35, .36, .22, 0, 0, TAU); ol(g, col);
    g.strokeStyle = mix(col, '#ffffff', .5); g.lineWidth = .04; g.lineCap = 'round';
    for (const x of [-.14, -.02]) { g.beginPath(); g.arc(x - .2, -.35, .22, -.5, .5); g.stroke(); }
    circ(g, .19, -.4, .065); ol(g, '#fff', .025); circ(g, .21, -.4, .033); g.fillStyle = INK; g.fill();
    cheeks(g, .2, .2, -.29, .035);
    g.beginPath(); g.arc(.33, -.32, .03, 0, Math.PI); g.lineWidth = .02; g.strokeStyle = INK; g.stroke();
  },
  flower(g, o, T) {
    const col = o.col, sw = Math.sin(T * 1.6 + o.seed) * .05;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-.05, -.35, sw, -.66);
    g.strokeStyle = OUT; g.lineWidth = .05 + OW; g.stroke(); g.strokeStyle = '#33c07a'; g.lineWidth = .05; g.stroke();
    for (const [x, y, r] of [[-.12, -.22, -.6], [.11, -.36, .6]]) { g.beginPath(); g.ellipse(x, y, .12, .05, r, 0, TAU); ol(g, '#5ad08a', .025); }
    const hx = sw, hy = -.74, P = [];
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + T * .3; P.push([hx + Math.cos(a) * .15, hy + Math.sin(a) * .15, .12]); }
    blob(g, P, col);
    circ(g, hx, hy, .11); ol(g, '#ffc93a');
    eyes(g, hx - .04, hx + .04, hy - .01, .022, blinkAt(T, o.seed) || o.sleep); smile(g, hx, hy + .05, .03, .015);
  },
  tree(g, o, T) {
    const sw = Math.sin(T * 1.2 + o.seed) * .03;
    g.beginPath(); g.moveTo(-.09, 0); g.lineTo(-.06, -.46); g.lineTo(.06, -.46); g.lineTo(.09, 0); g.closePath(); ol(g, '#b07a4f');
    g.save(); g.translate(0, -.45); g.rotate(sw); g.translate(0, .45);
    const green = o.label === 'palm tree' ? '#5ad08a' : '#33c07a';
    blob(g, [[-.24, -.56, .2], [0, -.73, .26], [.24, -.56, .2], [0, -.5, .2], [-.13, -.84, .16], [.14, -.84, .16]], green);
    g.fillStyle = 'rgba(255,255,255,.25)'; circ(g, -.08, -.8, .09); g.fill();
    for (const [x, y] of [[-.22, -.52], [.12, -.66], [.26, -.5], [-.04, -.9]]) { circ(g, x, y, .045); ol(g, '#ff5b5b', .02); }
    eyes(g, -.07, .07, -.62, .03, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.55, .04);
    g.restore();
  },
  house(g, o, T) {
    const N = o.night || 0, col = o.label === 'barn' ? '#ff6a6a' : o.col;
    rr(g, .16, -.9, .1, .24, .02); ol(g, '#b07a4f');
    rr(g, -.36, -.57, .72, .57, .04); ol(g, col);
    g.beginPath(); g.moveTo(-.47, -.53); g.lineTo(0, -.96); g.lineTo(.47, -.53); g.closePath(); ol(g, o.label === 'barn' ? '#fff3e0' : '#ff5b5b');
    const win = mix('#bfe8ff', '#ffd84d', N);
    for (const x of [-.29, .13]) { rr(g, x, -.45, .16, .15, .03); ol(g, win, .03); g.beginPath(); g.moveTo(x + .08, -.45); g.lineTo(x + .08, -.3); g.moveTo(x, -.375); g.lineTo(x + .16, -.375); g.lineWidth = .02; g.stroke(); }
    rr(g, -.08, -.28, .16, .28, [.08, .08, 0, 0]); ol(g, '#b07a4f');
    circ(g, .04, -.14, .015); g.fillStyle = '#ffd84d'; g.fill();
    circ(g, 0, -.7, .06); ol(g, win, .025);
  },
  ball(g, o, T) {
    g.save(); g.translate(0, -.5); g.rotate(o.rot || 0);
    circ(g, 0, 0, .5); g.save(); g.clip();
    if (o.label === 'basketball') {
      g.fillStyle = '#ff8a3c'; g.fillRect(-.5, -.5, 1, 1); g.strokeStyle = INK; g.lineWidth = .025;
      g.beginPath(); g.moveTo(-.5, 0); g.lineTo(.5, 0); g.moveTo(0, -.5); g.lineTo(0, .5); g.stroke();
      g.beginPath(); g.arc(-.55, 0, .35, -1.2, 1.2); g.stroke(); g.beginPath(); g.arc(.55, 0, .35, Math.PI - 1.2, Math.PI + 1.2); g.stroke();
    } else if (o.label === 'soccer ball') {
      g.fillStyle = '#fff'; g.fillRect(-.5, -.5, 1, 1); g.fillStyle = INK;
      const pent = (cx, cy, r) => { g.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * TAU / 5; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.fill(); };
      pent(0, 0, .16); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * TAU / 5 + Math.PI / 5; pent(Math.cos(a) * .48, Math.sin(a) * .48, .14); }
    } else {
      for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, .5, k / 6 * TAU, (k + 1) / 6 * TAU); g.closePath(); g.fillStyle = k % 2 ? '#ffffff' : PCOL[(k / 2) % 5 | 0]; g.fill(); }
      circ(g, 0, 0, .1); g.fillStyle = '#fff'; g.fill();
    }
    g.restore(); circ(g, 0, 0, .5); g.lineWidth = LW * OUTK; g.strokeStyle = OUT; g.stroke(); g.restore();
    g.beginPath(); g.ellipse(-.18, -.72, .12, .07, -.6, 0, TAU); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
  },
  cat(g, o, T) {
    const col = '#ff9a3c', walk = o.moving ? T * 9 : 0, dark = mix(col, INK, .25);
    g.lineCap = 'round';
    const tail = Math.sin(T * 2.4) * .12;
    g.beginPath(); g.moveTo(-.26, -.34); g.bezierCurveTo(-.45, -.4, -.42, -.62 + tail, -.5, -.72 + tail);
    g.strokeStyle = OUT; g.lineWidth = .06 + OW; g.stroke(); g.strokeStyle = col; g.lineWidth = .06; g.stroke();
    [[-.2, 0], [-.08, Math.PI], [.1, Math.PI], [.2, 0]].forEach(([x, ph]) => {
      const sw = Math.sin(walk + ph) * .05;
      g.beginPath(); g.moveTo(x, -.25); g.lineTo(x + sw, -.02); g.strokeStyle = OUT; g.lineWidth = .06 + OW; g.stroke(); g.strokeStyle = col; g.lineWidth = .06; g.stroke();
    });
    g.beginPath(); g.ellipse(0, -.32, .3, .16, 0, 0, TAU); ol(g, col);
    g.strokeStyle = dark; g.lineWidth = .03; for (const x of [-.12, -.02, .08]) { g.beginPath(); g.moveTo(x, -.47); g.lineTo(x + .02, -.39); g.stroke(); }
    g.beginPath(); g.moveTo(.15, -.6); g.lineTo(.18, -.8); g.lineTo(.27, -.66); g.closePath(); ol(g, col);
    g.beginPath(); g.moveTo(.32, -.66); g.lineTo(.4, -.8); g.lineTo(.44, -.6); g.closePath(); ol(g, col);
    circ(g, .3, -.52, .19); ol(g, col);
    eyes(g, .24, .37, -.55, .03, blinkAt(T, o.seed) || o.sleep);
    g.beginPath(); g.moveTo(.29, -.48); g.lineTo(.33, -.48); g.lineTo(.31, -.46); g.closePath(); g.fillStyle = '#ff6f91'; g.fill();
    g.strokeStyle = INK; g.lineWidth = .012; g.beginPath(); g.moveTo(.42, -.47); g.lineTo(.53, -.49); g.moveTo(.42, -.45); g.lineTo(.53, -.43); g.moveTo(.2, -.47); g.lineTo(.09, -.49); g.stroke();
    cheeks(g, .2, .41, -.46, .03);
  },
  // ---------- 常用物品 ----------
  banana(g, o, T) {
    const ripe = pickS(['#ffd23a', '#ffd23a', '#ffe066', '#d8e04a'], o);
    g.beginPath(); g.moveTo(-.44, -.66); g.quadraticCurveTo(-.36, -.02, .2, -.08); g.quadraticCurveTo(.42, -.12, .46, -.5);
    g.quadraticCurveTo(.3, -.3, .12, -.3); g.quadraticCurveTo(-.24, -.3, -.34, -.7); g.closePath(); ol(g, ripe);
    g.beginPath(); g.moveTo(-.36, -.56); g.quadraticCurveTo(-.24, -.18, .14, -.19); g.strokeStyle = 'rgba(200,140,0,.5)'; g.lineWidth = .03; g.lineCap = 'round'; g.stroke();
    g.beginPath(); g.moveTo(-.39, -.68); g.lineTo(-.42, -.82); g.strokeStyle = OUT; g.lineWidth = .06 + OW; g.stroke(); g.strokeStyle = '#8a6a2a'; g.lineWidth = .06; g.stroke();
    circ(g, .45, -.49, .035); g.fillStyle = '#6b4a1a'; g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(-.3, -.45, .03, .1, -.3, 0, TAU); g.fill();
    eyes(g, -.08, .1, -.22, .035, blinkAt(T, o.seed) || o.sleep); cheeks(g, -.16, .2, -.15, .03); smile(g, .01, -.13, .035, .018);
  },

  apple(g, o, T) {
    const col = o.label === 'pear' ? '#b7e04a' : pickS(['#ff4b4b', '#ff4b4b', '#ff6a5a', '#8fd14f', '#ffcf3a'], o), body = o.label === 'pear';
    g.beginPath(); g.moveTo(0, -.86); g.quadraticCurveTo(.02, -.95, .06, -.98); g.strokeStyle = OUT; g.lineWidth = .03 + OW; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#8a5a2a'; g.lineWidth = .03; g.stroke();
    g.beginPath(); g.ellipse(.13, -.92, .1, .045, -.5, 0, TAU); ol(g, '#45c46a', .025);
    if (body) { blob(g, [[0, -.66, .17], [0, -.32, .3]], col); }
    else { blob(g, [[-.17, -.44, .29], [.17, -.44, .29], [0, -.3, .28]], col); g.beginPath(); g.moveTo(-.08, -.79); g.quadraticCurveTo(0, -.72, .08, -.79); g.lineWidth = .03; g.strokeStyle = INK; g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-.2, -.56, .06, .1, .4, 0, TAU); g.fill();
    eyes(g, -.09, .09, -.42, .035, blinkAt(T, o.seed) || o.sleep); cheeks(g, -.18, .18, -.33, .04); smile(g, 0, -.3, .04);
  },
  strawberry(g, o, T) {
    g.beginPath(); g.moveTo(-.33, -.7); g.quadraticCurveTo(-.42, -.3, 0, -.04); g.quadraticCurveTo(.42, -.3, .33, -.7); g.quadraticCurveTo(0, -.84, -.33, -.7); g.closePath(); ol(g, '#ff3d5e');
    g.fillStyle = '#ffe58a'; for (const [x, y] of [[-.2, -.55], [0, -.6], [.2, -.55], [-.12, -.4], [.12, -.4], [-.24, -.4], [.24, -.4], [0, -.25], [-.08, -.16], [.08, -.16]]) { g.beginPath(); g.ellipse(x, y, .016, .028, 0, 0, TAU); g.fill(); }
    for (let k = 0; k < 5; k++) { const a = Math.PI + k / 4 * Math.PI; g.beginPath(); g.ellipse(Math.cos(a) * .17, -.75 + Math.sin(a) * .05, .11, .045, a, 0, TAU); ol(g, '#45c46a', .022); }
    eyes(g, -.08, .08, -.48, .03, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.38, .035);
  },
  watermelon(g, o, T) {
    g.beginPath(); g.moveTo(-.46, -.62); g.arc(0, -.62, .46, Math.PI, 0, true); g.closePath(); ol(g, '#3fae5a');
    g.beginPath(); g.moveTo(-.4, -.62); g.arc(0, -.62, .4, Math.PI, 0, true); g.closePath(); g.fillStyle = '#e8ffd8'; g.fill();
    g.beginPath(); g.moveTo(-.36, -.62); g.arc(0, -.62, .36, Math.PI, 0, true); g.closePath(); g.fillStyle = '#ff4f6a'; g.fill();
    g.fillStyle = INK; for (const [x, y] of [[-.2, -.5], [0, -.38], [.2, -.5], [-.1, -.32], [.1, -.32]]) { g.beginPath(); g.ellipse(x, y, .02, .032, 0, 0, TAU); g.fill(); }
    happyEye(g, -.12, -.58, .035); happyEye(g, .12, -.58, .035); smile(g, 0, -.48, .04);
  },
  donut(g, o, T) {
    const icing = pickS(['#ff7fb0', '#7b4a2a', '#ffffff', '#b38cff', '#ffd23a'], o);
    g.save(); g.translate(0, -.42); g.scale(1, .82);
    circ(g, 0, 0, .46); ol(g, '#e7a65a');
    g.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * TAU, r = .4 + Math.sin(k * 2.3 + o.seed) * .03; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); ol(g, icing, .025);
    circ(g, 0, 0, .13); ol(g, '#fffcf6');
    const sp = ['#ff4f8b', '#4a8bff', '#ffc93a', '#33c07a', '#ffffff'];
    g.lineCap = 'round'; g.lineWidth = .035; for (let k = 0; k < 14; k++) { const a = k * 2.4 + o.seed, r = .22 + (k % 3) * .055; g.strokeStyle = sp[k % 5]; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a) * r + .04, Math.sin(a) * r + .02); g.stroke(); }
    g.restore();
    eyes(g, -.11, .11, -.66, .03, blinkAt(T, o.seed) || o.sleep);
  },
  icecream(g, o, T) {
    const fl = [pickS(['#ff9ec4', '#fff3d6', '#8a5a3a', '#9ee6b8', '#b38cff'], o), pickS(['#ffd23a', '#ff9ec4', '#9ee6b8', '#fff3d6'], { seed: o.seed * 3 })];
    g.beginPath(); g.moveTo(-.2, -.52); g.lineTo(0, 0); g.lineTo(.2, -.52); g.closePath(); ol(g, '#f0b866');
    g.save(); g.clip(); g.strokeStyle = 'rgba(160,100,30,.5)'; g.lineWidth = .02; for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(k * .1 - .3, -.6); g.lineTo(k * .1 + .3, 0); g.moveTo(k * .1 + .3, -.6); g.lineTo(k * .1 - .3, 0); g.stroke(); } g.restore();
    blob(g, [[-.15, -.55, .1], [0, -.56, .11], [.15, -.55, .1], [0, -.66, .2]], fl[0]);
    blob(g, [[0, -.85, .16], [-.1, -.8, .1], [.1, -.8, .1]], fl[1]);
    circ(g, .02, -1, .05); ol(g, '#ff3d5e', .02);
    eyes(g, -.07, .07, -.66, .028, blinkAt(T, o.seed) || o.sleep); cheeks(g, -.13, .13, -.6, .03); smile(g, 0, -.59, .03);
  },
  cake(g, o, T) {
    const c1 = pickS(['#ff9ec4', '#fff3d6', '#b38cff', '#9ee6b8'], o), c2 = mix(c1, '#ffffff', .5);
    rr(g, -.4, -.36, .8, .36, .05); ol(g, c1);
    rr(g, -.3, -.6, .6, .26, .05); ol(g, c2);
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-.4, -.32); for (let k = 0; k <= 8; k++) g.quadraticCurveTo(-.4 + k * .1 - .05, -.22, -.4 + k * .1, -.32); g.lineTo(.4, -.36); g.lineTo(-.4, -.36); g.fill();
    for (const [x, c] of [[-.15, '#ff4f8b'], [0, '#4a8bff'], [.15, '#ffc93a']]) {
      rr(g, x - .025, -.78, .05, .18, .015); ol(g, c, .02);
      const fl = 1 + Math.sin(T * 12 + x * 9) * .15; g.beginPath(); g.ellipse(x, -.84, .03 * fl, .055 * fl, 0, 0, TAU); g.fillStyle = '#ffb020'; g.fill();
    }
    eyes(g, -.1, .1, -.18, .03, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.1, .04);
  },

  mushroom(g, o, T) {
    const cap = pickS(['#ff4b4b', '#ff4b4b', '#c98a4a', '#b38cff'], o);
    rr(g, -.13, -.45, .26, .45, .1); ol(g, '#fff3d6');
    g.beginPath(); g.moveTo(-.44, -.4); g.quadraticCurveTo(-.46, -.92, 0, -.92); g.quadraticCurveTo(.46, -.92, .44, -.4); g.quadraticCurveTo(0, -.32, -.44, -.4); ol(g, cap);
    g.fillStyle = '#ffffff'; for (const [x, y, r] of [[-.22, -.62, .07], [.06, -.78, .06], [.25, -.56, .055], [0, -.52, .04]]) { circ(g, x, y, r); g.fill(); }
    eyes(g, -.05, .05, -.25, .025, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.17, .03);
  },
  cactus(g, o, T) {
    rr(g, -.36, -.18, .72, .18, .04); ol(g, '#ff9a3c');
    const arm = (x, d) => { g.beginPath(); g.moveTo(x, -.45); g.lineTo(x + d * .14, -.45); g.lineTo(x + d * .14, -.65); g.lineWidth = .1 + OW; g.strokeStyle = OUT; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); g.lineWidth = .1; g.strokeStyle = '#45c46a'; g.stroke(); };
    arm(-.1, -1); arm(.1, 1);
    rr(g, -.12, -.88, .24, .74, .12); ol(g, '#45c46a');
    circ(g, 0, -.9, .06); ol(g, '#ff7fb0', .02);
    eyes(g, -.05, .05, -.6, .025, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.52, .03);
  },
  rainbow(g, o, T) {
    const C = ['#ff5b5b', '#ff9a3c', '#ffd23a', '#45c46a', '#4a8bff', '#9b6bff'];
    g.lineCap = 'butt';
    g.beginPath(); g.arc(0, -.12, .33, Math.PI, 0); g.strokeStyle = OUT; g.lineWidth = .33; g.stroke();
    C.forEach((c, k) => { g.beginPath(); g.arc(0, -.12, .47 - k * .056, Math.PI, 0); g.strokeStyle = c; g.lineWidth = .058; g.stroke(); });
    blob(g, [[-.5, -.12, .1], [-.38, -.1, .09], [-.44, -.2, .08]], '#ffffff', .03);
    blob(g, [[.5, -.12, .1], [.38, -.1, .09], [.44, -.2, .08]], '#ffffff', .03);
  },
  snowman(g, o, T) {
    circ(g, 0, -.24, .26); ol(g, '#ffffff'); circ(g, 0, -.64, .19); ol(g, '#ffffff');
    rr(g, -.15, -.9, .3, .05, .02); ol(g, INK, .02); rr(g, -.1, -1.04, .2, .16, .02); ol(g, '#3a3550', .02);
    g.beginPath(); g.moveTo(-.18, -.48); g.quadraticCurveTo(0, -.4, .18, -.48); g.lineTo(.2, -.42); g.lineTo(.12, -.3); g.lineTo(.07, -.42); g.quadraticCurveTo(0, -.38, -.18, -.42); g.closePath(); ol(g, pickS(['#ff4b4b', '#4a8bff', '#33c07a'], o), .025);
    g.beginPath(); g.moveTo(.02, -.64); g.lineTo(.2, -.6); g.lineTo(.02, -.58); g.closePath(); ol(g, '#ff9a3c', .02);
    g.fillStyle = INK; for (const y of [-.3, -.18]) { circ(g, 0, y, .025); g.fill(); }
    eyes(g, -.07, .07, -.7, .025, blinkAt(T, o.seed) || o.sleep); cheeks(g, -.12, .14, -.6, .03);
    g.strokeStyle = '#8a5a2a'; g.lineWidth = .03; g.lineCap = 'round'; g.beginPath(); g.moveTo(-.24, -.34); g.lineTo(-.44, -.5); g.moveTo(.24, -.34); g.lineTo(.44, -.5); g.stroke();
  },
  umbrella(g, o, T) {
    const c = pickS(['#ff4f8b', '#4a8bff', '#ffc93a', '#33c07a', '#9b6bff'], o);
    g.beginPath(); g.moveTo(0, -.6); g.lineTo(0, -.08); g.quadraticCurveTo(0, 0, -.08, 0); g.quadraticCurveTo(-.14, 0, -.14, -.07); g.strokeStyle = OUT; g.lineWidth = .03 + OW; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#8a5a2a'; g.lineWidth = .03; g.stroke();
    g.beginPath(); g.moveTo(-.46, -.56); g.quadraticCurveTo(-.44, -.96, 0, -.96); g.quadraticCurveTo(.44, -.96, .46, -.56);
    for (let k = 3; k >= 0; k--) g.quadraticCurveTo(-.46 + (k + .5) * .23, -.64, -.46 + k * .23, -.56); g.closePath(); ol(g, c);
    g.beginPath(); for (const x of [-.23, 0, .23]) { g.moveTo(x, -.58); g.quadraticCurveTo(x * .4, -.85, 0, -.95); } g.strokeStyle = mix(c, '#ffffff', .5); g.lineWidth = .025; g.stroke();
    eyes(g, -.1, .1, -.75, .028, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.68, .03);
  },
  dog(g, o, T) {
    const col = pickS(['#c98a4a', '#f0d2a0', '#ffffff', '#8a5a3a'], o), dark = mix(col, INK, .3), walk = o.moving ? T * 9 : 0;
    g.lineCap = 'round';
    const wag = Math.sin(T * 12) * .15;
    g.beginPath(); g.moveTo(-.26, -.38); g.quadraticCurveTo(-.4, -.5, -.42 + wag * .3, -.62 + Math.abs(wag) * .2); g.strokeStyle = OUT; g.lineWidth = .05 + OW; g.stroke(); g.strokeStyle = col; g.lineWidth = .05; g.stroke();
    [[-.2, 0], [-.08, Math.PI], [.1, Math.PI], [.2, 0]].forEach(([x, ph]) => { const sw = Math.sin(walk + ph) * .05; g.beginPath(); g.moveTo(x, -.25); g.lineTo(x + sw, -.02); g.strokeStyle = OUT; g.lineWidth = .06 + OW; g.stroke(); g.strokeStyle = col; g.lineWidth = .06; g.stroke(); });
    g.beginPath(); g.ellipse(0, -.33, .3, .16, 0, 0, TAU); ol(g, col);
    g.beginPath(); g.ellipse(-.06, -.38, .1, .07, 0, 0, TAU); g.fillStyle = dark; g.fill();
    circ(g, .3, -.54, .18); ol(g, col);
    g.beginPath(); g.ellipse(.44, -.48, .1, .075, 0, 0, TAU); ol(g, mix(col, '#ffffff', .4), .025);
    circ(g, .52, -.51, .035); g.fillStyle = INK; g.fill();
    g.beginPath(); g.ellipse(.18, -.5, .06, .14, .35 + Math.sin(T * 3) * .1, 0, TAU); ol(g, dark, .025);
    eyes(g, .3, .38, -.6, .028, blinkAt(T, o.seed) || o.sleep);
    if (o.moving) { g.beginPath(); g.ellipse(.45, -.38, .03, .05, 0, 0, TAU); g.fillStyle = '#ff6f91'; g.fill(); }
    rr(g, .14, -.43, .2, .045, .02); ol(g, '#ff4b4b', .015);
  },
  rabbit(g, o, T) {
    const col = pickS(['#ffffff', '#ffffff', '#d9d2c5', '#c98a4a'], o), walk = o.moving ? T * 9 : 0, hop = o.moving ? Math.abs(Math.sin(walk)) * .05 : 0;
    g.translate(0, -hop);
    circ(g, -.28, -.3, .08); ol(g, '#ffffff', .025);
    g.beginPath(); g.ellipse(-.05, -.27, .26, .2, 0, 0, TAU); ol(g, col);
    g.beginPath(); g.ellipse(.1, -.06, .12, .05, 0, 0, TAU); ol(g, col, .025);
    for (const [x, r] of [[.16, -.15], [.27, .15]]) { g.save(); g.translate(x, -.62); g.rotate(r + Math.sin(T * 2 + x * 9) * .08); g.beginPath(); g.ellipse(0, -.2, .06, .2, 0, 0, TAU); ol(g, col, .03); g.beginPath(); g.ellipse(0, -.2, .028, .14, 0, 0, TAU); g.fillStyle = '#ffb3c7'; g.fill(); g.restore(); }
    circ(g, .22, -.5, .17); ol(g, col);
    eyes(g, .18, .3, -.54, .028, blinkAt(T, o.seed) || o.sleep);
    g.beginPath(); g.moveTo(.3, -.46); g.lineTo(.34, -.46); g.lineTo(.32, -.43); g.closePath(); g.fillStyle = '#ff6f91'; g.fill();
    cheeks(g, .14, .36, -.44, .03);
  },
  butterfly(g, o, T) {
    const c1 = pickS(['#ff7fb0', '#ffc93a', '#4a8bff', '#9b6bff', '#ff9a3c'], o), c2 = pickS(['#ffd23a', '#7fe0ff', '#ff7fb0', '#9ee6b8'], { seed: o.seed * 7 });
    const fl = .35 + .65 * Math.abs(Math.cos(T * (o.perched ? 3 : 11)));
    g.save(); g.translate(0, -.5); g.scale(fl, 1);
    for (const k of [-1, 1]) {
      g.beginPath(); g.ellipse(k * .22, -.12, .22, .2, k * .4, 0, TAU); ol(g, c1);
      g.beginPath(); g.ellipse(k * .17, .16, .14, .13, -k * .3, 0, TAU); ol(g, c2);
      circ(g, k * .24, -.14, .06); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill();
    }
    g.restore();
    rr(g, -.045, -.72, .09, .44, .045); ol(g, '#3a3550', .025);
    g.strokeStyle = INK; g.lineWidth = .02; g.beginPath(); g.moveTo(-.02, -.72); g.quadraticCurveTo(-.06, -.86, -.12, -.88); g.moveTo(.02, -.72); g.quadraticCurveTo(.06, -.86, .12, -.88); g.stroke();
    g.fillStyle = '#fff'; circ(g, -.02, -.66, .012); g.fill(); circ(g, .02, -.66, .012); g.fill();
  },
  airplane(g, o, T) {
    const c = pickS(['#ffffff', '#4a8bff', '#ff4f8b', '#ffc93a'], o), acc = c === '#ffffff' ? '#ff4b4b' : '#ffffff';
    g.beginPath(); g.moveTo(-.38, -.48); g.lineTo(-.48, -.72); g.lineTo(-.36, -.72); g.lineTo(-.22, -.52); g.closePath(); ol(g, acc);
    g.beginPath(); g.moveTo(-.05, -.44); g.lineTo(-.2, -.18); g.lineTo(-.06, -.18); g.lineTo(.14, -.44); g.closePath(); ol(g, mix(c, INK, .15));
    g.beginPath(); g.moveTo(-.46, -.5); g.quadraticCurveTo(-.4, -.6, 0, -.6); g.lineTo(.3, -.6); g.quadraticCurveTo(.5, -.58, .5, -.48); g.quadraticCurveTo(.48, -.4, .3, -.4); g.lineTo(-.4, -.42); g.closePath(); ol(g, c);
    for (let k = 0; k < 4; k++) { circ(g, -.18 + k * .1, -.52, .025); ol(g, '#bfe8ff', .015); }
    g.beginPath(); g.moveTo(.36, -.58); g.quadraticCurveTo(.47, -.56, .48, -.5); g.lineTo(.38, -.5); g.closePath(); g.fillStyle = '#bfe8ff'; g.fill();
    g.beginPath(); g.moveTo(-.02, -.52); g.lineTo(-.14, -.76); g.lineTo(-.02, -.76); g.lineTo(.12, -.54); g.closePath(); ol(g, mix(c, INK, .1));
    if (o.state === 'act') { g.globalAlpha = .6; g.strokeStyle = '#ffffff'; g.lineWidth = .03; g.lineCap = 'round'; g.beginPath(); g.moveTo(-.55, -.47); g.lineTo(-.8, -.47); g.stroke(); g.globalAlpha = 1; }
  },

  sailboat(g, o, T) {
    const sail = pickS(['#ffffff', '#ff7fb0', '#ffd23a', '#7fe0ff'], o), hull = pickS(['#ff4b4b', '#4a8bff', '#c98a4a', '#33c07a'], { seed: o.seed * 5 });
    g.beginPath(); g.moveTo(0, -.2); g.lineTo(0, -1); g.strokeStyle = OUT; g.lineWidth = .03 + OW; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#8a5a2a'; g.lineWidth = .03; g.stroke();
    const bil = Math.sin(T * 1.5 + o.seed) * .03;
    g.beginPath(); g.moveTo(.04, -.96); g.quadraticCurveTo(.34 + bil, -.6, .36, -.3); g.lineTo(.04, -.3); g.closePath(); ol(g, sail);
    g.beginPath(); g.moveTo(-.04, -.84); g.quadraticCurveTo(-.22 + bil, -.56, -.26, -.32); g.lineTo(-.04, -.32); g.closePath(); ol(g, mix(sail, '#4a8bff', .2));
    g.beginPath(); g.moveTo(.04, -1); g.lineTo(.18, -.96); g.lineTo(.04, -.92); g.closePath(); ol(g, '#ff4f8b', .02);
    g.beginPath(); g.moveTo(-.44, -.26); g.lineTo(.46, -.26); g.lineTo(.32, 0); g.lineTo(-.32, 0); g.closePath(); ol(g, hull);
    g.fillStyle = '#ffffff'; for (const x of [-.18, 0, .18]) { circ(g, x, -.13, .035); g.fill(); }
  },
  balloon(g, o, T) {
    const C = [pickS(['#ff4f8b', '#4a8bff', '#ff9a3c', '#9b6bff'], o), pickS(['#ffd23a', '#ffffff', '#45c46a'], { seed: o.seed * 3 })];
    g.strokeStyle = INK; g.lineWidth = .02; g.beginPath(); g.moveTo(-.2, -.48); g.lineTo(-.1, -.2); g.moveTo(.2, -.48); g.lineTo(.1, -.2); g.stroke();
    rr(g, -.13, -.22, .26, .2, .04); ol(g, '#c98a4a');
    g.strokeStyle = 'rgba(110,70,30,.6)'; g.lineWidth = .015; g.beginPath(); g.moveTo(-.13, -.12); g.lineTo(.13, -.12); g.stroke();
    g.save(); g.beginPath(); g.moveTo(-.12, -.44); g.bezierCurveTo(-.5, -.62, -.44, -1.06, 0, -1.06); g.bezierCurveTo(.44, -1.06, .5, -.62, .12, -.44); g.closePath();
    g.fillStyle = C[0]; g.fill(); g.clip();
    g.fillStyle = C[1]; for (const x of [-.27, 0, .27]) { g.beginPath(); g.ellipse(x, -.75, .06, .35, 0, 0, TAU); g.fill(); }
    g.restore();
    g.beginPath(); g.moveTo(-.12, -.44); g.bezierCurveTo(-.5, -.62, -.44, -1.06, 0, -1.06); g.bezierCurveTo(.44, -1.06, .5, -.62, .12, -.44); g.closePath(); g.lineWidth = LW * OUTK; g.strokeStyle = OUT; g.stroke();
    eyes(g, -.1, .1, -.8, .03, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.7, .04);
  },
  frog(g, o, T) {
    const col = pickS(['#45c46a', '#45c46a', '#8fd14f', '#3fb8a0'], o), hop = o.moving ? Math.abs(Math.sin(T * 6)) : 0;
    for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * .24, -.1, .16, .09 + hop * .03, 0, 0, TAU); ol(g, col); }
    g.beginPath(); g.ellipse(0, -.3, .3, .24, 0, 0, TAU); ol(g, col);
    g.beginPath(); g.ellipse(0, -.24, .18, .14, 0, 0, TAU); g.fillStyle = mix(col, '#ffffff', .55); g.fill();
    for (const k of [-1, 1]) { circ(g, k * .15, -.54, .1); ol(g, col); circ(g, k * .15, -.55, .06); ol(g, '#fff', .02); if (!(blinkAt(T, o.seed) || o.sleep)) { circ(g, k * .16, -.55, .03); g.fillStyle = INK; g.fill(); } }
    g.beginPath(); g.arc(0, -.44, .14, .2, Math.PI - .2); g.lineWidth = .025; g.strokeStyle = INK; g.stroke();
    cheeks(g, -.2, .2, -.4, .035);
  },
  lollipop(g, o, T) {
    const c1 = pickS(['#ff4f8b', '#4a8bff', '#9b6bff', '#ff9a3c'], o);
    rr(g, -.025, -.5, .05, .5, .02); ol(g, '#ffffff', .02);
    g.save(); g.translate(0, -.72); g.rotate(T * .8);
    circ(g, 0, 0, .27); ol(g, '#ffffff');
    g.lineCap = 'round'; g.strokeStyle = c1; g.lineWidth = .07; g.beginPath(); for (let a = 0; a < 5.5 * Math.PI; a += .15) { const r = a / (5.5 * Math.PI) * .23; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke();
    g.restore();
    circ(g, 0, -.72, .27); g.lineWidth = LW * OUTK; g.strokeStyle = OUT; g.stroke();
  },
};

// 没有专门造型的类别：把玩家自己画的线变成彩色糖果管子
// ---- 颜色工具：hex ↔ HSL，用来在物体本色附近做随机变化 ----
function hsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const hslStr = (h, s, l) => `hsl(${((h % 360) + 360) % 360},${Math.round(Math.max(0, Math.min(1, s)) * 100)}%,${Math.round(Math.max(.08, Math.min(.95, l)) * 100)}%)`;
const THEMES = [CANDY, ['#ff7fb0', '#ffb3c7', '#b38cff', '#7fd4ff', '#ffe58a'], ['#10afc4', '#4a8bff', '#7fd4ff', '#33c07a', '#9ee6b8'],
  ['#ff5b5b', '#ff9a3c', '#ffc93a', '#ff7fb0'], ['#33c07a', '#8fd14f', '#ffc93a', '#10afc4'], ['#7b5cff', '#ff4f8b', '#4a8bff', '#ffc93a']];
const R = (a, b) => a + Math.random() * (b - a);

/* 没有专门造型的东西：把玩家的线画成彩色糖果管子。
   colors = [本色, 点缀色]（labels.colorOf），有本色就在本色附近随机深浅/色相，没有就随机选一套配色。
   每次随机：线条花纹（渐变/条纹/彩虹/斑点）、填色（纯色/圆点/条纹）、粗细、眼睛样式、亮片。 */
export function strokeSprite(strokes, s, withEyes, DPR, colors) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const st of strokes) for (const [x, y] of st) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0), k = s / Math.max(bw, bh);
  const lw = Math.max(5, Math.min(13, s * R(.055, .078))), pad = lw * 2 + 4;
  const w = bw * k + pad * 2, h = bh * k + pad * 2;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * DPR); cv.height = Math.ceil(h * DPR);
  const g = cv.getContext('2d'); g.scale(DPR, DPR); g.lineCap = 'round'; g.lineJoin = 'round';
  const P = strokes.map(st => st.map(([x, y]) => [(x - x0) * k + pad, (y - y0) * k + pad]));
  const path = p => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (const q of p) g.lineTo(q[0], q[1]); };
  const plen = p => { let L = 0; for (let j = 1; j < p.length; j++) L += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]); return L; };
  const lens = P.map(plen), maxL = Math.max(...lens, 1);

  // 调色板
  let pal, acc = null;
  if (colors) {
    const [hh, ss, ll] = hsl(colors[0]), dh = R(-14, 14), ds = R(-.08, .08), dl = R(-.07, .07), grey = ss < .2;
    const sat = grey ? R(.18, .35) : ss + ds, hue = grey ? R(190, 250) : hh + dh;
    pal = [hslStr(hue, sat, ll + dl), hslStr(hue + R(6, 18), sat, ll + dl + .12), hslStr(hue - R(6, 18), sat + .05, ll + dl - .1), hslStr(hue + R(-8, 8), sat * .9, ll + .22)];
    if (colors[1]) { const [ah, as, al] = hsl(colors[1]); acc = hslStr(ah + R(-10, 10), as, al + R(-.06, .06)); }
  } else pal = THEMES[Math.floor(Math.random() * THEMES.length)].slice().sort(() => Math.random() - .5);
  const lineStyle = colors ? ['grad', 'grad', 'stripe', 'solid', 'dots'][Math.floor(Math.random() * 5)] : ['rainbow', 'rainbow', 'grad', 'stripe', 'dots'][Math.floor(Math.random() * 5)];
  const fillStyle = ['solid', 'solid', 'dots', 'stripes', 'grad'][Math.floor(Math.random() * 5)];
  const strokeCol = i => acc && lens[i] < maxL * .35 && P.length > 1 ? acc : null;

  // 闭合的笔画填色
  P.forEach((p, i) => {
    if (p.length < 6) return; const d = Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]);
    if (d >= Math.max(bw, bh) * k * .22) return;
    const base = strokeCol(i) || pal[i % 2 ? 1 : 0], fill = colors ? mix2(base, .35) : mix2(pal[i % pal.length], .6);
    path(p); g.closePath(); g.save(); g.clip();
    if (fillStyle === 'grad') { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, mix2(fill, .4)); gr.addColorStop(1, fill); g.fillStyle = gr; } else g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
    if (fillStyle === 'dots') { g.fillStyle = 'rgba(255,255,255,.6)'; const st = lw * 2.4; for (let y = 0; y < h; y += st) for (let x = (y / st % 2) * st / 2; x < w; x += st) { g.beginPath(); g.arc(x, y, lw * .4, 0, TAU); g.fill(); } }
    else if (fillStyle === 'stripes') { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = lw * .7; const st = lw * 2.2, a = R(-.6, .6); g.save(); g.translate(w / 2, h / 2); g.rotate(a); for (let x = -w - h; x < w + h; x += st) { g.beginPath(); g.moveTo(x, -w - h); g.lineTo(x, w + h); g.stroke(); } g.restore(); }
    g.restore();
  });
  P.forEach(p => { path(p); g.strokeStyle = OUT; g.lineWidth = lw + 1.6; g.stroke(); });
  // 线条花纹
  const seg = s * R(.18, .34);
  P.forEach((p, i) => {
    const own = strokeCol(i);
    let acc2 = 0, ci = i * 3 + Math.floor(Math.random() * 4);
    const L = lens[i] || 1; let run = 0;
    for (let j = 1; j < p.length; j++) {
      const d = Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]); acc2 += d; run += d;
      if (acc2 > seg) { acc2 = 0; ci++; }
      let c;
      if (own) c = own;
      else if (lineStyle === 'rainbow') c = pal[ci % pal.length];
      else if (lineStyle === 'stripe') c = pal[ci % 2 ? 1 : 0];
      else if (lineStyle === 'grad') c = lerpCol(pal[1], pal[2], run / L);
      else c = pal[0];
      g.beginPath(); g.moveTo(p[j - 1][0], p[j - 1][1]); g.lineTo(p[j][0], p[j][1]); g.strokeStyle = c; g.lineWidth = lw; g.stroke();
    }
    if (p.length === 1) { g.beginPath(); g.arc(p[0][0], p[0][1], lw / 2, 0, TAU); g.fillStyle = own || pal[ci % pal.length]; g.fill(); }
    if (lineStyle === 'dots' && !own) { g.fillStyle = pal[3] || '#ffffff'; let a = 0; for (let j = 1; j < p.length; j++) { a += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]); if (a > lw * 1.6) { a = 0; g.beginPath(); g.arc(p[j][0], p[j][1], lw * .22, 0, TAU); g.fill(); } } }
  });
  P.forEach(p => { g.save(); g.translate(-lw * .18, -lw * .18); path(p); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = lw * .28; g.stroke(); g.restore(); });
  // 亮片
  if (Math.random() < .5) {
    g.fillStyle = 'rgba(255,255,255,.95)';
    for (let n = 0; n < 3; n++) { const p = P[Math.floor(Math.random() * P.length)], q = p[Math.floor(Math.random() * p.length)]; const r = lw * R(.5, .8); g.save(); g.translate(q[0], q[1]); g.beginPath(); for (let t = 0; t < 8; t++) { const a = t * Math.PI / 4, rr2 = t % 2 ? r * .3 : r; g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } g.fill(); g.restore(); }
  }
  if (withEyes) {
    const ex = w / 2 + R(-.08, .08) * bw * k, ey = pad + bh * k * R(.25, .38), r = Math.max(5, s * R(.045, .07)), style = Math.floor(Math.random() * 3), gap = r * R(1.1, 1.5);
    for (const dx of [-gap, gap]) {
      if (style === 2) { g.beginPath(); g.arc(ex + dx, ey + r * .3, r * .8, Math.PI * 1.15, Math.PI * 1.85); g.lineWidth = r * .45; g.strokeStyle = INK; g.stroke(); continue; }
      g.beginPath(); g.arc(ex + dx, ey, r, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.arc(ex + dx + r * .2, ey + r * .15, r * (style ? .62 : .5), 0, TAU); g.fillStyle = INK; g.fill();
      if (style === 1) { g.beginPath(); g.arc(ex + dx + r * .38, ey - r * .1, r * .18, 0, TAU); g.fillStyle = '#fff'; g.fill(); }
    }
    if (Math.random() < .6) { g.fillStyle = 'rgba(255,111,145,.45)'; for (const dx of [-gap * 1.9, gap * 1.9]) { g.beginPath(); g.ellipse(ex + dx, ey + r * 1.3, r * .7, r * .42, 0, 0, TAU); g.fill(); } }
  }
  return { cv, w, h, pad };
}
// 和白色混合（支持 hsl() 和 #hex）
function mix2(c, t) { g2.fillStyle = c; return mix(g2.fillStyle.startsWith('#') ? g2.fillStyle : rgb2hex(g2.fillStyle), '#ffffff', t); }
function lerpCol(a, b, t) { g2.fillStyle = a; const A = toHex(g2.fillStyle); g2.fillStyle = b; return mix(A, toHex(g2.fillStyle), Math.max(0, Math.min(1, t))); }
const toHex = c => c.startsWith('#') ? c : rgb2hex(c);
function rgb2hex(c) { const m = c.match(/[\d.]+/g).map(Number); return '#' + m.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); }
const g2 = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;

// 粒子形状
export function shape(g, sh, s) {
  if (sh === 'note' || sh === 'z') { g.font = `${s * 2.6}px DoodleKL, "ZCOOL KuaiLe", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sh === 'z' ? 'z' : '♪', 0, 0); return; }
  g.beginPath();
  if (sh === 'star') { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? s * .45 : s; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); }
  else if (sh === 'heart') { g.moveTo(0, s * .7); g.bezierCurveTo(-s * 1.3, -s * .2, -s * .5, -s * 1.1, 0, -s * .35); g.bezierCurveTo(s * .5, -s * 1.1, s * 1.3, -s * .2, 0, s * .7); }
  else if (sh === 'tri') { g.moveTo(0, -s); g.lineTo(s * .9, s * .6); g.lineTo(-s * .9, s * .6); g.closePath(); }
  else if (sh === 'sq') g.rect(-s * .6, -s * .6, s * 1.2, s * 1.2);
  else g.arc(0, 0, s * .7, 0, TAU);
  g.fill();
}

/* ---------- 圣诞礼物包 ---------- */
function star5(g, x, y, R, r = R * .45, rot = 0) {
  g.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + rot + k * Math.PI / 5, d = k % 2 ? r : R; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.closePath();
}
// 粗线条描边：先深色粗线，再彩色细线（四肢、拐杖糖、麋鹿角）
function limb(g, pts, col, w, lw = LW) {
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = OUT; g.lineWidth = w + OW; g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke();
}
function bow(g, x, y, s, col) {
  for (const d of [-1, 1]) { g.beginPath(); g.ellipse(x + d * s * .55, y, s * .55, s * .32, d * .45, 0, TAU); ol(g, col, .022); }
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + d * s * .45, y + s * .8); g.lineTo(x + d * s * .15, y + s * .7); g.closePath(); ol(g, col, .02); }
  circ(g, x, y, s * .2); ol(g, mix(col, INK, .15), .02);
}
function holly(g, x, y, s) {
  for (const d of [-1, 1]) { g.beginPath(); g.ellipse(x + d * s * .55, y, s * .6, s * .26, d * -.35, 0, TAU); ol(g, '#2fae5f', .02); }
  for (const [dx, dy] of [[-.15, .12], [.15, .12], [0, -.06]]) { circ(g, x + dx * s * 2, y + dy * s * 2, s * .2); ol(g, '#ff3b4f', .018); }
}
const XMAS_GLOW = ['#ffd84d', '#ff6b8b', '#7fd4ff', '#9ee6b8', '#ffb35a'];

Object.assign(CRAFT, {
  xmastree(g, o, T) {
    // 礼物堆
    rr(g, -.42, -.13, .17, .13, .02); ol(g, '#ff4f6d'); g.fillStyle = '#ffd84d'; g.fillRect(-.345, -.13, .025, .13);
    rr(g, .24, -.16, .19, .16, .02); ol(g, '#4a8bff'); g.fillStyle = '#ffffff'; g.fillRect(.32, -.16, .03, .16);
    rr(g, -.07, -.2, .14, .2, .02); ol(g, '#9a6a3f');
    const tiers = [[-.16, .44, .34], [-.4, .36, .32], [-.62, .27, .28]];
    tiers.forEach(([y, w, h], ti) => {
      g.beginPath(); g.moveTo(0, y - h); g.lineTo(w, y);
      for (let k = 0; k < 5; k++) { const x0 = w - k * (2 * w / 5), x1 = x0 - 2 * w / 5; g.quadraticCurveTo((x0 + x1) / 2, y + .07, x1, y); }
      g.closePath(); ol(g, ['#22a057', '#2bb565', '#36c46f'][ti]);
      g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(0, y - h); g.lineTo(-w, y + .08); g.lineTo(-w * .2, y + .08); g.closePath(); g.fill(); g.restore();
      // 金色彩带
      g.beginPath(); g.moveTo(-w * .78, y - h * .38); g.quadraticCurveTo(0, y - h * .02, w * .7, y - h * .5);
      g.setLineDash([.001, .028]); g.lineCap = 'round'; g.strokeStyle = '#ffd84d'; g.lineWidth = .028; g.stroke(); g.setLineDash([]);
    });
    // 彩灯 + 挂球（跟着节拍闪）
    const lights = [[-.3, -.22], [-.12, -.18], [.1, -.21], [.3, -.25], [-.22, -.46], [0, -.44], [.2, -.47], [-.12, -.66], [.1, -.68], [0, -.8]];
    lights.forEach(([x, y], i) => {
      const on = (Math.sin(T * 3 + i * 1.7) + 1) / 2 * .6 + .4 + o.bump * .4, c = XMAS_GLOW[i % 5];
      g.fillStyle = c; g.globalAlpha = .35 * on; circ(g, x, y, .055); g.fill(); g.globalAlpha = 1;
      circ(g, x, y, .026); ol(g, c, .015);
    });
    for (const [x, y, c] of [[-.2, -.3, '#ff3b4f'], [.24, -.33, '#ffd84d'], [-.08, -.56, '#4a8bff'], [.16, -.58, '#ff3b4f'], [-.3, -.17, '#9b6bff']]) {
      rr(g, x - .015, y - .06, .03, .02, .005); ol(g, '#d9d2c5', .012);
      circ(g, x, y, .045); ol(g, c, .02); g.fillStyle = 'rgba(255,255,255,.7)'; circ(g, x - .015, y - .015, .013); g.fill();
    }
    eyes(g, -.065, .065, -.33, .03, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.27, .04); cheeks(g, -.13, .13, -.29, .035);
    // 顶上的星星
    const sy = -.93, glow = .6 + .4 * Math.sin(T * 2.4) + o.bump * .5;
    g.save(); g.fillStyle = 'rgba(255,216,77,.35)'; g.globalAlpha = Math.min(1, glow * .7); circ(g, 0, sy, .15); g.fill(); g.restore();
    star5(g, 0, sy, .11, .05, Math.sin(T * 1.3) * .12); ol(g, '#ffd84d', .025);
  },
  reindeer(g, o, T) {
    const fur = '#b9814f', light = '#f2d2a6', dark = '#7a4f2a', walk = o.moving ? o.life * 10 : 0;
    // 尾巴
    g.beginPath(); g.ellipse(-.33, -.5, .06, .045, -.6, 0, TAU); ol(g, light, .022);
    [[-.22, 0], [-.1, Math.PI], [.12, Math.PI], [.24, 0]].forEach(([x, ph], i) => {
      const sw = Math.sin(walk + ph) * .06, back = i === 1 || i === 2;
      limb(g, [[x, -.36], [x + sw * .4, -.18], [x + sw, -.04]], back ? mix(fur, INK, .15) : fur, .065);
      rr(g, x + sw - .04, -.06, .08, .06, .02); ol(g, '#4a3a33', .02);
    });
    g.beginPath(); g.ellipse(0, -.43, .31, .16, 0, 0, TAU); ol(g, fur);
    g.beginPath(); g.ellipse(.02, -.37, .2, .07, 0, 0, TAU); g.fillStyle = light; g.fill();
    // 脖子 + 红围巾 + 铃铛
    g.beginPath(); g.moveTo(.16, -.5); g.lineTo(.24, -.72); g.lineTo(.36, -.7); g.lineTo(.3, -.46); g.closePath(); ol(g, fur);
    g.beginPath(); g.moveTo(.17, -.56); g.quadraticCurveTo(.27, -.5, .34, -.58); g.lineTo(.33, -.63); g.quadraticCurveTo(.26, -.56, .19, -.61); g.closePath(); ol(g, '#ff3b4f', .02);
    circ(g, .27, -.53, .035); ol(g, '#ffd84d', .018);
    // 鹿角
    const ant = (s) => { limb(g, [[.3 + s * .04, -.82], [.26 + s * .1, -.98], [.2 + s * .14, -1.06]], dark, .03); limb(g, [[.27 + s * .08, -.93], [.38 + s * .1, -.99]], dark, .028); limb(g, [[.24 + s * .12, -1.0], [.17 + s * .1, -1.05]], dark, .024); };
    ant(-1); ant(1);
    // 头
    g.beginPath(); g.ellipse(.22, -.77, .045, .09, -.9, 0, TAU); ol(g, fur, .022);
    circ(g, .33, -.78, .13); ol(g, fur);
    g.beginPath(); g.ellipse(.45, -.73, .11, .08, .15, 0, TAU); ol(g, light);
    const nose = .7 + .3 * Math.sin(T * 5) + o.bump * .3;
    g.save(); g.globalAlpha = .4 * nose; g.fillStyle = '#ff5b5b'; circ(g, .55, -.75, .08); g.fill(); g.restore();
    circ(g, .55, -.75, .045); ol(g, '#ff3b4f', .02); g.fillStyle = 'rgba(255,255,255,.7)'; circ(g, .54, -.765, .012); g.fill();
    eyes(g, .32, .4, -.81, .024, blinkAt(T, o.seed) || o.sleep); cheeks(g, .3, .43, -.74, .025);
    g.beginPath(); g.arc(.47, -.69, .03, .3, Math.PI * .8); g.lineWidth = .014; g.strokeStyle = INK; g.stroke();
  },
  jinglebell(g, o, T) {
    const sw = Math.sin(T * 4 + o.seed) * (.12 + o.bump * .25);
    g.save(); g.translate(0, -.7); g.rotate(sw); g.translate(0, .7);
    const bell = (x, y, s, r) => {
      g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s);
      g.beginPath(); g.moveTo(-.2, 0); g.quadraticCurveTo(-.22, -.18, -.14, -.3); g.quadraticCurveTo(0, -.42, .14, -.3); g.quadraticCurveTo(.22, -.18, .2, 0); g.quadraticCurveTo(.25, .03, .26, .06); g.lineTo(-.26, .06); g.quadraticCurveTo(-.25, .03, -.2, 0); g.closePath(); ol(g, '#ffcf3a');
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-.09, -.2, .035, .09, .3, 0, TAU); g.fill();
      rr(g, -.27, .02, .54, .06, .03); ol(g, '#f5a400', .02);
      circ(g, 0, .12, .06); ol(g, '#c98a1a', .02);
      eyes(g, -.07, .07, -.14, .028, blinkAt(T, o.seed + x) || o.sleep); smile(g, 0, -.07, .04);
      g.restore();
    };
    limb(g, [[-.13, -.42], [-.05, -.72]], '#ff3b4f', .025); limb(g, [[.15, -.4], [.05, -.72]], '#ff3b4f', .025);
    bell(-.17, -.08, 1, .18); bell(.17, -.06, 1, -.18);
    holly(g, 0, -.74, .1); bow(g, 0, -.74, .13, '#ff3b4f');
    g.restore();
  },
  santa(g, o, T) {
    const walk = o.moving ? o.life * 9 : 0, wave = Math.sin(T * 5) * .35;
    // 腿 + 靴子
    for (const [x, ph] of [[-.1, 0], [.1, Math.PI]]) {
      const lift = Math.max(0, Math.sin(walk + ph)) * .05;
      rr(g, x - .055, -.24 - lift, .11, .2, .03); ol(g, '#e8323f');
      rr(g, x - .08, -.07 - lift, .16, .08, [.04, .04, .02, .02]); ol(g, '#2a2531');
    }
    // 手臂（一只挥手）
    limb(g, [[-.22, -.52], [-.34, -.38]], '#e8323f', .09);
    circ(g, -.36, -.35, .055); ol(g, '#2a2531', .02);
    g.save(); g.translate(.22, -.54); g.rotate(-1.9 + wave); limb(g, [[0, 0], [.17, 0]], '#e8323f', .09); circ(g, .2, 0, .055); ol(g, '#2a2531', .02); g.restore();
    // 身体
    g.beginPath(); g.moveTo(-.2, -.6); g.quadraticCurveTo(-.3, -.35, -.25, -.2); g.quadraticCurveTo(0, -.15, .25, -.2); g.quadraticCurveTo(.3, -.35, .2, -.6); g.closePath(); ol(g, '#e8323f');
    rr(g, -.27, -.25, .54, .07, .035); ol(g, '#ffffff', .02);
    rr(g, -.24, -.41, .48, .06, .01); ol(g, '#2a2531', .02); rr(g, -.05, -.425, .1, .09, .015); ol(g, '#ffd84d', .02); g.fillStyle = '#2a2531'; g.fillRect(-.02, -.4, .04, .04);
    g.fillStyle = '#ffffff'; for (const y of [-.53, -.47]) { circ(g, 0, y, .016); g.fill(); }
    // 头：脸、胡子、帽子
    circ(g, 0, -.74, .15); ol(g, '#ffd9bf');
    blob(g, [[-.12, -.66, .07], [.12, -.66, .07], [-.07, -.6, .08], [.07, -.6, .08], [0, -.56, .08]], '#ffffff', .025);
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * .055, -.68, .065, .03, d * .3, 0, TAU); ol(g, '#ffffff', .018); }
    circ(g, 0, -.71, .03); ol(g, '#ff8a8a', .015);
    eyes(g, -.055, .055, -.77, .024, blinkAt(T, o.seed) || o.sleep); cheeks(g, -.1, .1, -.72, .025);
    const flop = Math.sin(T * 3) * .04;
    g.beginPath(); g.moveTo(-.15, -.84); g.quadraticCurveTo(-.06, -1.06, .12 + flop, -1.02); g.quadraticCurveTo(.2 + flop, -.98, .15, -.84); g.closePath(); ol(g, '#e8323f');
    circ(g, .17 + flop, -1.0, .05); ol(g, '#ffffff', .02);
    rr(g, -.18, -.88, .36, .07, .035); ol(g, '#ffffff', .022);
  },
  gift(g, o, T) {
    const [box, rib] = pickS([['#ff3b4f', '#ffd84d'], ['#2fae5f', '#ff3b4f'], ['#4a8bff', '#ffffff'], ['#9b6bff', '#ffd84d'], ['#ffcf3a', '#ff4f8b']], o);
    rr(g, -.3, -.48, .6, .48, .04); ol(g, box);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-.27, -.45, .1, .42);
    g.fillStyle = rib; g.fillRect(-.045, -.48, .09, .48); g.strokeStyle = OUT; g.lineWidth = .01; g.strokeRect(-.045, -.48, .09, .48);
    const lid = Math.max(0, o.bump) * .05;
    rr(g, -.35, -.6 - lid, .7, .14, .04); ol(g, mix(box, '#ffffff', .12));
    g.fillStyle = rib; g.fillRect(-.045, -.6 - lid, .09, .14); g.strokeStyle = OUT; g.strokeRect(-.045, -.6 - lid, .09, .14);
    bow(g, 0, -.63 - lid, .14, rib);
    eyes(g, -.12, .12, -.28, .032, blinkAt(T, o.seed) || o.sleep); smile(g, -.12, -.18, .035); smile(g, .12, -.18, .0001);
    g.beginPath(); g.arc(.12, -.2, .03, .2, Math.PI - .2); g.lineWidth = .02; g.strokeStyle = INK; g.stroke();
    cheeks(g, -.2, .2, -.22, .03);
  },
  gingerbread(g, o, T) {
    const cookie = '#c9783a', walk = o.moving ? o.life * 9 : 0, a = Math.sin(walk) * .1;
    const body = [[[-.12, -.22], [-.2 - a * .5, -.03]], [[.12, -.22], [.2 + a * .5, -.03]], [[-.13, -.5], [-.32, -.4 - a]], [[.13, -.5], [.32, -.4 + a]], [[0, -.55], [0, -.25]]];
    g.lineCap = 'round';
    g.strokeStyle = OUT; g.lineWidth = .17 + OW; for (const [p, q] of body) { g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
    circ(g, 0, -.72, .17 + OW / 2); g.fillStyle = OUT; g.fill();
    g.beginPath(); g.ellipse(0, -.38, .16 + OW / 2, .2 + OW / 2, 0, 0, TAU); g.fill();
    g.strokeStyle = cookie; g.lineWidth = .17; for (const [p, q] of body) { g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }
    circ(g, 0, -.72, .17); g.fillStyle = cookie; g.fill();
    g.beginPath(); g.ellipse(0, -.38, .16, .2, 0, 0, TAU); g.fill();
    // 糖霜
    g.strokeStyle = '#ffffff'; g.lineWidth = .022;
    const zig = (x, y, w, h) => { g.beginPath(); for (let k = 0; k <= 4; k++) g.lineTo(x - w / 2 + k * w / 4, y + (k % 2 ? h : -h)); g.stroke(); };
    zig(-.27, -.42 - a * .7, .09, .02); zig(.27, -.42 + a * .7, .09, .02); zig(-.18 - a * .4, -.08, .1, .02); zig(.18 + a * .4, -.08, .1, .02);
    for (const [y, c] of [[-.47, '#ff3b4f'], [-.37, '#2fae5f'], [-.27, '#4a8bff']]) { circ(g, 0, y, .03); ol(g, c, .015); }
    eyes(g, -.06, .06, -.75, .028, blinkAt(T, o.seed) || o.sleep);
    g.beginPath(); g.arc(0, -.7, .07, .25, Math.PI - .25); g.strokeStyle = '#ffffff'; g.lineWidth = .025; g.stroke();
    cheeks(g, -.11, .11, -.69, .03);
    rr(g, -.09, -.58, .18, .04, .02); ol(g, '#ff3b4f', .015);
  },
  candycane(g, o, T) {
    const path = () => { g.beginPath(); g.moveTo(-.02, -.02); g.lineTo(-.02, -.68); g.arc(.13, -.68, .15, Math.PI, 0); g.lineTo(.28, -.58); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    path(); g.strokeStyle = OUT; g.lineWidth = .16 + OW; g.stroke();
    path(); g.strokeStyle = '#ffffff'; g.lineWidth = .16; g.stroke();
    path(); g.setLineDash([.06, .06]); g.lineDashOffset = -T * .05; g.strokeStyle = '#ff3b4f'; g.lineWidth = .16; g.lineCap = 'butt'; g.stroke(); g.setLineDash([]);
    path(); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = .04; g.lineCap = 'round'; g.translate(-.035, 0); g.stroke(); g.translate(.035, 0);
    bow(g, -.02, -.5, .1, '#2fae5f'); holly(g, -.02, -.44, .055);
    eyes(g, -.08, .04, -.66, .022, blinkAt(T, o.seed) || o.sleep);
  },
  stocking(g, o, T) {
    const sw = Math.sin(T * 2 + o.seed) * .04;
    g.save(); g.rotate(sw);
    // 冒出来的小礼物
    limb(g, [[.06, -.78], [.06, -.98], [.14, -1.02]], '#ffffff', .05); g.beginPath(); g.moveTo(.06, -.82); g.lineTo(.06, -.98); g.setLineDash([.03, .03]); g.strokeStyle = '#ff3b4f'; g.lineWidth = .05; g.stroke(); g.setLineDash([]);
    rr(g, -.16, -.92, .16, .16, .02); ol(g, '#4a8bff', .022); g.fillStyle = '#ffd84d'; g.fillRect(-.09, -.92, .03, .16);
    g.beginPath(); g.moveTo(-.18, -.78); g.lineTo(-.18, -.3); g.quadraticCurveTo(-.18, -.05, .05, -.04); g.lineTo(.3, -.04); g.quadraticCurveTo(.44, -.06, .42, -.2); g.quadraticCurveTo(.4, -.3, .2, -.32); g.lineTo(.18, -.78); g.closePath(); ol(g, '#e8323f');
    g.save(); g.clip();
    g.beginPath(); g.ellipse(.34, -.15, .14, .14, 0, 0, TAU); g.fillStyle = '#2fae5f'; g.fill();
    g.beginPath(); g.ellipse(-.12, -.12, .14, .14, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y] of [[-.06, -.6], [.08, -.5], [-.1, -.42], [.05, -.36], [.2, -.2]]) { star5(g, x, y, .03); g.fill(); }
    g.restore();
    g.beginPath(); g.moveTo(-.18, -.78); g.lineTo(-.18, -.3); g.quadraticCurveTo(-.18, -.05, .05, -.04); g.lineTo(.3, -.04); g.quadraticCurveTo(.44, -.06, .42, -.2); g.quadraticCurveTo(.4, -.3, .2, -.32); g.lineTo(.18, -.78); g.closePath(); g.lineWidth = LW * OUTK; g.strokeStyle = OUT; g.stroke();
    blob(g, [[-.17, -.8, .07], [-.06, -.82, .075], [.06, -.82, .075], [.17, -.8, .07]], '#ffffff', .025);
    eyes(g, -.06, .06, -.58, .026, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.52, .035); cheeks(g, -.11, .11, -.54, .028);
    g.restore();
  },
  sleigh(g, o, T) {
    const bob = Math.sin(T * 3) * .015, run = T * 12;
    // 拉雪橇的小麋鹿
    g.save(); g.translate(.62, -.38 + Math.sin(T * 3 + 1) * .03);
    [[-.08, 0], [.08, Math.PI]].forEach(([x, ph]) => limb(g, [[x, -.02], [x + Math.sin(run + ph) * .06, .14]], '#a8713f', .04));
    g.beginPath(); g.ellipse(0, -.04, .15, .08, -.1, 0, TAU); ol(g, '#b9814f', .025);
    limb(g, [[.12, -.2], [.1, -.32], [.06, -.36]], '#7a4f2a', .02); limb(g, [[.15, -.2], [.18, -.33], [.24, -.35]], '#7a4f2a', .02);
    circ(g, .15, -.14, .075); ol(g, '#b9814f', .025);
    g.beginPath(); g.ellipse(.22, -.11, .05, .035, 0, 0, TAU); ol(g, '#f2d2a6', .02);
    g.save(); g.globalAlpha = .45 + .3 * Math.sin(T * 6); g.fillStyle = '#ff5b5b'; circ(g, .27, -.12, .05); g.fill(); g.restore();
    circ(g, .27, -.12, .025); ol(g, '#ff3b4f', .012);
    circ(g, .15, -.16, .012); g.fillStyle = INK; g.fill();
    g.restore();
    g.beginPath(); g.moveTo(.3, -.36); g.quadraticCurveTo(.45, -.42, .55, -.4); g.strokeStyle = '#8a5a2a'; g.lineWidth = .018; g.stroke();
    g.translate(0, bob);
    // 礼物袋
    blob(g, [[-.32, -.56, .13], [-.2, -.62, .12], [-.28, -.7, .1]], '#c9783a', .025);
    rr(g, -.36, -.82, .12, .12, .015); ol(g, '#2fae5f', .02); rr(g, -.22, -.8, .1, .1, .015); ol(g, '#4a8bff', .02);
    // 圣诞老人
    circ(g, .02, -.66, .1); ol(g, '#ffd9bf', .025);
    blob(g, [[-.03, -.59, .05], [.07, -.59, .05], [.02, -.55, .055]], '#ffffff', .02);
    eyes(g, -.01, .06, -.68, .016, false); circ(g, .03, -.63, .02); ol(g, '#ff8a8a', .01);
    g.beginPath(); g.moveTo(-.09, -.72); g.quadraticCurveTo(-.02, -.88, .12, -.82); g.lineTo(.11, -.72); g.closePath(); ol(g, '#e8323f', .025);
    circ(g, .14, -.82, .035); ol(g, '#ffffff', .015); rr(g, -.1, -.76, .22, .05, .025); ol(g, '#ffffff', .018);
    g.save(); g.translate(.1, -.52); g.rotate(-1.2 + Math.sin(T * 6) * .4); limb(g, [[0, 0], [.14, 0]], '#e8323f', .05); circ(g, .16, 0, .035); ol(g, INK, .015); g.restore();
    // 雪橇车身
    g.beginPath(); g.moveTo(-.46, -.52); g.quadraticCurveTo(-.5, -.24, -.3, -.2); g.lineTo(.2, -.2); g.quadraticCurveTo(.36, -.22, .38, -.4); g.quadraticCurveTo(.3, -.36, .22, -.42); g.lineTo(-.3, -.42); g.quadraticCurveTo(-.36, -.5, -.46, -.52); g.closePath(); ol(g, '#e8323f');
    g.beginPath(); g.moveTo(-.4, -.3); g.quadraticCurveTo(-.1, -.27, .3, -.3); g.strokeStyle = '#ffd84d'; g.lineWidth = .025; g.stroke();
    g.fillStyle = '#ffd84d'; for (const x of [-.28, -.08, .12]) { star5(g, x, -.32, .028); g.fill(); }
    // 滑板（卷头）
    g.beginPath(); g.moveTo(-.34, -.2); g.lineTo(-.36, -.08); g.moveTo(.18, -.2); g.lineTo(.18, -.08);
    g.moveTo(-.5, -.08); g.lineTo(.36, -.08); g.quadraticCurveTo(.5, -.08, .48, -.18); g.quadraticCurveTo(.46, -.24, .4, -.2);
    g.strokeStyle = OUT; g.lineWidth = .03 + OW; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#ffcf3a'; g.lineWidth = .03; g.stroke();
  },
  snowflake(g, o, T) {
    g.translate(0, -.5); g.rotate(T * .4 + o.seed);
    const arm = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -.42); for (const [y, l] of [[-.18, .1], [-.3, .08]]) { g.moveTo(0, y); g.lineTo(-l, y - l); g.moveTo(0, y); g.lineTo(l, y - l); } };
    for (const [w, c] of [[.085, INK], [.045, '#dff3ff']]) {
      g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let k = 0; k < 6; k++) { g.save(); g.rotate(k * TAU / 6); arm(); g.stroke(); g.restore(); }
    }
    g.rotate(-(T * .4 + o.seed));
    circ(g, 0, 0, .14); ol(g, '#bfe6ff');
    eyes(g, -.05, .05, -.02, .022, blinkAt(T, o.seed) || o.sleep); smile(g, 0, .04, .03); cheeks(g, -.08, .08, .03, .022);
  },
});

/* ---------- 圣诞素材图：Microsoft Fluent Emoji（MIT，见 assets/xmas/LICENSE.txt） ----------
   SVG 载入后先画成 320px 位图缓存；没载入完之前用上面手画的版本顶着。
   素材本身是静态的，动作靠摇摆、弹跳、翻转和自己画的四肢/眼睛补上。 */
const XIMG = {};
if (typeof document !== 'undefined') for (const n of ['tree', 'santa', 'deer', 'bell', 'gift', 'snowman', 'snowflake', 'sled']) {
  const im = new Image();
  im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 320; c.getContext('2d').drawImage(im, 0, 0, 320, 320); XIMG[n] = c; };
  im.src = new URL(`../assets/xmas/${n}.svg`, import.meta.url).href;
}
const pic = (g, n, x, y, w, h = w, flip = false) => {
  const c = XIMG[n]; if (!c) return false;
  if (flip) { g.save(); g.translate(x + w / 2, 0); g.scale(-1, 1); g.drawImage(c, -w / 2, y, w, h); g.restore(); } else g.drawImage(c, x, y, w, h);
  return true;
};
const glow = (g, x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.globalAlpha = a; g.fillStyle = gr; circ(g, x, y, r); g.fill(); g.restore(); };
const HAND = { xmastree: CRAFT.xmastree, santa: CRAFT.santa, reindeer: CRAFT.reindeer, jinglebell: CRAFT.jinglebell, gift: CRAFT.gift, snowman: CRAFT.snowman, snowflake: CRAFT.snowflake, sleigh: CRAFT.sleigh };

Object.assign(CRAFT, {
  xmastree(g, o, T) {
    if (!XIMG.tree) return HAND.xmastree(g, o, T);
    pic(g, 'tree', -.55, -1.08, 1.1);
    // 彩灯跟着节拍闪
    [[-.17, -.33], [.2, -.4], [-.05, -.58], [.12, -.7], [-.22, -.18], [.26, -.2]].forEach(([x, y], i) => glow(g, x, y, .08, XMAS_GLOW[i % 5], (.15 + .3 * (Math.sin(T * 3 + i * 1.9) + 1) / 2) + o.bump * .3));
    glow(g, 0, -.98, .17, '#ffe27a', .45 + .3 * Math.sin(T * 2.4) + o.bump * .4);
    eyes(g, -.07, .07, -.4, .028, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.34, .035); cheeks(g, -.13, .13, -.36, .03);
  },
  santa(g, o, T) {
    if (!XIMG.santa) return HAND.santa(g, o, T);
    const walk = o.moving ? o.life * 9 : 0, wave = Math.sin(T * 5) * .35;
    for (const [x, ph] of [[-.1, 0], [.1, Math.PI]]) {
      const lift = Math.max(0, Math.sin(walk + ph)) * .05;
      rr(g, x - .055, -.24 - lift, .11, .2, .03); ol(g, '#e8323f');
      rr(g, x - .08, -.07 - lift, .16, .08, [.04, .04, .02, .02]); ol(g, '#3a3340');
    }
    limb(g, [[-.2, -.52], [-.33, -.36]], '#e8323f', .09); circ(g, -.35, -.33, .055); ol(g, '#3a3340', .02);
    g.save(); g.translate(.2, -.54); g.rotate(-1.9 + wave); limb(g, [[0, 0], [.17, 0]], '#e8323f', .09); circ(g, .2, 0, .055); ol(g, '#3a3340', .02); g.restore();
    g.beginPath(); g.moveTo(-.2, -.6); g.quadraticCurveTo(-.3, -.35, -.25, -.2); g.quadraticCurveTo(0, -.15, .25, -.2); g.quadraticCurveTo(.3, -.35, .2, -.6); g.closePath(); ol(g, '#e8323f');
    rr(g, -.27, -.25, .54, .07, .035); ol(g, '#ffffff', .02);
    rr(g, -.24, -.41, .48, .06, .01); ol(g, '#3a3340', .02); rr(g, -.05, -.425, .1, .09, .015); ol(g, '#ffd84d', .02);
    const nod = Math.sin(T * 3 + o.seed) * .04;
    g.save(); g.translate(0, -.62); g.rotate(nod); pic(g, 'santa', -.27, -.5, .54); g.restore();
  },
  reindeer(g, o, T) {
    if (!XIMG.deer) return HAND.reindeer(g, o, T);
    const tilt = o.moving ? Math.sin(o.life * 10) * .05 : Math.sin(T * 1.5 + o.seed) * .02;
    g.save(); g.translate(0, -.05); g.rotate(tilt); g.translate(0, .05);
    pic(g, 'deer', -.56, -1.08, 1.12, 1.12, true);
    g.restore();
    // 脖子上的红围巾小铃铛
    g.save(); g.rotate(tilt); circ(g, .2, -.62, .045); ol(g, '#ffd84d', .02); g.restore();
  },
  jinglebell(g, o, T) {
    if (!XIMG.bell) return HAND.jinglebell(g, o, T);
    const sw = Math.sin(T * 4 + o.seed) * (.12 + o.bump * .25);
    g.save(); g.translate(0, -.72); g.rotate(sw); g.translate(0, .72);
    limb(g, [[-.13, -.42], [-.05, -.72]], '#e8323f', .025); limb(g, [[.15, -.4], [.05, -.72]], '#e8323f', .025);
    for (const [x, r] of [[-.17, .2], [.17, -.2]]) {
      g.save(); g.translate(x, -.24); g.rotate(r); pic(g, 'bell', -.26, -.26, .52);
      eyes(g, -.06, .06, -.02, .028, blinkAt(T, o.seed + x) || o.sleep); smile(g, 0, .05, .035); g.restore();
    }
    holly(g, 0, -.74, .1); bow(g, 0, -.74, .13, '#e8323f');
    g.restore();
  },
  gift(g, o, T) {
    if (!XIMG.gift) return HAND.gift(g, o, T);
    const hop = Math.sin(T * 6 + o.seed) * .015;
    pic(g, 'gift', -.5, -1 + hop, 1);
    eyes(g, -.2, .2, -.36, .035, blinkAt(T, o.seed) || o.sleep); smile(g, -.2, -.26, .035); smile(g, .2, -.26, .035); cheeks(g, -.3, .3, -.3, .035);
  },
  snowman(g, o, T) {
    if (!XIMG.snowman) return HAND.snowman(g, o, T);
    const sw = o.moving ? Math.sin(o.life * 8) * .06 : Math.sin(T * 1.6 + o.seed) * .03;
    g.save(); g.rotate(sw); pic(g, 'snowman', -.55, -1.08, 1.1); g.restore();
  },
  snowflake(g, o, T) {
    if (!XIMG.snowflake) return HAND.snowflake(g, o, T);
    g.save(); g.translate(0, -.5); g.rotate(T * .4 + o.seed); pic(g, 'snowflake', -.5, -.5, 1); g.restore();
    circ(g, 0, -.5, .11); g.fillStyle = '#e8f7ff'; g.fill();
    eyes(g, -.04, .04, -.51, .02, blinkAt(T, o.seed) || o.sleep); smile(g, 0, -.46, .025);
  },
  sleigh(g, o, T) {
    if (!XIMG.sled || !XIMG.deer || !XIMG.santa) return HAND.sleigh(g, o, T);
    const bob = Math.sin(T * 3) * .015;
    // 前面拉车的麋鹿（一跳一跳）
    g.save(); g.translate(.48, -.2 + Math.sin(T * 6) * .03); g.rotate(Math.sin(T * 6) * .06); pic(g, 'deer', -.24, -.48, .48, .48, true); g.restore();
    g.beginPath(); g.moveTo(.18, -.36); g.quadraticCurveTo(.32, -.42, .42, -.42); g.strokeStyle = '#8a5a2a'; g.lineWidth = .016; g.stroke();
    g.translate(0, bob);
    // 礼物袋 + 圣诞老人坐在雪橇上
    blob(g, [[-.38, -.5, .12], [-.27, -.56, .11], [-.33, -.64, .09]], '#c9783a');
    pic(g, 'gift', -.46, -.82, .2); 
    g.save(); g.translate(-.06, -.5); g.rotate(Math.sin(T * 4) * .05); pic(g, 'santa', -.19, -.36, .38); g.restore();
    pic(g, 'sled', -.55, -.72, .8, .8, true);
  },
});

/* ---------- 数字 1-9：胖乎乎的彩色数字小人，有眼睛、小手小脚 ---------- */
const NUM_COL = ['#ff5b5b', '#ff5b5b', '#ff9a3c', '#f5b400', '#33c07a', '#10afc4', '#4a8bff', '#9b6bff', '#ff4f8b', '#ff6a2b'];
const NUM_FONT = '"ZCOOL KuaiLe","Arial Rounded MT Bold","Microsoft YaHei",sans-serif';
const NUM_EYE = { 1: [.04, -.78], 2: [0, -.74], 3: [0, -.75], 4: [.05, -.5], 5: [.02, -.45], 6: [.0, -.3], 7: [-.02, -.8], 8: [0, -.72], 9: [0, -.68] };
CRAFT.number = function (g, o, T) {
  const d = +o.label.slice(-1), col = NUM_COL[d], walk = o.moving ? o.life * 9 : 0, wave = Math.sin(T * 4 + o.seed) * .4;
  // 小脚
  for (const [x, ph] of [[-.1, 0], [.1, Math.PI]]) {
    const lift = Math.max(0, Math.sin(walk + ph)) * .05;
    limb(g, [[x, -.2], [x, -.06 - lift]], mix(col, INK, .25), .05);
    g.beginPath(); g.ellipse(x + .03, -.04 - lift, .07, .04, 0, 0, TAU); ol(g, mix(col, INK, .35), .02);
  }
  // 小手（一只挥手）
  limb(g, [[-.22, -.5], [-.36, -.4]], mix(col, INK, .25), .04);
  g.save(); g.translate(.22, -.52); g.rotate(-1.6 + wave); limb(g, [[0, 0], [.15, 0]], mix(col, INK, .25), .04); g.restore();
  // 数字本身：渐变填色 + 细描边 + 高光
  g.save(); g.translate(0, -.16); g.scale(.01, .01);
  g.font = `120px ${NUM_FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const gr = g.createLinearGradient(0, -90, 0, 0); gr.addColorStop(0, mix(col, '#ffffff', .35)); gr.addColorStop(1, col);
  // 用同色粗描边把字“吹胖”，外面再一圈很细的浅描边
  g.lineWidth = 19; g.strokeStyle = OUT; g.strokeText(String(d), 0, 0);
  g.lineWidth = 16; g.strokeStyle = gr; g.strokeText(String(d), 0, 0);
  g.fillStyle = gr; g.fillText(String(d), 0, 0);
  // 左上角一点高光
  const hl = g.createLinearGradient(-60, -100, 30, 10); hl.addColorStop(0, 'rgba(255,255,255,.4)'); hl.addColorStop(.45, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.fillText(String(d), 0, 0);
  g.restore();
  const [ex, ey] = NUM_EYE[d];
  // 眼睛底下垫一块同色圆，免得眼睛落在空白处
  circ(g, ex, ey + .02, .11); g.fillStyle = col; g.fill();
  eyes(g, ex - .05, ex + .05, ey, .026, blinkAt(T, o.seed) || o.sleep); smile(g, ex, ey + .07, .03); cheeks(g, ex - .09, ex + .09, ey + .05, .025);
};
