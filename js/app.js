const app = document.getElementById("app");
const $ = (q) => app.querySelector(q);
const go = (hash) => { location.hash = hash; };
const plain = (name) => name.replace(/^\*/, "");
const RUBY_KEY = "nihon-chizu-sanpo:ruby";
let rubyOn = true;
try { rubyOn = localStorage.getItem(RUBY_KEY) !== "off"; } catch { /* 読めなければ「あり」 */ }
document.body.classList.toggle("no-ruby", !rubyOn);
const rubyLabel = () => `ふりがな ${rubyOn ? "あり" : "なし"}`;
const rubyButton = () => `<button class="pill" data-ruby aria-pressed="${rubyOn}">${rubyLabel()}</button>`;
document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-ruby]")) return;
  rubyOn = !rubyOn;
  try { localStorage.setItem(RUBY_KEY, rubyOn ? "on" : "off"); } catch { /* 保存できなくても切りかえは効く */ }
  document.body.classList.toggle("no-ruby", !rubyOn);
  document.querySelectorAll("[data-ruby]").forEach((b) => { b.textContent = rubyLabel(); b.setAttribute("aria-pressed", rubyOn); });
});
const LAND = "#dfe6e4";
const OK = "#4fb286", NG = "#ee8a70";
const LEVELS = [["#cfd8dc", "まだ"], ["#ee8a70", "苦手"], ["#f3cd6b", "もう少し"], ["#4fb286", "おぼえた"]];
const levelColor = (id) => LEVELS[Math.min(3, level(id))][0];
const BACK = `<svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>`;
const head = (title, back) => `<header class="head"><a class="back" href="${back}" aria-label="もどる">${BACK}</a>${title}</header>`;

// ---- 問題 ----  id: "r:地方" "p:県番号" "c:県番号" "i:県番号:名前"  新幹線・空港は js/transit.js
const CITY_CODES = PREFS.filter((p) => ![11, 13].includes(p.code) && p.city[0].slice(0, -1) !== shortName(p.code)).map((p) => p.code);
const ITEMS = {};
for (const p of PREFS) for (const [emoji, name, desc] of [...p.foods, ...p.sights]) {
  // 名前に県名が入っているものは答えが見えてしまうので出さない
  if (name[0] === "*" && !name.includes(shortName(p.code))) ITEMS[`i:${p.code}:${plain(name)}`] = { code: p.code, emoji, name: plain(name), desc };
}
const IDS = {
  region: REGIONS.map((r) => `r:${r.id}`),
  place: PREFS.map((p) => `p:${p.code}`),
  city: CITY_CODES.map((c) => `c:${c}`),
  item: Object.keys(ITEMS),
  travel: Object.keys(TRAVEL_Q),
  ...TK_IDS, // 東京23区(js/tokyo.js)
};
const codeOf = (id) => +id.split(":")[1];
function buildQuiz(mode) {
  const [kind, arg] = mode.split("-");
  if (kind === "region") return pick(IDS.region, 8);
  if (kind === "area") return pick(regionById(arg).codes.map((c) => `p:${c}`), 9);
  if (kind === "place") return pick(IDS.place, 10);
  if (kind === "city") return pick(IDS.city, 10);
  if (kind === "item") return pick(IDS.item, 10);
  if (kind === "travel") return pick(IDS.travel, 10);
  if (["ward", "yama", "spot", "tokyo"].includes(kind)) return pick(IDS[kind], 10);
  if (kind === "pref") {
    const c = +arg;
    return [`p:${c}`, ...(CITY_CODES.includes(c) ? [`c:${c}`] : []), ...pick(IDS.item.filter((id) => codeOf(id) === c), CITY_CODES.includes(c) ? 2 : 3)];
  }
  return shuffle([...pick(IDS.place, 5), ...pick(IDS.city, 2), ...pick(IDS.item, 2), ...pick(IDS.travel, 1)]);
}
/** 答えの県と、同じ地方から1〜2つ、ほかから残りを選んで4択にする(少しだけ迷うように) */
function prefChoices(code, pool = PREFS.map((p) => p.code)) {
  const others = shuffle(pool).filter((c) => c !== code);
  const close = others.filter((c) => regionOf(c) === regionOf(code)).slice(0, 2);
  return shuffle([code, ...close, ...others.filter((c) => !close.includes(c)).slice(0, 3 - close.length)]);
}
/** 県庁所在地・名産の4択 */
function prefQuestion(id) {
  const code = codeOf(id), p = PREF[code];
  if (id[0] === "c") {
    return {
      code, ask: `${p.name}の<br>${code === 1 ? "道庁" : "県庁"}所在地は？`,
      choices: prefChoices(code, CITY_CODES).map((c) => [String(c), PREF[c].city[0]]), answer: String(code),
      note: (chosen, ok) => `${p.city[0]}（${p.city[1]}）。${chosen === null || ok ? "" : `${PREF[+chosen].city[0]}は${PREF[+chosen].name}。`}`,
    };
  }
  const item = ITEMS[id];
  return {
    code, ask: `<span class="big">${item.emoji}</span><br>「${item.name}」<br>といえば、どこ？`,
    choices: prefChoices(code).map((c) => [String(c), PREF[c].name]), answer: String(code),
    note: () => `${item.desc}。${p.name}は${regionOf(code).name}地方。`.replace("北海道は北海道地方。", ""),
  };
}
/** 記録・結果に出す [リンク, 名前]。もう存在しない問題なら null */
function describe(id) {
  const k = id[0];
  if (k === "r") { const r = regionById(id.slice(2)); return r ? [id === "r:hokkaido" ? "#/p/1" : `#/r/${r.id}`, r.name] : null; }
  if ("wyt".includes(k)) return tkDescribe(id);
  if ("sal".includes(k)) { const q = TRAVEL_Q[id]; return q ? [`#/p/${q.code}`, q.kind === "l" ? q.label : `${q.label}・${PREF[q.code].name}`] : null; }
  const c = codeOf(id), p = PREF[c];
  if (!p) return null;
  if (k === "p") return [`#/p/${c}`, `${p.name}の場所`];
  if (k === "c") return [`#/p/${c}`, `${p.name}・${p.city[0]}`];
  return ITEMS[id] ? [`#/p/${c}`, `${ITEMS[id].name}・${p.name}`] : null;
}

// ---- 地図 ----
function showJapan() {
  app.innerHTML = `<header class="head"><h1>にほん地図さんぽ</h1>${rubyButton()}</header>
    <p class="sub">地方をタップすると、近づいて県が見えます。</p>
    ${layerBar()}
    <div class="map"></div>${railLegend()}
    <div class="chips">${REGIONS.map((r) => `<a href="${r.id === "hokkaido" ? "#/p/1" : `#/r/${r.id}`}"><i class="dot" style="--c:${r.color}"></i>${r.name}</a>`).join("")}<a href="#/t">🗼 東京23区と山手線</a></div>
    <div class="stack"><a class="btn" href="#/play/mix">おまかせで練習（10問）</a><a class="btn quiet" href="#/play/region">8つの地方から練習</a></div>
    <p class="sub" style="margin-top:16px">一部の小さな島は省略しています。地図: Natural Earth／鉄道・空港・東京23区: © OpenStreetMap contributors</p>`;
  drawMap($(".map"), {
    view: "japan", layers: true, labels: "region", label: "日本地図", fill: (c) => regionOf(c).color,
    onTap: (c) => go(c === 1 ? "/p/1" : c === 47 ? "/p/47" : `/r/${regionOf(c).id}`),
  });
}

function showRegion(id) {
  const r = regionById(id);
  if (!r) return go("/");
  app.style.setProperty("--tint", r.color);
  app.innerHTML = `${head(`<h1>${r.name}地方</h1><span class="sub">${r.codes.length}県</span>`, "#/")}
    ${layerBar()}
    <div class="map"></div>${railLegend(r.codes)}
    <p class="tip"><b>ならび方</b><br>${r.tip}</p>
    <h2>県をえらぶ</h2>
    <div class="chips">${r.codes.map((c) => `<a href="#/p/${c}"><i class="dot" style="--c:${levelColor(`p:${c}`)}"></i>${PREF[c].name}</a>`).join("")}</div>
    <p class="sub" style="margin-top:8px">丸の色は、場所の覚え具合です。</p>
    <div class="stack"><a class="btn" href="#/play/area-${id}">${r.name}の場所を練習</a></div>`;
  if (id === "kanto") $("h1 + .sub").textContent = "1都6県";
  if (id === "kinki") $("h1 + .sub").textContent = "2府5県";
  const opts = {
    view: id, layers: true, labels: "pref", label: `${r.name}地方の地図`, fill: (c) => (r.codes.includes(c) ? r.color : LAND),
    onTap: (c) => go(`/p/${c}`),
    // 日本全体の中で、この地方がどこにあるか
    locate: () => ({
      view: "japan", alt: true, layers: true, labels: "region", label: `日本地図の中の${r.name}`, fill: (c) => (r.codes.includes(c) ? r.color : LAND),
      onTap: (c) => go(`/p/${c}`), locateText: "くわしい地図に戻る", locate: () => opts,
    }),
  };
  drawMap($(".map"), opts);
}

function showPref(code) {
  const p = PREF[code];
  if (!p) return go("/");
  const r = regionOf(code), m = MAP.prefs[code];
  const hasIslands = [13, 46, 47].includes(code);
  let on = -1, full = false;
  app.style.setProperty("--tint", r.color);
  const prev = PREF[code - 1], next = PREF[code + 1];
  app.innerHTML = `${head(`<div class="pref-name"><h1>${p.name}</h1><span class="sub">${p.yomi}</span></div><span class="sub">${r.name}</span>`, code === 1 ? "#/" : `#/r/${r.id}`)}
    <p class="catch">${p.catch}</p>
    ${layerBar()}
    <div class="map">${hasIslands ? `<button class="map-btn"></button>` : ""}</div>${railLegend([code])}
    ${code === 13 ? `<div class="stack" style="margin:4px 0 12px"><a class="btn" href="#/t">🗼 23区と山手線をくわしく見る</a></div>` : ""}
    <p class="tip"><b>場所の覚え方</b><br>${p.where}</p>
    <h2>県庁所在地</h2>
    <div class="city"><span class="star">★</span><p><b>${p.city[0]}</b><br><span class="sub">${p.city[1]}${CITY_CODES.includes(code) ? "　県名とちがうので注意" : ""}</span></p></div>
    <h2>有名なもの</h2>
    <ul class="items">${p.sights.map(([e, n, d], i) => `<li><button class="item" data-i="${i}"><span class="e">${e}</span><span><b>${plain(n)}</b><small>${d}</small></span><span class="no">${i + 1}</span></button></li>`).join("")}</ul>
    <h2>名産・食べもの</h2>
    <ul class="items">${p.foods.map(([e, n, d]) => `<li class="item"><span class="e">${e}</span><span><b>${plain(n)}</b><small>${d}</small></span></li>`).join("")}</ul>
    ${accessSection(code)}
    ${m.near.length ? `<h2>陸でつながるおとなり</h2><div class="chips">${m.near.map((c) => `<a href="#/p/${c}"><i class="dot" style="--c:${regionOf(c).color}"></i>${PREF[c].name}</a>`).join("")}</div>` : ""}
    <div class="stack"><a class="btn" href="#/play/pref-${code}">${shortName(code)}をおさらい</a></div>
    <div class="pager">${prev ? `<a href="#/p/${prev.code}">‹ ${prev.name}</a>` : "<span></span>"}${next ? `<a href="#/p/${next.code}">${next.name} ›</a>` : ""}</div>`;
  if (code === 1) $(".city").previousElementSibling.textContent = "道庁所在地";
  if (code === 13) $(".city").previousElementSibling.textContent = "都庁のある場所";
  if (code === 26 || code === 27) $(".city").previousElementSibling.textContent = "府庁所在地";
  if (code === 1) $(".city .sub").textContent = p.city[1];

  const mapOptions = (still) => ({
      view: code, layers: true, full, still, labels: full ? null : "near", label: `${p.name}の地図`, fill: (c) => (c === code ? r.color : LAND),
      locate: () => ({
        view: "japan", alt: true, layers: true, labels: [code], label: `日本地図の中の${p.name}`,
        fill: (c) => (c === code ? r.color : r.codes.includes(c) ? `${r.color}66` : LAND),
        onTap: (c) => go(`/p/${c}`), locateText: "くわしい地図に戻る", locate: () => mapOptions(false),
      }),
      pins: [{ lat: p.city[2], lon: p.city[3], text: "★", city: true }, ...p.sights.map((s, i) => ({ lat: s[3], lon: s[4], text: i + 1, on: i === on }))],
      onPin: (i) => (i ? select(i - 1, true) : $(".city").scrollIntoView({ block: "center", behavior: "smooth" })),
      onTap: (c) => c !== code && go(`/p/${c}`),
  });
  const paint = (still) => {
    drawMap($(".map"), mapOptions(still));
    app.querySelectorAll("button.item").forEach((b, i) => b.classList.toggle("on", i === on));
    const b = $(".map-btn");
    if (b) b.textContent = full ? "もとに戻す" : "遠くの島まで見る";
  };
  const select = (i, scroll) => {
    on = i;
    const [x, y] = project(p.sights[i][3], p.sights[i][4]);
    const far = x < m.box[0] - 25 || x > m.box[2] + 25 || y < m.box[1] - 25 || y > m.box[3] + 25;
    const change = hasIslands && far !== full && (far || full);
    if (change) full = far;
    paint(!change);
    (scroll ? $(`[data-i="${i}"]`) : $(".map")).scrollIntoView({ block: "center", behavior: "smooth" });
  };
  if (hasIslands) $(".map-btn").onclick = () => { full = !full; paint(); };
  app.querySelectorAll("button.item").forEach((b) => { b.onclick = () => select(+b.dataset.i); });
  paint();
}

// ---- 練習 ----
function showQuizMenu() {
  const row = (href, e, name, desc) => `<li><a class="item" href="#/play/${href}"><span class="e">${e}</span><span><b>${name}</b><small>${desc}</small></span></a></li>`;
  app.innerHTML = `<header class="head"><h1>練習</h1></header>
    <p class="sub">まちがえたものほど、先に出てきます。</p>
    <div class="stack"><a class="btn" href="#/play/mix">おまかせ10問</a></div>
    <h2>場所をおぼえる</h2>
    <ul class="items">${row("region", "🗾", "8つの地方", "まずはここから。ざっくり位置をつかむ")}${row("place", "📍", "全国の都道府県", "地方に近づいてから、県をタップ")}</ul>
    <h2>地方ごとに練習</h2>
    <div class="chips">${REGIONS.slice(1).map((r) => `<a href="#/play/area-${r.id}"><i class="dot" style="--c:${r.color}"></i>${r.name}</a>`).join("")}</div>
    <h2>中身をおぼえる</h2>
    <ul class="items">${row("city", "🏛️", "県庁所在地", `県名とちがう${CITY_CODES.length}か所。ほかは県名とほぼ同じ`)}${row("item", "🎁", "名産・有名なもの", "どの都道府県のものかを4つから選ぶ")}${row("travel", "🚄", "新幹線と空港", "駅や空港がどの県にあるか、その県にどの新幹線の駅があるか")}</ul>
    <h2>東京をくわしく</h2>
    <ul class="items">${row("ward", "🗺️", "23区の場所", "区の名前を聞かれたら、地図でタップ")}${row("yama", "🟢", "山手線の駅", "輪のどこにある駅かをタップ")}${row("spot", "🗼", "23区の名所", "名所が何区にあるかを4つから選ぶ")}</ul>`;
}

function play(mode) {
  const queue = buildQuizSafe(mode);
  if (!queue) return go("/quiz");
  const total = queue.length, missed = new Set();
  let at = 0, right = 0;
  const exit = mode.startsWith("pref-") ? `#/p/${mode.slice(5)}` : mode.startsWith("area-") ? `#/r/${mode.slice(5)}` : mode === "region" ? "#/" : ["ward", "yama", "spot", "tokyo"].includes(mode) ? "#/t" : "#/quiz";
  document.body.classList.add("playing");

  function next() {
    if (at >= queue.length) return finish();
    const id = queue[at], again = at >= total;
    app.innerHTML = `${head(`<div class="bar"><i style="width:${(at / queue.length) * 100}%"></i></div><span class="sub">${again ? "もう一度" : `${at + 1} / ${total}`}</span>`, exit)}<div id="q"></div>`;
    scrollTo(0, 0);
    const ask = id[0] === "r" || id[0] === "p" ? askMap : "wy".includes(id[0]) ? (i, d) => askTokyo(i, $("#q"), d) : askChoice;
    ask(id, (ok, title, note, extra) => {
      if (!again) { record(id, ok); if (ok) right++; }
      if (!ok && !again) { missed.add(id); queue.push(id); }
      at++;
      $("#q").insertAdjacentHTML("beforeend", `<div class="result ${ok ? "" : "ng"}" role="status"><h3>${title}</h3><p>${note}</p><button class="btn">${at >= queue.length ? "結果を見る" : "次へ"}</button></div>`);
      extra?.();
      $(".result .btn").onclick = next;
      $(".result").scrollIntoView({ block: "end", behavior: "smooth" });
    });
  }

  function askMap(id, done) {
    const isRegion = id[0] === "r";
    const answer = isRegion ? id.slice(2) : codeOf(id);
    const name = isRegion ? regionById(answer).name + (answer === "hokkaido" ? "" : "地方") : PREF[answer].name;
    const fixed = mode.startsWith("area-") ? mode.slice(5) : null;
    $("#q").innerHTML = `<p class="ask">${name}はどこ？<small></small></p><div class="map"></div><button class="skip">わからない</button>`;
    const hint = $(".ask small"), host = $(".map");
    const finishMap = (ok, tapped) => {
      const r = isRegion ? regionById(answer) : regionOf(answer);
      const color = (c) => {
        if (isRegion) return r.codes.includes(c) ? OK : regionOf(c).id === tapped ? NG : LAND;
        return c === answer ? OK : c === tapped ? NG : r.codes.includes(c) ? "#fff8e6" : LAND;
      };
      hint.textContent = "";
      $(".skip")?.remove();
      drawMap(host, { view: isRegion ? "japan" : r.id, still: isRegion || !!fixed, labels: isRegion ? "region" : "pref", fill: color, maxHeight: 0.46 });
      const said = tapped === null ? "" : isRegion ? regionById(tapped).name : PREF[tapped].name;
      done(ok, ok ? "正解！" : tapped === null ? `答えは${name}` : `そこは${said}`, isRegion ? r.tip : PREF[answer].where);
    };
    const wide = () => {
      hint.textContent = isRegion ? "地図をタップ" : "まず、ありそうな地方をタップ";
      host.querySelector(".map-btn")?.remove();
      drawMap(host, {
        view: "japan", fill: (c) => regionOf(c).color,
        onTap: (c) => {
          const rid = regionOf(c).id;
          if (isRegion) return finishMap(rid === answer, rid);
          if (c === 1) return finishMap(answer === 1, 1);
          near(rid);
        },
      });
    };
    const near = (rid) => {
      hint.textContent = "県をタップ";
      const r = regionById(rid);
      if (!fixed) {
        host.insertAdjacentHTML("beforeend", `<button class="map-btn">全国に戻る</button>`);
        host.querySelector(".map-btn").onclick = wide;
      }
      drawMap(host, {
        view: rid, fill: (c) => (r.codes.includes(c) ? r.color : LAND),
        onTap: (c) => {
          if (!r.codes.includes(c)) return;
          host.querySelector(".map-btn")?.remove();
          finishMap(c === answer, c);
        },
      });
    };
    $(".skip").onclick = () => { host.querySelector(".map-btn")?.remove(); finishMap(false, null); };
    fixed ? near(fixed) : wide();
  }

  function askChoice(id, done) {
    const q = "ci".includes(id[0]) ? prefQuestion(id) : id[0] === "t" ? tokyoQuestion(id) : travelQuestion(id, prefChoices);
    $("#q").innerHTML = `<p class="ask">${q.ask}</p>
      <div class="answers">${q.choices.map(([k, text]) => `<button class="answer" data-k="${k}">${text}</button>`).join("")}</div>
      <button class="skip">わからない</button>`;
    const labelOf = (k) => q.choices.find((c) => c[0] === k)[1];
    // chosen: えらんだ選択肢のキー。「わからない」のときは null
    const reveal = (chosen) => {
      app.querySelectorAll(".answer").forEach((x) => { x.disabled = true; if (x.dataset.k === q.answer) x.classList.add("ok"); });
      $(".skip").remove();
      const ok = chosen === q.answer;
      if (chosen !== null && !ok) app.querySelector(`.answer[data-k="${chosen}"]`).classList.add("ng");
      done(ok, ok ? "正解！" : `答えは${labelOf(q.answer)}`, q.note(chosen, ok), () => {
        // 場所と結びつけて覚えられるよう、毎回地図も見せる
        $(".result p").insertAdjacentHTML("afterend", `<div class="map"></div>`);
        if (q.tokyo) {
          const { ward, pin } = q.tokyo;
          return drawTokyo($(".result .map"), {
            mode: "ward", still: true, pinch: false, maxHeight: 0.36, stLabels: "none", label: `${ward}の場所`,
            pins: pin ? [{ x: pin[0], y: pin[1], cls: "on", r: 7 }] : [], fill: (n) => (n === ward ? tkGroup(n).color : "#f4f1ea"),
          });
        }
        const code = q.code, r = regionOf(code);
        drawMap($(".result .map"), {
          view: r.id, still: true, pinch: false, labels: "pref", maxHeight: 0.36, label: `${PREF[code].name}の場所`,
          force: q.force, pins: q.pin && code !== 47 ? [q.pin] : undefined,
          fill: (c) => (c === code ? r.color : regionOf(c) === r ? "#f7faf9" : LAND),
        });
      });
    };
    app.querySelectorAll(".answer").forEach((b) => { b.onclick = () => reveal(b.dataset.k); });
    $(".skip").onclick = () => reveal(null);
  }

  function finish() {
    const names = [...missed].map(describe).filter(Boolean);
    app.innerHTML = `${head("<h1>おつかれさま</h1>", exit)}
      <p class="ask">${total}問中 ${right}問 正解</p>
      ${names.length ? `<h2>見直しておこう</h2><div class="chips">${names.map(([h, n]) => `<a href="${h}">${n}</a>`).join("")}</div>` : `<p style="text-align:center">全部わかりました。日をおいてもう一度やると定着します。</p>`}
      <div class="stack"><button class="btn" id="again">もう一度</button><a class="btn quiet" href="${exit}">おわる</a></div>`;
    $("#again").onclick = () => play(mode);
    scrollTo(0, 0);
  }
  next();
}
function buildQuizSafe(mode) {
  const [kind, arg] = mode.split("-");
  if (kind === "area" ? !regionById(arg) : kind === "pref" ? !PREF[arg] : !["region", "place", "city", "item", "travel", "ward", "yama", "spot", "tokyo", "mix"].includes(kind)) return null;
  return buildQuiz(mode);
}

// ---- 一覧 ----
function showList() {
  app.innerHTML = `<header class="head"><h1>県をさがす</h1></header>
    <input class="search" type="search" enterkeyhint="search" placeholder="県名・よみ・県庁所在地・地方" aria-label="県をさがす" autocomplete="off" autocapitalize="off" spellcheck="false">
    <p class="sub" style="margin:8px 2px 0">右の丸は、場所の覚え具合です。</p>
    <div id="found"></div>`;
  const kana = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/\s/g, "");
  const row = (p) => `<li><a class="item" href="#/p/${p.code}"><span class="e"><i class="dot" style="--c:${regionOf(p.code).color}"></i></span>
    <span><b class="norb">${p.name}</b><small>${p.yomi}・${p.city[0]}</small></span><i class="dot" style="--c:${levelColor(`p:${p.code}`)}"></i></a></li>`;
  const render = (text) => {
    const k = kana(text);
    const found = $("#found");
    if (!k) {
      found.innerHTML = REGIONS.map((r) => `<h2>${r.name}</h2><ul class="items">${r.codes.map((c) => row(PREF[c])).join("")}</ul>`).join("");
      return;
    }
    const hit = PREFS.filter((p) => [p.name, kana(p.yomi), p.city[0], kana(p.city[1]), regionOf(p.code).name].some((t) => t.includes(k)));
    found.innerHTML = hit.length ? `<h2>${hit.length}件</h2><ul class="items">${hit.map(row).join("")}</ul>` : `<p class="sub" style="margin-top:20px">見つかりませんでした。ひらがなでも探せます。</p>`;
  };
  $(".search").oninput = (e) => render(e.target.value);
  render("");
}

// ---- 記録 ----
function showLog() {
  const meter = (name, ids) => {
    const n = ids.filter((id) => level(id) >= 3).length;
    return `<div class="meter"><span>${name}</span><div class="bar"><i style="width:${(n / ids.length) * 100}%"></i></div><span>${n} / ${ids.length}</span></div>`;
  };
  const weak = Object.keys(log).filter((id) => level(id) === 1 && id[0] !== "r").map(describe).filter(Boolean);
  app.innerHTML = `<header class="head"><h1>記録</h1></header>
    <p class="sub">場所の覚え具合です。県をタップすると中を見られます。</p>
    <div class="map"></div>
    <div class="legend">${LEVELS.map(([c, n]) => `<span><i class="dot" style="--c:${c}"></i>${n}</span>`).join("")}</div>
    <h2>おぼえた数</h2>
    ${meter("8つの地方", IDS.region)}${meter("県の場所", IDS.place)}${meter("県庁所在地", IDS.city)}${meter("名産・名所", IDS.item)}${meter("新幹線・空港", IDS.travel)}${meter("東京23区・山手線", IDS.tokyo)}
    <p class="sub">2回続けて正解すると「おぼえた」になります。</p>
    <h2>いまの苦手</h2>
    ${weak.length ? `<div class="chips">${weak.slice(0, 20).map(([href, name]) => `<a href="${href}">${name}</a>`).join("")}</div>` : `<p class="sub">まだありません。練習でまちがえたものが、ここに並びます。</p>`}
    <h2>表示</h2>${rubyButton()}
    <button class="text-btn">記録をすべて消す</button>`;
  drawMap($(".map"), { view: "japan", label: "覚え具合の地図", fill: (c) => levelColor(`p:${c}`), onTap: (c) => go(`/p/${c}`) });
  $(".text-btn").onclick = () => { if (confirm("練習の記録をすべて消します。元には戻せません。よろしいですか？")) { resetLog(); showLog(); } };
}

// ---- 画面の切り替え ----
function route() {
  const [, page = "", arg = ""] = location.hash.split("/");
  document.body.classList.remove("playing");
  if (page === "r") showRegion(arg);
  else if (page === "p") showPref(+arg);
  else if (page === "quiz") showQuizMenu();
  else if (page === "play") play(arg);
  else if (page === "log") showLog();
  else if (page === "list") showList();
  else if (page === "t") showTokyo(arg);
  else showJapan();
  const tab = ["quiz", "log", "list"].includes(page) ? page : "map";
  document.querySelectorAll("#tabs a").forEach((a) => (a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(() => {});
