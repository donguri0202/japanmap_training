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
 * o.labels: "region" | "pref" | "near" | なし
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
  if (inset) {
    const [x, y, w, h] = inset;
    const [ax, ay, bx, by] = MAP.prefs[47].box;
    const z = Math.min(w / (bx - ax), h / (by - ay)) * 0.72;
    const tx = x + w / 2 - ((ax + bx) / 2) * z, ty = y + h / 2 - ((ay + by) / 2) * z;
    s += `<clipPath id="in"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${8 * k}"/></clipPath>
      <g clip-path="url(#in)"><rect class="frame ${o.onTap ? "tap" : ""}" data-code="47" x="${x}" y="${y}" width="${w}" height="${h}" rx="${8 * k}"/>
      <g transform="translate(${tx} ${ty}) scale(${z})">${land(47)}</g></g>`;
    const old = place;
    place = (code) => (code === 47 ? [x + w / 2, y + h - 11 * k] : old(code));
  }
  const text = (x, y, t, size, cls = "") => `<text class="${cls}" x="${x}" y="${y}" font-size="${size * k}" stroke-width="${3.5 * k}">${t}</text>`;
  if (o.labels === "region") {
    for (const r of REGIONS) {
      const ps = r.codes.filter((c) => c !== 47).map(place);
      s += text(ps.reduce((a, p) => a + p[0], 0) / ps.length, ps.reduce((a, p) => a + p[1], 0) / ps.length, r.id === "kyushu" ? "九州" : r.name, 14);
    }
    s += text(...place(47), "沖縄", 12);
  } else if (o.labels) {
    const codes = o.labels === "near" ? MAP.prefs[o.view].near : regionById(o.view).codes;
    for (const c of codes) s += text(...place(c), shortName(c), o.labels === "near" ? 12 : 13.5, o.labels === "near" ? "near" : "");
  }
  const pins = (o.pins || []).map((p, i) => {
    const [x, y] = project(p.lat, p.lon);
    return { ...p, i, x, y, px: (x - vb[0]) / k, py: (y - vb[1]) / k };
  }).filter((p) => p.px > 0 && p.px < W && p.py > 0 && p.py < H);
  spread(pins, 27);
  for (const p of pins) {
    const x = vb[0] + p.px * k, y = vb[1] + p.py * k;
    s += `<line class="lead" x1="${p.x}" y1="${p.y}" x2="${x}" y2="${y}" stroke-width="${1.2 * k}"/><circle cx="${p.x}" cy="${p.y}" r="${2.5 * k}" fill="#1f3347"/>`;
  }
  for (const p of pins) {
    const x = vb[0] + p.px * k, y = vb[1] + p.py * k;
    s += `<g class="pin ${p.city ? "city" : ""} ${p.on ? "on" : ""}" data-pin="${p.i}"><circle cx="${x}" cy="${y}" r="${12.5 * k}" stroke-width="${1.5 * k}"/><text x="${x}" y="${y}" font-size="${13 * k}">${p.text}</text></g>`;
  }

  host.querySelector("svg")?.remove();
  host.insertAdjacentHTML("afterbegin", `<svg role="img" aria-label="${o.label || "地図"}">${s}</svg>`);
  const svg = host.firstElementChild;
  zoom(svg, lastView && !o.still ? lastView : vb, vb);
  lastView = vb;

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
const regionById = (id) => REGIONS.find((r) => r.id === id);

function zoom(svg, from, to) {
  const set = (v) => svg.setAttribute("viewBox", v.join(" "));
  if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return set(to);
  set(from);
  const t0 = performance.now();
  (function step(t) {
    const u = Math.min(1, Math.max(0, (t - t0) / 380)), e = 1 - (1 - u) ** 3;
    set(from.map((a, i) => a + (to[i] - a) * e));
    if (u < 1 && svg.isConnected) requestAnimationFrame(step);
  })(t0);
}
