// 東京23区と山手線: 地図、区の説明、練習の問題。
// 地図データは data/tokyo.js(tools/build_tokyo.py が作る。経度1度=2000単位で、日本地図とは別の座標)。

const TK_GROUPS = [
  { id: "center", name: "都心", color: "#f0c264", wards: ["千代田区", "中央区", "港区"], tip: "東京駅のまわり。皇居・銀座・東京タワー。" },
  { id: "west", name: "西", color: "#8fb8de", wards: ["新宿区", "渋谷区", "中野区", "杉並区", "世田谷区", "目黒区"], tip: "新宿・渋谷から西へ。住宅地が多い。" },
  { id: "south", name: "南", color: "#a8ca6c", wards: ["品川区", "大田区"], tip: "東京湾ぞい。いちばん下に羽田空港。" },
  { id: "north", name: "北", color: "#c3a3dc", wards: ["文京区", "豊島区", "北区", "板橋区", "練馬区"], tip: "池袋から北へ。上は埼玉県。" },
  { id: "east", name: "東", color: "#eb9f82", wards: ["台東区", "墨田区", "江東区", "荒川区", "足立区", "葛飾区", "江戸川区"], tip: "隅田川・荒川が流れる下町。右は千葉県。" },
];
// [よみ, 場所の覚え方, [[絵文字, 名前, 説明, 緯度, 経度]]]  緯度・経度のないものはピンを立てない
const TK_WARDS = {
  千代田区: ["ちよだく", "23区のまんなか。皇居と東京駅がある。山手線の輪の右側。", [
    ["🏯", "皇居", "江戸城のあと。まわりは1周約5kmで、ランニングの人気コース", 35.6852, 139.7528],
    ["🏛️", "国会議事堂", "日本の法律を決める国会の建物", 35.6759, 139.7448],
    ["🔌", "秋葉原", "電気街。アニメやゲームの店も多い", 35.6987, 139.7714]]],
  中央区: ["ちゅうおうく", "千代田区の右どなり。銀座や日本橋があり、東京湾に面する。", [
    ["🛍️", "銀座", "デパートや高級店が並ぶ、日本を代表する繁華街", 35.6717, 139.765],
    ["🐟", "築地場外市場", "市場が豊洲へ移ったあとも、魚や食べもの屋でにぎわう", 35.6654, 139.7707],
    ["🌉", "日本橋", "江戸時代、全国へのびる道（五街道）の出発点", 35.684, 139.7745]]],
  港区: ["みなとく", "千代田区の下（南）。東京タワーがある。品川駅は、じつは港区。", [
    ["🗼", "東京タワー", "1958年にできた赤と白の電波塔", 35.6586, 139.7454],
    ["🌃", "六本木ヒルズ", "高いビルと美術館、お店が集まる街", 35.6604, 139.7292],
    ["🌉", "レインボーブリッジ", "港区の芝浦とお台場を結ぶつり橋", 35.6365, 139.7631]]],
  新宿区: ["しんじゅくく", "山手線の輪の左（西）側。都庁がある。", [
    ["🏢", "東京都庁", "東京都の役所。展望室から街を見わたせる", 35.6896, 139.6917],
    ["🚉", "新宿駅", "乗り降りする人の数が世界一ともいわれる駅", 35.6903, 139.7005],
    ["🌸", "新宿御苑", "都会のまんなかの広い庭園。桜の名所", 35.6852, 139.7101]]],
  文京区: ["ぶんきょうく", "千代田区の上（北）。東京ドームがあり、大学が多い。", [
    ["⚾", "東京ドーム", "野球やコンサートの会場", 35.7056, 139.7519],
    ["🎓", "東京大学（本郷）", "赤門で知られる大学", 35.7126, 139.762]]],
  台東区: ["たいとうく", "文京区の右どなり。上野と浅草がある。", [
    ["⛩️", "浅草寺・雷門", "東京でいちばん古いといわれるお寺。大きなちょうちんが目印", 35.7148, 139.7967],
    ["🐼", "上野動物園", "パンダで有名。まわりの上野公園には美術館や博物館も", 35.7164, 139.7714]]],
  墨田区: ["すみだく", "隅田川をはさんで台東区の右（東）。スカイツリーがある。", [
    ["🗼", "東京スカイツリー", "高さ634m。日本でいちばん高い電波塔", 35.7101, 139.8107],
    ["🤼", "両国国技館", "大相撲の東京場所が行われる", 35.6969, 139.7934]]],
  江東区: ["こうとうく", "墨田区の下（南）で、東京湾に面する。海をうめ立てた土地が広い。", [
    ["🐟", "豊洲市場", "築地から移った、東京の新しい市場", 35.6455, 139.7845],
    ["🏟️", "東京ビッグサイト", "有明にある、逆さピラミッドの形の展示場", 35.6301, 139.7944]]],
  品川区: ["しながわく", "港区の下（南）で、海ぞい。目黒駅は、じつは品川区。", [
    ["🏮", "戸越銀座商店街", "約1.3km続く、東京でも長い商店街", 35.6158, 139.7146],
    ["🐬", "しながわ水族館", "イルカやアザラシに会える", 35.588, 139.7375]]],
  目黒区: ["めぐろく", "品川区の左どなり。海には面していない。", [
    ["🌸", "目黒川の桜", "中目黒あたりの川ぞいに桜並木が続く", 35.644, 139.699],
    ["🍰", "自由が丘", "おしゃれな店やスイーツの店が多い街", 35.6076, 139.669]]],
  大田区: ["おおたく", "23区のいちばん下（南）。羽田空港があり、面積は23区でいちばん広い。", [
    ["✈️", "羽田空港", "日本でいちばん利用者が多い空港", 35.5494, 139.7798],
    ["🏭", "町工場", "小さな工場が多く、ものづくりの街として知られる"]]],
  世田谷区: ["せたがやく", "23区の左下（南西）。人口が23区でいちばん多い。", [
    ["🎸", "下北沢", "古着屋や小さな劇場、ライブハウスの街", 35.6615, 139.6679],
    ["🛍️", "二子玉川", "多摩川ぞいの街。川の向こうは神奈川県", 35.6118, 139.6268]]],
  渋谷区: ["しぶやく", "新宿区の下（南）。渋谷・原宿・恵比寿がある。", [
    ["🚦", "渋谷スクランブル交差点", "一度にたくさんの人がわたる交差点。ハチ公像もすぐそば", 35.6595, 139.7005],
    ["⛩️", "明治神宮", "初もうでの参拝者が日本有数の神社", 35.6764, 139.6993]]],
  中野区: ["なかのく", "新宿区の左（西）どなり。", [
    ["🛍️", "中野ブロードウェイ", "まんがやフィギュアの店が集まる建物", 35.709, 139.6658]]],
  杉並区: ["すぎなみく", "中野区の左どなり。23区の西のはし。", [
    ["💃", "高円寺", "夏の阿波おどりや、古着屋で知られる街", 35.7053, 139.6497],
    ["🎞️", "アニメの街", "アニメをつくる会社がたくさんある"]]],
  豊島区: ["としまく", "新宿区の上（北）。池袋がある。", [
    ["🏙️", "サンシャインシティ", "池袋の高いビル。水族館や展望台がある", 35.7289, 139.7193],
    ["👵", "巣鴨地蔵通り商店街", "「おばあちゃんの原宿」とよばれる", 35.736, 139.736]]],
  北区: ["きたく", "豊島区の上（北）。荒川をはさんで埼玉県と接する。", [
    ["🌸", "飛鳥山公園", "江戸時代からの桜の名所", 35.752, 139.7387],
    ["🍢", "赤羽", "昼から開いている飲み屋街で知られる", 35.7779, 139.721]]],
  荒川区: ["あらかわく", "台東区の上（北）。区の名前の荒川は、区の中を流れていない。", [
    ["🚃", "都電荒川線", "東京に残る路面電車（東京さくらトラム）", 35.7364, 139.7676],
    ["🧵", "日暮里繊維街", "布やボタンの店が並ぶ", 35.7278, 139.774]]],
  板橋区: ["いたばしく", "北区の左どなり。荒川をはさんで埼玉県と接する。", [
    ["🗿", "東京大仏", "奈良・鎌倉についで大きいといわれる大仏", 35.7795, 139.6496],
    ["🏯", "板橋宿", "江戸時代の中山道、最初の宿場町", 35.7525, 139.708]]],
  練馬区: ["ねりまく", "23区の左上（北西）。畑が多く残る。", [
    ["🥬", "練馬大根", "江戸時代から作られてきた細長い大根"],
    ["🎬", "ハリー・ポッターのスタジオツアー", "映画のセットを見られる施設。遊園地「としまえん」のあと", 35.7425, 139.6455]]],
  足立区: ["あだちく", "23区の右上（北東）。荒川の北側で、上は埼玉県。", [
    ["🚉", "北千住", "JR・地下鉄・私鉄が集まる大きな乗りかえ駅", 35.7494, 139.8048],
    ["🙏", "西新井大師", "関東の三大師の1つといわれるお寺", 35.7752, 139.78]]],
  葛飾区: ["かつしかく", "足立区の右どなり。右は江戸川をはさんで千葉県。", [
    ["🎬", "柴又帝釈天", "映画『男はつらいよ』の舞台", 35.7584, 139.8778],
    ["👮", "亀有", "まんが『こちら葛飾区亀有公園前派出所』の舞台", 35.7664, 139.8475]]],
  江戸川区: ["えどがわく", "23区のいちばん右（東）。江戸川をはさんで千葉県。", [
    ["🐧", "葛西臨海水族園", "東京湾に面した水族館", 35.6403, 139.8622],
    ["🥬", "小松菜", "名前は、江戸川区の小松川という土地から"]]],
};
const TK_NAMES = Object.keys(TOKYO.wards);
const tkGroup = (ward) => TK_GROUPS.find((g) => g.wards.includes(ward));
const tkShort = (ward) => ward.slice(0, -1);
function tkProj(lat, lon) {
  const merc = (a) => (Math.log(Math.tan(Math.PI / 4 + (a * Math.PI) / 360)) * 180) / Math.PI;
  return [(lon - 139.45) * 2000, (merc(35.95) - merc(lat)) * 2000];
}
// 駅: [名前, x, y, 区, 山手線なら1, 会社ごとに区が分かれるなら1]
const TK_STATIONS = Object.fromEntries(TOKYO.stations.map((s) => [s[0], s]));
const YAMANOTE = TOKYO.stations.filter((s) => s[4]);
const HUBS = new Set(["東京", "新宿", "渋谷", "池袋", "品川", "上野"]);
// 山手線の輪のまわり(駅名を輪の外側に出すため、輪の中心を使う)
const RING = (() => {
  const xs = YAMANOTE.map((s) => s[1]), ys = YAMANOTE.map((s) => s[2]);
  return { box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], cx: xs.reduce((a, b) => a + b) / xs.length, cy: ys.reduce((a, b) => a + b) / ys.length };
})();
const AROUND = [["埼玉県", 35.805, 139.63], ["千葉県", 35.745, 139.915], ["神奈川県", 35.52, 139.6], ["東京湾", 35.56, 139.87]];

let tkClip = 0;
/**
 * 23区の地図を描く。
 * o.mode: "ward"(23区ぜんたい) | "yama"(山手線に近づく)
 * o.fill(区), o.wardLabels: 区名を出す, o.stLabels: "hub" | "all" | "none"
 * o.pins: [{x, y, text, cls}], o.onTap(区), o.onPoint([x, y]) 地図上の位置
 */
function drawTokyo(host, o) {
  const W = host.clientWidth;
  const H = Math.round(Math.min(W * (o.mode === "yama" ? 1.1 : 1), innerHeight * (o.maxHeight || 0.56)));
  host.style.height = H + "px";
  let [ax, ay, bx, by] = o.mode === "yama" ? RING.box : TOKYO.area;
  ay -= (by - ay) * (o.mode === "yama" ? 0.08 : 0.14); // 左上の「東京都の中で見る」ボタンの分、上をあける
  const vb = fit([ax, ay, bx, by], W / H, o.mode === "yama" ? 0.3 : 0.04);
  const id = `tk${++tkClip}`;
  const text = (x, y, t, size, cls = "", extra = "") => `<text class="${cls}" x="${x}" y="${y}" data-fs="${size}" data-sw="3.5" ${extra}>${t}</text>`;

  let s = `<clipPath id="${id}"><path d="${TOKYO.land}"/></clipPath><path class="tk-land" d="${TOKYO.land}"/><g clip-path="url(#${id})">`;
  for (const n of TK_NAMES) s += `<path class="${o.onTap ? "tap" : ""}" data-ward="${n}" fill="${o.fill(n)}" d="${TOKYO.wards[n].d}"/>`;
  s += "</g>";
  for (const [t, lat, lon] of AROUND) s += text(...tkProj(lat, lon), t, 12, t === "東京湾" ? "tk-sea" : "tk-around");
  // 線: 中央線を下に、山手線を上に
  s += `<path class="tk-case" d="${TOKYO.chuo}"/><path class="tk-chuo" d="${TOKYO.chuo}"/><path class="tk-case" d="${TOKYO.yamanote}"/><path class="tk-yama" d="${TOKYO.yamanote}"/>`;
  // 重ね順: 駅の点 → 区名 → 駅名
  let dots = "", wardText = "", names = "";
  if (o.wardLabels !== false) {
    for (const n of TK_NAMES) {
      const [x, y] = TOKYO.wards[n].label;
      // 山手線に近づいたときは、駅名とぶつかる区名を出さない
      if (o.mode === "yama" && YAMANOTE.some((st) => Math.hypot(st[1] - x, st[2] - y) < 48)) continue;
      wardText += text(x, y, tkShort(n), o.mode === "yama" ? 11 : 12, o.mode === "yama" ? "tk-faint" : "");
    }
  }
  const labels = o.stLabels || "hub";
  for (const st of TOKYO.stations) {
    const [name, x, y, , yama] = st;
    if (!yama && o.mode === "yama") continue;
    const hub = HUBS.has(name);
    // 23区ぜんたいでは、主な駅の点だけ。近づくとほかの駅も出る
    const dotK = !yama ? 0.8 : o.mode === "ward" && !hub ? 1.3 : 0;
    dots += `<circle class="${yama ? "tk-st" : "tk-ost"}" cx="${x}" cy="${y}" data-r="${hub ? 3.6 : yama ? 2.6 : 2.2}" data-sw="${hub ? 1.8 : 1.3}" ${dotK ? `data-maxk="${dotK}"` : ""}/>`;
    if (labels === "none") continue;
    if (!yama) { names += text(x, y, name, 10, "tk-st-label", `data-dx="5" data-maxk="0.8"`); continue; }
    // 23区ぜんたいでは、近づいたときだけ駅名を出す(区名とぶつかるので)
    if (labels === "hub") { names += text(x, y, name, hub ? 11 : 10, `tk-st-label${hub ? " hub" : ""}`, `data-dx="5" data-maxk="${hub ? 1.3 : 0.8}"`); continue; }
    // 輪の外側に名前を出す
    const dx = x - RING.cx, dy = y - RING.cy, side = Math.abs(dx) * 1.6 > Math.abs(dy) ? (dx > 0 ? "e" : "w") : dy > 0 ? "s" : "n";
    const at = side === "e" ? `data-dx="6"` : side === "w" ? `text-anchor="end" data-dx="-6"` : `text-anchor="middle" data-dy="${side === "s" ? 10 : -10}"`;
    names += text(x, y, name, hub ? 11.5 : 10.5, `tk-st-label${hub ? " hub" : ""}`, at);
  }
  s += dots + wardText + names;
  for (const p of o.pins || []) {
    s += `<g class="pin ${p.cls || ""}"><circle cx="${p.x}" cy="${p.y}" data-r="${p.r || 11}" data-sw="1.5"/>${p.text ? `<text x="${p.x}" y="${p.y}" data-fs="12">${p.text}</text>` : ""}</g>`;
  }

  host.querySelector("svg")?.remove();
  host.querySelector(".zoom-btn")?.remove();
  host.toggleAttribute("data-alt", false);
  host.insertAdjacentHTML("afterbegin", `<svg class="tk" role="img" aria-label="${o.label || "東京23区の地図"}">${s}</svg>`);
  const svg = host.firstElementChild;
  setView(svg, vb, W);
  lastView = null; // 日本地図とは座標がちがうので、次の地図はここから動かさない
  if (o.pinch !== false) gestures(host, svg, W, H, vb, { ...o, world: TOKYO.box, minW: 30 });

  svg.onclick = (e) => {
    if (o.onPoint) {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      return o.onPoint([p.x, p.y], e);
    }
    if (!o.onTap) return;
    let hit = e.target.closest("[data-ward]");
    for (const r of [6, 12]) for (let a = 0; a < 8 && !hit; a++) {
      const el = document.elementFromPoint(e.clientX + r * Math.cos((a * Math.PI) / 4), e.clientY + r * Math.sin((a * Math.PI) / 4));
      if (el && svg.contains(el)) hit = el.closest("[data-ward]");
    }
    if (hit) o.onTap(hit.dataset.ward);
  };
}

// ---- 画面 ----
const tkLegend = `<div class="tk-legend"><span><i class="swatch" style="--c:#80c241"></i>山手線（輪になって走る）</span><span><i class="swatch" style="--c:#f15a22"></i>中央線（輪の中をまっすぐ）</span></div>`;
const wardIndex = (n) => TK_NAMES.indexOf(n);

function showTokyo(arg) {
  let mode = "ward", sel = arg !== "" && TK_NAMES[+arg] ? TK_NAMES[+arg] : null;
  app.style.setProperty("--tint", "#f0c264");
  app.innerHTML = `${head(`<h1>東京23区</h1><span class="sub">と山手線</span>`, "#/p/13")}
    <div class="layer-bar" role="group" aria-label="地図の見方"><button class="pill" data-tk="ward">🗺️ 23区</button><button class="pill" data-tk="yama">🟢 山手線に近づく</button></div>
    <div class="map"></div>${tkLegend}
    <div id="ward"></div>
    <p class="tip"><b>まずはここから</b><br>山手線は都心をぐるっと回る輪。東京駅が右（東）、新宿駅が左（西）、池袋駅が上（北）、品川駅が下（南）。東京駅の右には銀座の中央区、隅田川をこえると下町の区が続く。</p>
    <h2>区をえらぶ</h2>
    ${TK_GROUPS.map((g) => `<h3 class="mini-h"><i class="dot" style="--c:${g.color}"></i> ${g.name}　<span class="sub">${g.tip}</span></h3>
      <div class="chips">${g.wards.map((n) => `<a href="#/t/${wardIndex(n)}" data-pick="${n}"><i class="dot" style="--c:${levelColor(`w:${n}`)}"></i>${n}</a>`).join("")}</div>`).join("")}
    <p class="sub" style="margin-top:8px">丸の色は、場所の覚え具合です。</p>
    <div class="stack"><a class="btn" href="#/play/ward">23区の場所を練習</a><a class="btn quiet" href="#/play/yama">山手線の駅を練習</a><a class="btn quiet" href="#/play/spot">23区の名所を練習</a></div>
    <p class="sub" style="margin-top:16px">地図・駅の位置: © OpenStreetMap contributors。山手線・中央線は駅を結んだ略図です。</p>`;
  const options = () => {
    const pins = [];
    if (sel) TK_WARDS[sel][2].forEach(([, , , lat, lon], i) => { if (lat) { const [x, y] = tkProj(lat, lon); pins.push({ x, y, text: i + 1, r: 9 }); } });
    return {
      draw: drawTokyo, mode, stLabels: mode === "yama" ? "all" : "hub", pins,
      fill: (n) => (sel && n !== sel ? `${tkGroup(n).color}55` : tkGroup(n).color),
      onTap: (n) => pick(n === sel ? null : n),
      // 「東京都の中で見る」→ 日本地図の東京都。そこから「23区に戻る」
      locate: () => tokyoInJapan(options), locateText: "東京都の中で見る",
    };
  };
  const paint = () => {
    app.querySelectorAll("[data-tk]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tk === mode));
    drawTokyo($(".map"), options());
  };
  const pick = (n, scroll) => {
    sel = n;
    history.replaceState(null, "", n ? `#/t/${wardIndex(n)}` : "#/t");
    $("#ward").innerHTML = n ? wardCard(n) : `<p class="sub" style="margin:4px 2px 8px">区をタップすると、名所と山手線の駅が見られます。</p>`;
    paint();
    if (scroll) $(".map").scrollIntoView({ block: "center", behavior: "smooth" });
  };
  app.querySelectorAll("[data-tk]").forEach((b) => { b.onclick = () => { mode = b.dataset.tk; paint(); }; });
  app.querySelectorAll("[data-pick]").forEach((a) => { a.onclick = (e) => { e.preventDefault(); pick(a.dataset.pick, true); }; });
  pick(sel);
}

/** 日本地図(東京都)の中で、23区がどこにあるか */
function tokyoInJapan(back) {
  return {
    view: 13, alt: true, labels: "near", label: "東京都の中の23区", fill: (c) => (c === 13 ? "#f0c264" : LAND),
    pins: [{ lat: 35.69, lon: 139.75, text: "23", city: true }],
    locateText: "23区に戻る", locate: back,
  };
}

function wardCard(n) {
  const [yomi, where, spots] = TK_WARDS[n];
  const g = tkGroup(n);
  const st = YAMANOTE.filter((s) => s[3] === n).map((s) => `${s[0]}駅`);
  return `<div class="ward-card" style="--c:${g.color}">
    <h2 style="margin-top:0"><span class="norb">${n}</span><span class="sub" style="font-size:14px;margin-left:8px">${yomi}</span></h2>
    <p>${where}</p>
    <ul class="items">${spots.map(([e, name, d, lat], i) => `<li class="item"><span class="e">${e}</span><span><b>${name}</b><small>${d}</small></span>${lat ? `<span class="no">${i + 1}</span>` : ""}</li>`).join("")}</ul>
    <p class="sub" style="margin-top:8px">${st.length ? `山手線の駅: ${st.join("・")}` : "山手線の駅はない"}</p></div>`;
}

// ---- 練習 ----  id: "w:区名" 区の場所 / "y:駅名" 山手線の駅の場所 / "t:区名:名所" 名所はどの区?
const YAMA_Q = "東京 有楽町 新橋 浜松町 品川 大崎 五反田 目黒 恵比寿 渋谷 原宿 新宿 高田馬場 池袋 巣鴨 日暮里 上野 秋葉原 神田 高輪ゲートウェイ".split(" ");
const TK_IDS = {
  ward: TK_NAMES.map((n) => `w:${n}`),
  yama: YAMA_Q.filter((n) => TK_STATIONS[n]).map((n) => `y:${n}`),
  spot: TK_NAMES.flatMap((n) => TK_WARDS[n][2].filter(([, name]) => !name.includes(tkShort(n))).map(([, name]) => `t:${n}:${name}`)),
};
TK_IDS.tokyo = [...TK_IDS.ward, ...TK_IDS.yama, ...TK_IDS.spot];

function tkDescribe(id) {
  const [k, a, b] = id.split(":");
  if (k === "w") return TK_WARDS[a] ? [`#/t/${wardIndex(a)}`, `${a}の場所`] : null;
  if (k === "y") return TK_STATIONS[a] ? ["#/t", `${a}駅の場所`] : null;
  return TK_WARDS[a]?.[2].some((s) => s[1] === b) ? [`#/t/${wardIndex(a)}`, `${b}・${a}`] : null;
}

/** 山手線で、となりの駅 */
function yamaNeighbors(name) {
  const i = YAMANOTE.findIndex((s) => s[0] === name), n = YAMANOTE.length;
  return [YAMANOTE[(i + n - 1) % n][0], YAMANOTE[(i + 1) % n][0]];
}

/** 地図をタップする問題(区の場所・駅の場所)。done(ok, 見出し, 説明) */
function askTokyo(id, q, done) {
  const [k, name] = id.split(":");
  const isWard = k === "w";
  q.innerHTML = `<p class="ask">${isWard ? name : `山手線の「${name}駅」`}はどこ？<small>${isWard ? "区をタップ" : "駅をタップ（ピンチで拡大できます）"}</small></p><div class="map"></div><button class="skip">わからない</button>`;
  const host = q.querySelector(".map");
  const end = (ok, tapped) => {
    q.querySelector(".skip")?.remove();
    q.querySelector(".ask small").textContent = "";
    if (isWard) {
      drawTokyo(host, { mode: "ward", still: true, maxHeight: 0.46, fill: (n) => (n === name ? OK : n === tapped ? NG : `${tkGroup(n).color}66`) });
      const said = tapped && tapped !== name ? `そこは${tapped}` : null;
      return done(ok, ok ? "正解！" : said || `答えは${name}`, TK_WARDS[name][1]);
    }
    const st = TK_STATIONS[name], pins = [{ x: st[1], y: st[2], cls: "on", r: 7 }];
    if (tapped && !ok) pins.push({ x: TK_STATIONS[tapped][1], y: TK_STATIONS[tapped][2], cls: "ng", r: 6 });
    drawTokyo(host, { mode: "yama", still: true, stLabels: "all", maxHeight: 0.5, pins, fill: (n) => (n === st[3] ? `${tkGroup(n).color}` : `${tkGroup(n).color}44`) });
    const [a, b] = yamaNeighbors(name);
    const ward = st[5] ? "" : `${st[3]}にある。`;
    const trick = name === "品川" ? "品川区ではなく港区にあるので注意。" : name === "目黒" ? "目黒区ではなく品川区にあるので注意。" : "";
    done(ok, ok ? "正解！" : tapped ? `そこは${tapped}駅` : `答えは${name}駅`, `${name}駅${ward ? `は${ward}` : "。"}となりは${a}駅と${b}駅。${trick}`);
  };
  if (isWard) {
    drawTokyo(host, { mode: "ward", wardLabels: false, stLabels: "none", maxHeight: 0.5, fill: () => "#f7f1e1", onTap: (n) => end(n === name, n) });
  } else {
    drawTokyo(host, {
      mode: "yama", stLabels: "none", maxHeight: 0.5, fill: (n) => `${tkGroup(n).color}88`,
      onPoint: ([x, y]) => {
        // いちばん近い山手線の駅を選んだことにする
        const near = YAMANOTE.reduce((m, s) => (Math.hypot(s[1] - x, s[2] - y) < Math.hypot(m[1] - x, m[2] - y) ? s : m));
        end(near[0] === name, near[0]);
      },
    });
  }
  q.querySelector(".skip").onclick = () => end(false, null);
}

/** 名所はどの区? の4択 */
function tokyoQuestion(id) {
  const [, ward, spot] = id.split(":");
  const s = TK_WARDS[ward][2].find((x) => x[1] === spot);
  const others = shuffle(TK_NAMES.filter((n) => n !== ward));
  const close = others.filter((n) => tkGroup(n) === tkGroup(ward)).slice(0, 1);
  const choices = shuffle([ward, ...close, ...others.filter((n) => !close.includes(n)).slice(0, 3 - close.length)]);
  return {
    ask: `<span class="big">${s[0]}</span><br>「${spot}」は<br>何区にある？`,
    choices: choices.map((n) => [n, n]), answer: ward,
    note: () => `${s[2]}。${TK_WARDS[ward][1]}`,
    tokyo: { ward, pin: s[3] ? tkProj(s[3], s[4]) : null },
  };
}
