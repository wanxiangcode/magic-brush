// B站 Toy 接入：只在 bilibili.com/toy/ 下加载官方 SDK；别处（Cloudflare、本地）完全不受影响。
// 圣诞礼物包 = 关注 UP 主后解锁。基础画画永远免费（平台要求必须有不用互动就能玩的内容）。
// 本地调试：?toy=mock（模拟没关注，点「去关注」后变成已关注）。
const SDK = 'https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js';
export const AUTHOR_MID = '318552035'; // 作者 B站 mid：跳到个人主页去关注

const qs = new URLSearchParams(location.search);
const MOCK = qs.get('toy') === 'mock';
export const IN_TOY = MOCK || (/(^|\.)bilibili\.com$/.test(location.hostname) && location.pathname.startsWith('/toy/'));

let sdk = null;
function load() {
  if (sdk) return sdk;
  if (MOCK) {
    let following = false;
    window.toy = {
      isSupport: async () => true,
      getAuthorRelation: async () => ({ status: 'ok', data: { isFollowing: following, isAuthor: false } }),
      navigate: async () => { following = true; console.log('[toy mock] navigate → 假装已关注'); },
    };
    return (sdk = Promise.resolve(window.toy));
  }
  return (sdk = new Promise((res, rej) => {
    if (window.toy) return res(window.toy);
    const s = document.createElement('script');
    s.src = SDK; s.onload = () => window.toy ? res(window.toy) : rej(new Error('no toy')); s.onerror = rej;
    document.head.appendChild(s);
  }));
}
if (IN_TOY) load().catch(() => { });

// 返回 'yes' | 'no' | 'error'。查不了的环境（发布预览、外部浏览器）返回 'yes'：这是附加福利，不卡人。
export async function followState() {
  if (!IN_TOY) return 'yes';
  try {
    const toy = await load();
    if (!(await toy.isSupport('getAuthorRelation'))) return 'yes';
    const r = await toy.getAuthorRelation();
    if (r.status === 'ok') return r.data.isFollowing || r.data.isAuthor ? 'yes' : 'no';
    if (r.status === 'unsupported' || r.status === 'toy_context_unavailable') return 'yes';
    return 'error'; // unauthorized / denied / unavailable：没查成，不等于没关注
  } catch (e) {
    console.warn('[toy] getAuthorRelation', e);
    return e && e.type === 'unsupported' ? 'yes' : 'error';
  }
}

// 跳到作者主页（必须在点击事件里调用）
export async function openAuthorSpace() {
  try { await (await load()).navigate({ type: 'space', id: AUTHOR_MID }); return true; }
  catch (e) { console.warn('[toy] navigate', e); return false; }
}
