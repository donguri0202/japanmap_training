// 新幹線・特急・空港: 地図に重ねる表示の切りかえ、県ページの「行き方」、練習の問題。
// データは data/transit.js(tools/build_transit.py が作る)。

// ---- 地図に重ねる表示(オン・オフは端末に保存) ----
const LAYER_KEY = "nihon-chizu-sanpo:layers";
const layers = { rail: false, air: false };
try { Object.assign(layers, JSON.parse(localStorage.getItem(LAYER_KEY)) || {}); } catch { /* 読めなければ両方オフ */ }
function applyLayers() {
  document.body.classList.toggle("show-rail", !!layers.rail);
  document.body.classList.toggle("show-air", !!layers.air);
  document.querySelectorAll("[data-layer]").forEach((b) => b.setAttribute("aria-pressed", !!layers[b.dataset.layer]));
}
applyLayers();
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-layer]");
  if (!b) return;
  layers[b.dataset.layer] = !layers[b.dataset.layer];
  try { localStorage.setItem(LAYER_KEY, JSON.stringify(layers)); } catch { /* 保存できなくても切りかえは効く */ }
  applyLayers();
});
const layerBar = () => `<div class="layer-bar" role="group" aria-label="地図に重ねて表示">
  <button class="pill" data-layer="rail" aria-pressed="${!!layers.rail}">🚄 新幹線・特急</button>
  <button class="pill" data-layer="air" aria-pressed="${!!layers.air}">✈️ 空港</button></div>`;

const SHIN_LINES = TRANSIT.lines.filter((l) => l.kind !== "ltd");
const linesIn = (codes, kinds) => TRANSIT.lines.filter((l) => kinds.includes(l.kind) && l.stations.some((s) => codes.includes(s[3])));
/** 「新幹線・特急」をオンにしたときだけ出る、線の色の説明 */
function railLegend(codes) {
  const shin = codes ? linesIn(codes, ["shin", "mini"]) : SHIN_LINES;
  const ltd = codes ? linesIn(codes, ["ltd"]).length : 1;
  return `<div class="rail-legend">${shin.map((l) => `<span><i class="swatch" style="--c:${l.color}"></i>${l.name}</span>`).join("")}${ltd ? `<span><i class="swatch ltd"></i>特急・在来線（主な経路の略図）</span>` : ""}</div>`;
}

// ---- 東京からの行き方 ----
// 東京駅から、その新幹線の駅までの乗り方
const VIA = {
  tokaido: "東京駅から東海道新幹線で", sanyo: "東京駅から東海道・山陽新幹線で",
  kyushu: "東京駅から新幹線で博多駅へ行き、九州新幹線に乗りかえて",
  nishikyushu: "東京駅から新幹線で博多駅へ行き、特急リレーかもめで武雄温泉駅、西九州新幹線に乗りかえて",
  tohoku: "東京駅から東北新幹線で", hokkaido: "東京駅から東北・北海道新幹線で", joetsu: "東京駅から上越新幹線で",
  hokuriku: "東京駅から北陸新幹線で", yamagata: "東京駅から山形新幹線で", akita: "東京駅から秋田新幹線で",
};
// 新幹線の駅がない県や、新幹線の駅より別の行き方がふつうの県
const ACCESS = {
  8: "上野駅・東京駅から特急ひたち（常磐線）で水戸駅へ。",
  12: "東京駅からJR総武線で千葉駅へ。成田空港へは成田エクスプレス。",
  13: "東京駅は、東海道新幹線と、東北・上越・北陸新幹線が出発する駅。",
  19: "新宿駅から特急あずさ・かいじ（中央線）で甲府駅へ。",
  21: "東海道新幹線で名古屋駅へ行き、JR東海道線で岐阜駅へ。県内には新幹線の岐阜羽島駅もある。",
  24: "東海道新幹線で名古屋駅へ行き、快速みえ（または近鉄特急）で津駅へ。",
  25: "東海道新幹線で京都駅へ行き、JR琵琶湖線で大津駅へ。県の東側には新幹線の米原駅もある。",
  29: "東海道新幹線で京都駅へ行き、JR奈良線（または近鉄）で奈良駅へ。",
  30: "東海道新幹線で新大阪駅へ行き、特急くろしおで和歌山駅へ。",
  31: "東海道・山陽新幹線で姫路駅へ行き、特急スーパーはくとで鳥取駅へ。飛行機も便利。",
  32: "東海道・山陽新幹線で岡山駅へ行き、特急やくもで松江駅へ。飛行機も便利。",
  36: "新幹線で岡山駅へ行き、快速マリンライナーで高松駅、特急うずしおで徳島駅へ。",
  37: "新幹線で岡山駅へ行き、快速マリンライナーで瀬戸大橋を渡って高松駅へ。",
  38: "新幹線で岡山駅へ行き、特急しおかぜで松山駅へ。飛行機も便利。",
  39: "新幹線で岡山駅へ行き、特急南風で高知駅へ。飛行機も便利。",
  41: "東京駅から新幹線で博多駅へ行き、特急リレーかもめで佐賀駅へ。県内には九州新幹線の新鳥栖駅、西九州新幹線の武雄温泉駅・嬉野温泉駅もある。遠いので、飛行機を使う人も多い。",
  44: "新幹線で小倉駅へ行き、特急ソニックで大分駅へ。遠いので、飛行機を使う人も多い。",
  45: "新幹線で鹿児島中央駅へ行き、特急きりしまで宮崎駅へ。遠いので、飛行機を使う人が多い。",
  47: "鉄道ではつながっていないので、飛行機で那覇空港へ。空港から那覇の街へは、ゆいレール（モノレール）。",
};
const FAR = new Set([1, 40, 42, 43, 46]);
const NEAR_TOKYO = new Set([11, 14]);

function accessText(code) {
  if (ACCESS[code]) return ACCESS[code];
  // 県庁所在地にいちばん近い、県内の新幹線の駅
  const p = PREF[code], [cx, cy] = project(p.city[2], p.city[3]);
  let best = null;
  for (const l of SHIN_LINES) for (const s of l.stations) {
    if (s[3] !== code) continue;
    const d = Math.hypot(s[1] - cx, s[2] - cy);
    if (!best || d < best.d - 1) best = { d, s, l };
  }
  if (!best) return "";
  let text = `${VIA[best.l.id]}${best.s[0]}駅へ。`;
  if (code === 1) text += "札幌へは、羽田空港から新千歳空港への飛行機が便利。";
  else if (FAR.has(code)) text += "遠いので、飛行機を使う人も多い。";
  else if (NEAR_TOKYO.has(code)) text += "在来線（JR）でも行ける。";
  return text;
}

/** 県ページの「行き方」 */
function accessSection(code) {
  const rows = linesIn([code], ["shin", "mini", "ltd"]).map((l) => {
    const names = [...new Set(l.stations.filter((s) => s[3] === code).map((s) => `${s[0]}駅`))];
    return `<li class="item"><span class="e"><i class="swatch${l.kind === "ltd" ? " ltd" : ""}" style="--c:${l.color}"></i></span><span><b>${l.name}</b><small>${names.join("・")}</small></span></li>`;
  });
  const air = TRANSIT.airports.filter((a) => a[5] === code);
  return `<h2>東京からの行き方</h2>
    <p class="tip">${accessText(code)}</p>
    ${rows.length ? `<h3 class="mini-h">県内の新幹線・特急の駅</h3><ul class="items">${rows.join("")}</ul>` : ""}
    ${air.length ? `<h3 class="mini-h">県内の主な空港</h3><ul class="items">${air.map((a) => `<li class="item"><span class="e">✈️</span><span><b>${a[1]}</b></span></li>`).join("")}</ul>` : ""}
    <p class="sub" style="margin-top:8px">地図の上の「🚄 新幹線・特急」「✈️ 空港」で、地図にも表示できます。</p>`;
}

// ---- 練習: 駅・空港はどの県? / その県に駅がある新幹線は? ----
// id: "s:駅名" "a:IATAコード" "l:県番号"
const FAMOUS_STATIONS = new Set("米原 軽井沢 越後湯沢 姫路 熱海 新鳥栖 宇都宮 郡山 浜松 豊橋 小田原 品川 上野 新神戸 新横浜".split(" "));
// 東の新幹線(東京から北へ)と西の新幹線(東京から西へ)。ちがうグループの線だけを、まちがいの選択肢にする
const EAST = new Set(["tohoku", "hokkaido", "joetsu", "hokuriku", "yamagata", "akita"]);
const TRAVEL_Q = {};
{
  const stations = new Map();
  for (const l of SHIN_LINES) for (const [name, x, y, code, major] of l.stations) {
    if (!stations.has(name)) stations.set(name, { code, x, y, major, lines: [] });
    stations.get(name).lines.push(l.name);
  }
  for (const [name, st] of stations) {
    if ((st.major || FAMOUS_STATIONS.has(name)) && !name.includes(shortName(st.code))) {
      TRAVEL_Q[`s:${name}`] = { ...st, kind: "s", name, label: `${name}駅` };
    }
  }
  for (const [iata, full, short, x, y, code] of TRANSIT.airports) {
    const name = { 関空: "関西国際空港", 中部: "中部国際空港" }[short] || `${short}空港`;
    // 伊丹空港は大阪府と兵庫県にまたがるので出さない
    if (iata !== "ITM" && !name.includes(shortName(code))) TRAVEL_Q[`a:${iata}`] = { kind: "a", code, x, y, name, full, label: name };
  }
  for (const p of PREFS) {
    const own = SHIN_LINES.filter((l) => l.stations.some((s) => s[3] === p.code));
    const groups = new Set(own.map((l) => EAST.has(l.id)));
    if (own.length && groups.size === 1) TRAVEL_Q[`l:${p.code}`] = { kind: "l", code: p.code, lines: own, label: `${p.name}の新幹線` };
  }
}

/** 4択の問題を作る。choices: [[キー, 表示]]、answer: 正解のキー */
function travelQuestion(id, prefChoices) {
  const q = TRAVEL_Q[id], p = PREF[q.code];
  if (q.kind === "l") {
    const answer = shuffle(q.lines)[0];
    const others = shuffle(SHIN_LINES.filter((l) => EAST.has(l.id) !== EAST.has(answer.id))).slice(0, 3);
    return {
      code: q.code, force: ["rail"],
      ask: `<span class="big">🚄</span><br>${p.name}に駅がある<br>新幹線は？`,
      choices: shuffle([answer, ...others]).map((l) => [l.id, l.name]), answer: answer.id,
      note: () => `${p.name}に駅がある新幹線：${q.lines.map((l) => l.name).join("・")}。`,
    };
  }
  const choices = prefChoices(q.code).map((c) => [String(c), PREF[c].name]);
  const isStation = q.kind === "s";
  return {
    code: q.code, force: [isStation ? "rail" : "air"], pin: { x: q.x, y: q.y, text: isStation ? "駅" : "✈︎", city: true },
    ask: `<span class="big">${isStation ? "🚄" : "✈️"}</span><br>「${q.label}」は<br>どの都道府県？`,
    choices, answer: String(q.code),
    note: () => (isStation ? `${q.name}駅は${p.name}にある、${q.lines.join("・")}の駅。` : `${q.full}は${p.name}にある。`),
  };
}
