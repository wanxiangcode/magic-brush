// 造型：糖果色 + 深紫描边 + 小脸，和《涂鸦乐队》一个画风。
// 专门画的造型用“单位坐标”：原点在脚底中心，向上为负，最大边约 1，外面已经 scale(s) 和朝向翻转。

export const INK = '#2a2531';
export const CANDY = ['#ff4f8b', '#f5a400', '#10afc4', '#7b5cff', '#ff6a2b', '#33c07a', '#4a8bff', '#ffc93a'];
export const PCOL = ['#ff5b5b', '#ff9a3c', '#ffc93a', '#33c07a', '#4a8bff'];
const TAU = Math.PI * 2, LW = .035;

export function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
function ol(g, fill, lw = LW) { g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
// 多个圆连成一团（云、树冠、花瓣）：先描粗边再填色，得到只有外轮廓的描边
function blob(g, list, fill, lw = LW) {
  g.strokeStyle = INK; g.lineWidth = lw * 2; g.fillStyle = INK;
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
      g.beginPath(); g.moveTo(x, -.26); g.lineTo(x + dx, -.04 - lift); g.strokeStyle = INK; g.lineWidth = .075; g.stroke(); g.strokeStyle = pink; g.lineWidth = .04; g.stroke();
      g.beginPath(); g.ellipse(x + dx + .02 * Math.sign(x || 1), -.03 - lift, .06, .035, 0, 0, TAU); ol(g, '#2a2531', .02);
    }
    // 小卷尾巴
    g.beginPath(); g.moveTo(-.16, -.36); g.bezierCurveTo(-.28, -.36, -.28, -.46, -.22, -.46); g.bezierCurveTo(-.17, -.46, -.19, -.4, -.23, -.41);
    g.strokeStyle = INK; g.lineWidth = .05; g.stroke(); g.strokeStyle = pink; g.lineWidth = .025; g.stroke();
    // 手臂（走路时前后摆）
    for (const k of [-1, 1]) {
      const a = sw * k * 3;
      g.beginPath(); g.moveTo(.11 * k, -.44); g.lineTo(.24 * k + a * .3, -.32 + Math.abs(a) * .1);
      g.strokeStyle = INK; g.lineWidth = .07; g.stroke(); g.strokeStyle = pink; g.lineWidth = .038; g.stroke();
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
    g.strokeStyle = INK; g.lineWidth = .06; g.stroke(); g.strokeStyle = col; g.lineWidth = .03; g.stroke();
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
      g.strokeStyle = INK; g.lineWidth = .09; g.stroke(); g.strokeStyle = k % 2 ? '#ffb020' : '#ff9a3c'; g.lineWidth = .055; g.stroke();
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
    g.strokeStyle = INK; g.lineWidth = .085; g.stroke(); g.strokeStyle = '#33c07a'; g.lineWidth = .05; g.stroke();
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
    g.restore(); circ(g, 0, 0, .5); g.lineWidth = LW; g.strokeStyle = INK; g.stroke(); g.restore();
    g.beginPath(); g.ellipse(-.18, -.72, .12, .07, -.6, 0, TAU); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
  },
  cat(g, o, T) {
    const col = '#ff9a3c', walk = o.moving ? T * 9 : 0, dark = mix(col, INK, .25);
    g.lineCap = 'round';
    const tail = Math.sin(T * 2.4) * .12;
    g.beginPath(); g.moveTo(-.26, -.34); g.bezierCurveTo(-.45, -.4, -.42, -.62 + tail, -.5, -.72 + tail);
    g.strokeStyle = INK; g.lineWidth = .1; g.stroke(); g.strokeStyle = col; g.lineWidth = .06; g.stroke();
    [[-.2, 0], [-.08, Math.PI], [.1, Math.PI], [.2, 0]].forEach(([x, ph]) => {
      const sw = Math.sin(walk + ph) * .05;
      g.beginPath(); g.moveTo(x, -.25); g.lineTo(x + sw, -.02); g.strokeStyle = INK; g.lineWidth = .1; g.stroke(); g.strokeStyle = col; g.lineWidth = .06; g.stroke();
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
};

// 没有专门造型的类别：把玩家自己画的线变成彩色糖果管子
export function strokeSprite(strokes, s, withEyes, DPR) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const st of strokes) for (const [x, y] of st) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0), k = s / Math.max(bw, bh);
  const lw = Math.max(5, Math.min(12, s * .065)), pad = lw * 2 + 4;
  const w = bw * k + pad * 2, h = bh * k + pad * 2;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * DPR); cv.height = Math.ceil(h * DPR);
  const g = cv.getContext('2d'); g.scale(DPR, DPR); g.lineCap = 'round'; g.lineJoin = 'round';
  const P = strokes.map(st => st.map(([x, y]) => [(x - x0) * k + pad, (y - y0) * k + pad]));
  const path = p => { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (const q of p) g.lineTo(q[0], q[1]); };
  const base = Math.floor(Math.random() * CANDY.length);
  // 闭合的笔画填一层浅色
  P.forEach((p, i) => {
    if (p.length < 6) return; const d = Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]);
    if (d < Math.max(bw, bh) * k * .22) { path(p); g.closePath(); g.fillStyle = mix(CANDY[(base + i) % CANDY.length], '#ffffff', .62); g.fill(); }
  });
  P.forEach(p => { path(p); g.strokeStyle = INK; g.lineWidth = lw + 5; g.stroke(); });
  // 彩虹管子：每隔一段换一种颜色
  const seg = s * .3;
  P.forEach((p, i) => {
    let acc = 0, ci = base + i * 3;
    for (let j = 1; j < p.length; j++) {
      const L = Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]); acc += L;
      if (acc > seg) { acc = 0; ci++; }
      g.beginPath(); g.moveTo(p[j - 1][0], p[j - 1][1]); g.lineTo(p[j][0], p[j][1]); g.strokeStyle = CANDY[ci % CANDY.length]; g.lineWidth = lw; g.stroke();
    }
    if (p.length === 1) { g.beginPath(); g.arc(p[0][0], p[0][1], lw / 2, 0, TAU); g.fillStyle = CANDY[ci % CANDY.length]; g.fill(); }
  });
  P.forEach(p => { g.save(); g.translate(-lw * .18, -lw * .18); path(p); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = lw * .28; g.stroke(); g.restore(); });
  if (withEyes) {
    const ex = w / 2, ey = pad + bh * k * .32, r = Math.max(5, s * .055);
    for (const dx of [-r * 1.3, r * 1.3]) {
      g.beginPath(); g.arc(ex + dx, ey, r, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.arc(ex + dx + r * .2, ey + r * .15, r * .5, 0, TAU); g.fillStyle = INK; g.fill();
    }
  }
  return { cv, w, h, pad };
}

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
