// 地図の描画。MAP(data/map.js)の座標は経度1度=100単位のメルカトル図法。
const REGIONS = [
  { id: "hokkaido", name: "北海道", color: "#8fb8de", codes: [1], tip: "地方まるごとで1つの「道」。日本のいちばん北。" },
  { id: "tohoku", name: "東北", color: "#83c9b0", codes: [2, 3, 4, 5, 6, 7], tip: "いちばん上が青森。その下は左右2列で「秋田・岩手」「山形・宮城」。いちばん下に横長の福島。" },
  { id: "kanto", name: "関東", color: "#f0c264", codes: [8, 9, 10, 11, 12, 13, 14], tip: "上の段は左から群馬・栃木・茨城。その下に埼玉・東京・神奈川が縦に並ぶ。右下の半島が千葉。" },
  { id: "chubu", name: "中部", color: "#eb9f82", codes: [15, 16, 17, 18, 19, 20, 21, 22, 23], tip: "日本海側は右から新潟・富山・石川・福井。まんなかの山側に山梨・長野・岐阜。太平洋側は右から静岡・愛知。" },
  { id: "kinki", name: "近畿", color: "#c3a3dc", codes: [24, 25, 26, 27, 28, 29, 30], tip: "上の段は左から兵庫・京都・滋賀。下の段は左から大阪・奈良・三重。いちばん下が和歌山。" },
  { id: "chugoku", name: "中国", color: "#a8ca6c", codes: [31, 32, 33, 34, 35], tip: "上の日本海側は左から島根・鳥取。下の瀬戸内海側は左から広島・岡山。左端が山口。" },
  { id: "shikoku", name: "四国", color: "#f3a6b6", codes: [36, 37, 38, 39], tip: "上は左から愛媛・香川。下は左から高知・徳島。4つがぐるりと輪に並ぶ。" },
  { id: "kyushu", name: "九州・沖縄", color: "#6fc0d0", codes: [40, 41, 42, 43, 44, 45, 46, 47], tip: "上は左から長崎・佐賀・福岡・大分。まんなか左が熊本、右下が宮崎、いちばん下が鹿児島。沖縄はずっと南西の海の上。" },
];
const PREF = Object.fromEntries(PREFS.map((p) => [p.code, p]));
const regionOf = (code) => REGIONS.find((r) => r.codes.includes(code));
const shortName = (code) => (code === 1 ? "北海道" : PREF[code].name.slice(0, -1));

const JAPAN_BOX = [650, 60, 2690, 2030];
// 沖縄を入れる枠 [x, y, 幅, 高さ]
const INSET = { japan: [690, 420, 430, 430], kyushu: [560, 1840, 190, 190] };

function project(lat, lon) {
  const y = (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
  return [(lon - 122) * 100, (52 - y) * 100];
}

/** 箱を余白つきで、表示枠の縦横比に合わせて広げる → [x, y, w, h] */
function fit([x0, y0, x1, y1], ratio, pad) {
  let w = (x1 - x0) * (1 + pad), h = (y1 - y0) * (1 + pad);
  if (w / h < ratio) w = h * ratio; else h = w / ratio;
  return [(x0 + x1 - w) / 2, (y0 + y1 - h) / 2, w, h];
}

/** 近すぎるピン同士を min px 離す */
function spread(pins, min) {
  for (let n = 0; n < 60; n++) {
    for (const a of pins) for (const b of pins) {
      if (a === b) continue;
      const dx = b.px - a.px || 0.1, dy = b.py - a.py || 0.1, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const m = (min - d) / 2 / d;
      a.px -= dx * m; a.py -= dy * m; b.px += dx * m; b.py += dy * m;
    }
  }
}

let lastView = null; // 直前の表示範囲。画面を移ったとき、そこから寄る・引く

/**
 * 地図を host に描く。
 * o.view: "japan" | 地方id | 県番号,  o.full: 離島まで表示,  o.fill(code): 色
 * o.labels: "region" | "pref" | "near" | 県番号の配列 | なし
 * o.layers: 新幹線・空港を重ねる(表示は画面のボタンで切りかえ)  o.force: ["rail"|"air"] いつも表示
 * o.locate: 「日本全体で見る」を押したときに描く地図の設定を返す関数(なければボタンなし)
 * o.pins: [{lat, lon, text, city, on}],  o.onTap(code),  o.onPin(index)
 */
function drawMap(host, o) {
  const W = host.clientWidth;
  const H = Math.round(Math.min(W, innerHeight * (o.maxHeight || 0.56)));
  host.style.height = H + "px";
  const isPref = typeof o.view === "number";
  const box = o.view === "japan" ? JAPAN_BOX : isPref ? MAP.prefs[o.view][o.full ? "full" : "box"] : MAP.regions[o.view];
  const vb = fit(box, W / H, o.view === "japan" ? 0.02 : isPref ? 0.3 : 0.12);
  const k = vb[2] / W; // 1px あたりの地図単位
  const inset = INSET[o.view];
  const land = (code) => `<path class="${o.onTap ? "tap" : ""}" data-code="${code}" fill="${o.fill(code)}" d="${MAP.prefs[code].d}"/>`;

  let s = PREFS.filter((p) => !(inset && p.code === 47)).map((p) => land(p.code)).join("");
  s += `<path class="lake" d="${MAP.biwa}"/>`;
  let place = (code) => MAP.prefs[code].label;
  let okinawa = null; // 沖縄を別枠に描くときの変換
  if (inset) {
    const [x, y, w, h] = inset;
    const [ax, ay, bx, by] = MAP.prefs[47].box;
    const z = Math.min(w / (bx - ax), h / (by - ay)) * 0.72;
    const tx = x + w / 2 - ((ax + bx) / 2) * z, ty = y + h / 2 - ((ay + by) / 2) * z;
    s += `<clipPath id="in"><rect x="${x}" y="${y}" width="${w}" height="${h}" data-rx="8"/></clipPath>
      <g clip-path="url(#in)"><rect class="frame ${o.onTap ? "tap" : ""}" data-code="47" x="${x}" y="${y}" width="${w}" height="${h}" data-rx="8"/>
      <g transform="translate(${tx} ${ty}) scale(${z})">${land(47)}</g></g>`;
    okinawa = { z, tx, ty };
    const old = place;
    place = (code) => (code === 47 ? [x + w / 2, y + h - 11 * k] : old(code));
  }
  if (o.layers || o.force) s += layerSvg(okinawa);
  const text = (x, y, t, size, cls = "") => `<text class="${cls}" x="${x}" y="${y}" data-fs="${size}" data-sw="3.5">${t}</text>`;
  if (o.labels === "region") {
    for (const r of REGIONS) {
      const ps = r.codes.filter((c) => c !== 47).map(place);
      s += text(ps.reduce((a, p) => a + p[0], 0) / ps.length, ps.reduce((a, p) => a + p[1], 0) / ps.length, r.id === "kyushu" ? "九州" : r.name, 14);
    }
    s += text(...place(47), "沖縄", 12);
  } else if (o.labels) {
    const codes = Array.isArray(o.labels) ? o.labels : o.labels === "near" ? MAP.prefs[o.view].near : regionById(o.view).codes;
    for (const c of codes) s += text(...place(c), shortName(c), o.labels === "near" ? 12 : 13.5, o.labels === "near" ? "near" : "");
  }
  const pins = (o.pins || []).map((p, i) => {
    const [x, y] = p.x != null ? [p.x, p.y] : project(p.lat, p.lon);
    return { ...p, i, x, y, px: (x - vb[0]) / k, py: (y - vb[1]) / k };
  }).filter((p) => p.px > 0 && p.px < W && p.py > 0 && p.py < H);
  spread(pins, 27);
  for (const p of pins) {
    const x = vb[0] + p.px * k, y = vb[1] + p.py * k;
    s += `<line class="lead" x1="${p.x}" y1="${p.y}" x2="${x}" y2="${y}" data-sw="1.2"/><circle cx="${p.x}" cy="${p.y}" data-r="2.5" fill="#1f3347"/>`;
  }
  for (const p of pins) {
    const x = vb[0] + p.px * k, y = vb[1] + p.py * k;
    s += `<g class="pin ${p.city ? "city" : ""} ${p.on ? "on" : ""}" data-pin="${p.i}"><circle cx="${x}" cy="${y}" data-r="12.5" data-sw="1.5"/><text x="${x}" y="${y}" data-fs="13">${p.text}</text></g>`;
  }

  host.querySelector("svg")?.remove();
  host.querySelector(".zoom-btn")?.remove();
  host.toggleAttribute("data-alt", !!o.alt);
  const cls = [o.layers || o.force ? "has-layers" : "", ...(o.force || []).map((f) => `force-${f}`)].join(" ");
  host.insertAdjacentHTML("afterbegin", `<svg class="${cls}" role="img" aria-label="${o.label || "地図"}">${s}</svg>`);
  const svg = host.firstElementChild;
  tween(svg, lastView && !o.still ? lastView : vb, vb, W);
  lastView = vb;
  if (o.pinch !== false) gestures(host, svg, W, H, vb, o);

  svg.onclick = (e) => {
    const pin = e.target.closest("[data-pin]");
    if (pin && o.onPin) return o.onPin(+pin.dataset.pin);
    if (!o.onTap) return;
    // 小さな県や島でも押しやすいよう、海を押したら近くの陸を探す
    let hit = e.target.closest("[data-code]");
    for (const r of [8, 15, 22]) for (let a = 0; a < 8 && !hit; a++) {
      const el = document.elementFromPoint(e.clientX + r * Math.cos((a * Math.PI) / 4), e.clientY + r * Math.sin((a * Math.PI) / 4));
      if (el && svg.contains(el)) hit = el.closest("[data-code]");
    }
    if (hit) o.onTap(+hit.dataset.code);
  };
}
/** 新幹線・特急・空港の層。表示するかどうかは CSS(body の show-rail / show-air)で決める */
function layerSvg(okinawa) {
  const move = (x, y, code) => (okinawa && code === 47 ? [okinawa.tx + x * okinawa.z, okinawa.ty + y * okinawa.z] : [x, y]);
  const lines = TRANSIT.lines;
  let paths = "", dots = "", names = "", air = "";
  // 特急を下に、新幹線を上に描く
  for (const l of [...lines].sort((a, b) => (b.kind === "ltd") - (a.kind === "ltd"))) {
    let d = l.d;
    if (okinawa && l.stations.every((st) => st[3] === 47)) {
      d = d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => move(+x, +y, 47).map((v) => v.toFixed(1)).join(" "));
    }
    paths += `<path class="rail-case ${l.kind}" d="${d}"/><path class="rail-line ${l.kind}" style="stroke:${l.color}" d="${d}"/>`;
  }
  // 混みあう所だけ、名前を左(w)や上(n)に出す
  const SIDE = { 新横浜: "w", 新神戸: "w", 博多: "w", 長崎: "w", KIX: "w", ITM: "n", FUK: "n" };
  const at = (key, dx) => (SIDE[key] === "w" ? `text-anchor="end" data-dx="${-dx}"` : SIDE[key] === "n" ? `text-anchor="middle" data-dy="${-dx - 3}"` : `data-dx="${dx}"`);
  // 駅は新幹線の色を優先する(同じ駅は1回だけ)
  const seen = new Set();
  for (const l of lines) for (const [name, x0, y0, code, major] of l.stations) {
    if (seen.has(name + code)) continue;
    seen.add(name + code);
    const [x, y] = move(x0, y0, code), ltd = l.kind === "ltd";
    dots += `<circle class="st" cx="${x}" cy="${y}" style="stroke:${l.color}" data-r="${major ? 3.4 : ltd ? 2.2 : 2.6}" data-sw="${major ? 1.8 : 1.3}" data-maxk="${major ? 99 : ltd ? 1.4 : 2.6}"/>`;
    names += `<text class="st-label" x="${x}" y="${y}" data-fs="${major ? 11 : 10}" data-sw="3" ${at(name, 6)} data-maxk="${major ? 2.4 : 0.75}">${name}</text>`;
  }
  // 羽田・成田、関空・伊丹は近いので、全国の地図では名前を出さない
  const crowded = new Set(["HND", "NRT", "KIX", "ITM"]);
  for (const [iata, , short, x0, y0, code] of TRANSIT.airports) {
    const [x, y] = move(x0, y0, code);
    air += `<g class="ap"><circle cx="${x}" cy="${y}" data-r="8" data-sw="1.5"/><text class="ap-icon" x="${x}" y="${y}" data-fs="10">✈︎</text>
      <text class="ap-label" x="${x}" y="${y}" data-fs="11.5" data-sw="3" ${at(iata, 11)} data-maxk="${crowded.has(iata) ? 3.2 : 99}">${short}</text></g>`;
  }
  return `<g class="layer rail">${paths}${dots}${names}</g><g class="layer air">${air}</g>`;
}
const regionById = (id) => REGIONS.find((r) => r.id === id);

/** 表示範囲を v にする。文字やピンは、拡大縮小しても画面上の大きさが変わらないよう直す */
function setView(svg, v, W) {
  svg.setAttribute("viewBox", v.join(" "));
  const k = v[2] / W;
  const far = svg._base && v[2] / svg._base[2] > 1.8; // これ以上引くと県名どうしが重なるので隠す
  for (const el of svg.querySelectorAll("[data-fs],[data-sw],[data-r],[data-rx]")) {
    const d = el.dataset;
    // data-maxk: 1pxあたりの地図単位がこれ以下(=十分に近づいた)ときだけ見せる
    if (d.maxk) el.style.display = k <= +d.maxk ? "" : "none";
    else if (el.tagName === "text" && !el.closest(".pin")) el.style.display = far ? "none" : "";
    if (d.dx) el.setAttribute("dx", d.dx * k);
    if (d.dy) el.setAttribute("dy", d.dy * k);
    if (d.fs) el.setAttribute("font-size", d.fs * k);
    if (d.sw) el.setAttribute("stroke-width", d.sw * k);
    if (d.r) el.setAttribute("r", d.r * k);
    if (d.rx) el.setAttribute("rx", d.rx * k);
  }
}

/** from から to へ、なめらかに動かす。途中で指が触れたら止まる */
function tween(svg, from, to, W, onFrame) {
  const token = (svg._tween = (svg._tween || 0) + 1);
  const put = (v) => { setView(svg, v, W); onFrame?.(v); };
  if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return put(to);
  const t0 = performance.now();
  (function step(t) {
    if (svg._tween !== token || !svg.isConnected) return;
    const u = Math.min(1, Math.max(0, (t - t0) / 380)), e = 1 - (1 - u) ** 3;
    put(from.map((a, i) => a + (to[i] - a) * e));
    if (u < 1) requestAnimationFrame(step);
  })(t0);
}

/**
 * ピンチで拡大縮小、指1本のドラッグで移動(パソコンでは Ctrl+ホイール)。
 * 初めの表示のままなら縦スクロールは画面に任せ、動かした後は地図が指を受け持つ。
 */
function gestures(host, svg, W, H, base, o) {
  // o.world: 動ける範囲(23区の地図は別の座標なので、ここを変える)
  const world = o.world || JAPAN_BOX, margin = o.world ? 0 : 80;
  const whole = fit(world, W / H, 0.02);
  const minW = o.minW || 90, maxW = whole[2] * (o.world ? 1 : 1.08);
  const pts = new Map();
  let view = base.slice(), g = null, blockClickUntil = 0;
  svg._base = base;

  const button = document.createElement("button");
  button.className = "zoom-btn";
  host.append(button);
  const atBase = () => Math.abs(view[2] / base[2] - 1) < 0.02 && Math.hypot(view[0] - base[0], view[1] - base[1]) < 6 * (base[2] / W);
  const sync = () => {
    svg.style.touchAction = atBase() ? "pan-y" : "none";
    button.hidden = atBase() && !o.locate;
    button.textContent = atBase() ? o.locateText || "日本全体で見る" : "もとに戻す";
  };
  const put = (x, y, w) => {
    w = Math.min(maxW, Math.max(minW, w));
    const h = (w * H) / W;
    // 地図の中心が日本から遠く離れないようにする
    const cx = Math.min(world[2] + margin, Math.max(world[0] - margin, x + w / 2));
    const cy = Math.min(world[3] + margin, Math.max(world[1] - margin, y + h / 2));
    view = [cx - w / 2, cy - h / 2, w, h];
    setView(svg, view, W);
    sync();
  };
  const grab = () => {
    const a = [...pts.values()];
    if (!a.length) { g = null; return; }
    g = {
      v: view.slice(), active: g ? g.active : false,
      mid: [a.reduce((s, p) => s + p[0], 0) / a.length, a.reduce((s, p) => s + p[1], 0) / a.length],
      dist: a.length > 1 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0,
    };
  };
  /** 指(または中心)が mid から cur に動き、拡大率が scale になったときの表示範囲 */
  const follow = (base0, mid0, mid1, scale) => {
    const r = svg.getBoundingClientRect();
    const w = Math.min(maxW, Math.max(minW, base0[2] * scale));
    const k0 = base0[2] / W, k1 = w / W;
    const mx = base0[0] + (mid0[0] - r.left) * k0, my = base0[1] + (mid0[1] - r.top) * k0;
    put(mx - (mid1[0] - r.left) * k1, my - (mid1[1] - r.top) * k1, w);
  };

  const move = (e) => {
    if (!pts.has(e.pointerId) || !g) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const a = [...pts.values()];
    const mid = [a.reduce((s, p) => s + p[0], 0) / a.length, a.reduce((s, p) => s + p[1], 0) / a.length];
    const scale = a.length > 1 && g.dist > 0 ? g.dist / Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 1;
    // ちょっと触れただけ・縦スクロール中は動かさない
    if (!g.active && Math.hypot(mid[0] - g.mid[0], mid[1] - g.mid[1]) < 10 && Math.abs(scale - 1) < 0.03) return;
    g.active = true;
    follow(g.v, g.mid, mid, scale);
  };
  const up = (e) => {
    if (!pts.delete(e.pointerId)) return;
    if (g && g.active) blockClickUntil = performance.now() + 350; // ドラッグの終わりをタップと間違えない
    if (pts.size) return grab();
    g = null;
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", up);
    sync();
  };
  svg.addEventListener("pointerdown", (e) => {
    svg._tween = (svg._tween || 0) + 1; // 動いている最中なら止める
    view = svg.getAttribute("viewBox").split(" ").map(Number);
    if (!pts.size) {
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    grab();
  });
  svg.addEventListener("click", (e) => {
    if (performance.now() < blockClickUntil) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  svg.addEventListener("wheel", (e) => {
    if (!e.ctrlKey) return; // トラックパッドのピンチは Ctrl つきのホイールとして届く
    e.preventDefault();
    view = svg.getAttribute("viewBox").split(" ").map(Number);
    follow(view, [e.clientX, e.clientY], [e.clientX, e.clientY], Math.exp(e.deltaY * 0.01));
  }, { passive: false });

  button.onclick = () => {
    view = svg.getAttribute("viewBox").split(" ").map(Number);
    if (atBase()) { const n = o.locate(); return (n.draw || drawMap)(host, n); } // 日本地図に描きなおす(その地方だけ色がつく)
    tween(svg, view, base, W, (v) => { view = v; sync(); });
  };
  sync();
}
