// QuickDraw 里没有的画法，用“样本比对”补上：启动时把这些样本过一遍模型存成特征，
// 玩家画的东西如果和某个样本足够像，就当成对应类别。以后想教神笔认新东西，往这里加样本就行。
const C = (cx, cy, r, n = 24, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * ry]; });
const D = p => { const o = []; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } o.push(p.at(-1)); return o; };
const L = (x0, y0, x1, y1) => D([[x0, y0], [x1, y1]]);
const mirror = s => s.map(st => st.map(([x, y]) => [600 - x, y]));

// 小孩画“小猪佩奇”那种猪：侧脸像吹风机，鼻子朝前，两个圆点眼睛在同一侧，身体是一条裙子、小细腿
const head = D([[240, 210], [250, 150], [300, 120], [370, 110], [430, 95], [445, 110], [445, 160], [430, 175], [380, 170], [340, 200], [330, 250], [290, 270], [250, 260], [240, 210]]);
const face = [C(430, 135, 5, 8), C(410, 135, 5, 8), C(350, 140, 9, 10), C(320, 145, 9, 10), C(280, 225, 18, 14), D([[300, 160], [295, 120], [310, 115]])];
const body = [D([[255, 265], [210, 400], [360, 400], [320, 265]]), L(250, 400, 250, 460), L(320, 400, 320, 460), L(220, 320, 180, 300), L(345, 320, 390, 300)];
const peppa = [head, ...face, ...body];
const peppaHead = [head, ...face];

export const PROTO_SKETCHES = [
  { label: 'piggy', strokes: peppa }, { label: 'piggy', strokes: mirror(peppa) },
  { label: 'piggy', strokes: peppaHead }, { label: 'piggy', strokes: mirror(peppaHead) },
];
