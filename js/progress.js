// 覚え具合の記録。端末の localStorage にだけ保存する。
// 段階: 0=まだ 1=苦手 2=もう少し 3以上=おぼえた。段階が上がるほど、次に出るまでの日数が延びる。
const KEY = "nihon-chizu-sanpo:v1";
const WAIT = [0, 0, 1, 3, 10, 30];
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
let log = {};
try { log = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 読めないときは最初から */ }

const level = (id) => (log[id] ? log[id][0] : 0);
function save() { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch { /* 保存できなくても続ける */ } }
function record(id, correct) {
  const now = level(id);
  log[id] = [correct ? Math.min(5, now ? now + 1 : 2) : 1, today()];
  save();
}
function resetLog() { log = {}; save(); }

/** 苦手 → 復習の時期が来たもの → まだのもの → 覚えたもの の順に選び、並びは混ぜる */
function pick(ids, count) {
  const rank = (id) => {
    if (!log[id]) return 2;
    const [lv, day] = log[id];
    return lv === 1 ? 0 : today() - day >= WAIT[lv] ? 1 : 2 + lv;
  };
  return shuffle(shuffle(ids).sort((a, b) => rank(a) - rank(b)).slice(0, count));
}
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
