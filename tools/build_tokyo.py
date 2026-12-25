"""東京23区の地図データ data/tokyo.js を作る。

元データは OpenStreetMap(© OpenStreetMap contributors、ODbL)。Overpass API で取った JSON を使う。
リポジトリには入れていないので、作り直すときは README の手順で取りなおす。

  python -X utf8 tools/build_tokyo.py 区.json 駅.json 海岸線.json

座標: 経度1度 = 2000 単位のメルカトル図法(日本全体の地図とは別の、大きな縮尺)。
"""
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# 描く範囲(南, 西, 北, 東)。海岸線もこの範囲で取る
S, W, N, E = 35.30, 139.45, 35.95, 140.10
SCALE = 2000
TOL = 0.45  # 線を間引くときの許容誤差(単位)。約25m

# 全国地方公共団体コードの順
WARDS = ["千代田区", "中央区", "港区", "新宿区", "文京区", "台東区", "墨田区", "江東区", "品川区", "目黒区", "大田区", "世田谷区",
         "渋谷区", "中野区", "杉並区", "豊島区", "北区", "荒川区", "板橋区", "練馬区", "足立区", "葛飾区", "江戸川区"]
# 公表されている面積(km²、おおよそ)。海を含んでいないかの検査に使う
AREA = {"千代田区": 11.7, "中央区": 10.2, "港区": 20.4, "新宿区": 18.2, "文京区": 11.3, "台東区": 10.1, "墨田区": 13.8, "江東区": 43.0,
        "品川区": 22.8, "目黒区": 14.7, "大田区": 61.9, "世田谷区": 58.1, "渋谷区": 15.1, "中野区": 15.6, "杉並区": 34.1, "豊島区": 13.0,
        "北区": 20.6, "荒川区": 10.2, "板橋区": 32.2, "練馬区": 48.1, "足立区": 53.3, "葛飾区": 34.8, "江戸川区": 49.9}
YAMANOTE = ("東京 有楽町 新橋 浜松町 田町 高輪ゲートウェイ 品川 大崎 五反田 目黒 恵比寿 渋谷 原宿 代々木 新宿 新大久保 "
            "高田馬場 目白 池袋 大塚 巣鴨 駒込 田端 西日暮里 日暮里 鶯谷 上野 御徒町 秋葉原 神田").split()
CHUO = "東京 神田 御茶ノ水 四ツ谷 新宿".split()  # 中央線(快速)。山手線の輪をまっすぐ横切る
# 山手線以外で、名前を覚えておきたい駅
OTHER = ("御茶ノ水 四ツ谷 飯田橋 水道橋 両国 錦糸町 押上 浅草 北千住 赤羽 中野 蒲田 豊洲 月島 新木場 大井町 二子玉川 下北沢 "
         "三軒茶屋 自由が丘 練馬 銀座 築地 表参道 六本木 赤坂 亀有 柴又 葛西臨海公園 羽田空港第1・第2ターミナル お台場海浜公園").split()
SHORT = {"羽田空港第1・第2ターミナル": "羽田空港"}


def merc(lat):
    return math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


Y0 = merc(N)


def proj(lon, lat):
    return ((lon - W) * SCALE, (Y0 - merc(lat)) * SCALE)


def simplify(pts, tol):
    """Douglas-Peucker。両端は必ず残す"""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy) or 1e-9
        best, at = 0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dx * (ay - py) - dy * (ax - px)) / L if (dx or dy) else math.hypot(px - ax, py - ay)
            if d > best:
                best, at = d, i
        if best > tol:
            keep[at] = True
            stack += [(a, at), (at, b)]
    return [p for p, k in zip(pts, keep) if k]


def stitch(segs):
    """線をつないで輪にする。つながらなければ止める"""
    segs = [s[:] for s in segs]
    rings = []
    while segs:
        r = segs.pop()
        while r[0] != r[-1]:
            for i, s in enumerate(segs):
                if s[0] == r[-1]:
                    r += s[1:]
                    break
                if s[-1] == r[-1]:
                    r += s[::-1][1:]
                    break
            else:
                sys.exit(f"輪が閉じません: {r[0]} … {r[-1]}")
            segs.pop(i)
        rings.append(r)
    return rings


def inside(pt, ring):
    x, y = pt
    c = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            c = not c
    return c


def area_km2(ring):
    """投影前の (lon, lat) の輪の面積"""
    kx, ky = 111.32 * math.cos(math.radians(35.68)), 110.95
    a = sum(x1 * kx * y2 * ky - x2 * kx * y1 * ky for (x1, y1), (x2, y2) in zip(ring, ring[1:]))
    return abs(a) / 2


def signed_area(ring):
    return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(ring, ring[1:])) / 2


# ---- 陸の形: 海岸線(陸が進行方向の左)を範囲の枠で切り、枠に沿って閉じる ----
X1, Y1 = proj(E, S)  # 範囲の右下(投影後は y が下向き)
BOX = (0.0, 0.0, X1, Y1)


def clip_segment(p, q):
    """線分 pq の、枠の中にある部分 (t0, t1)。なければ None(Liang-Barsky)"""
    x0, y0, x1, y1 = BOX
    dx, dy = q[0] - p[0], q[1] - p[1]
    t0, t1 = 0.0, 1.0
    for pp, qq in ((-dx, p[0] - x0), (dx, x1 - p[0]), (-dy, p[1] - y0), (dy, y1 - p[1])):
        if pp == 0:
            if qq < 0:
                return None
            continue
        t = qq / pp
        if pp < 0:
            if t > t1:
                return None
            t0 = max(t0, t)
        else:
            if t < t0:
                return None
            t1 = min(t1, t)
    return t0, t1


def boundary_t(pt):
    """枠の上の位置を 0〜4 で。画面で見て反時計回り(左下→右下→右上→左上)"""
    x0, y0, x1, y1 = BOX
    x, y = pt
    e = 1e-6
    if abs(y - y1) < e:
        return (x - x0) / (x1 - x0)
    if abs(x - x1) < e:
        return 1 + (y1 - y) / (y1 - y0)
    if abs(y - y0) < e:
        return 2 + (x1 - x) / (x1 - x0)
    return 3 + (y - y0) / (y1 - y0)


CORNERS = [(1, (BOX[2], BOX[3])), (2, (BOX[2], BOX[1])), (3, (BOX[0], BOX[1])), (4, (BOX[0], BOX[3]))]


def land_rings(coast):
    chains = stitch_open([[proj(p["lon"], p["lat"]) for p in w["geometry"]] for w in coast])
    islands, pieces = [], []
    for c in chains:
        if c[0] == c[-1] and all(BOX[0] < x < BOX[2] and BOX[1] < y < BOX[3] for x, y in c):
            islands.append(c)
            continue
        cur = []
        for p, q in zip(c, c[1:]):
            r = clip_segment(p, q)
            if r is None:
                if cur:
                    pieces.append(cur)
                    cur = []
                continue
            t0, t1 = r
            a = (p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0)
            b = (p[0] + (q[0] - p[0]) * t1, p[1] + (q[1] - p[1]) * t1)
            if not cur:
                cur = [a]
            cur.append(b)
            if t1 < 1:
                pieces.append(cur)
                cur = []
        if cur:
            if c[0] == c[-1] and pieces and pieces[-1][0] == cur[-1]:
                pieces[-1] = cur + pieces[-1][1:]
            else:
                pieces.append(cur)
    pieces = [p for p in pieces if len(p) > 1]
    for p in pieces:
        if not (-0.01 < boundary_t(p[0]) < 4.01 and boundary_t(p[-1]) is not None):
            sys.exit("海岸線の端が枠の上にありません")
    rings, used = [], set()
    for i in range(len(pieces)):
        if i in used:
            continue
        ring, j = [], i
        while True:
            used.add(j)
            ring += pieces[j]
            t_out = boundary_t(pieces[j][-1])
            # 反時計回りに進んで、次に入ってくる海岸線(陸が左になる向き)
            nxt = min((k for k in range(len(pieces))), key=lambda k: (boundary_t(pieces[k][0]) - t_out) % 4)
            t_in = boundary_t(pieces[nxt][0])
            span = (t_in - t_out) % 4
            passed = [((t - t_out) % 4, corner) for t, corner in CORNERS]
            ring += [c for d, c in sorted(passed) if 0 < d < span]
            if nxt == i:
                ring.append(ring[0])
                break
            if nxt in used:
                sys.exit("陸の形が組めません")
            j = nxt
        rings.append(ring)
    return rings + islands


def stitch_open(segs):
    """向きをそろえたまま、端どうしをつなぐ(輪にならないものも返す)"""
    by_start = {}
    for s in segs:
        by_start.setdefault(s[0], []).append(s)
    used, out = set(), []
    ends = {s[-1] for s in segs}
    order = [s for s in segs if s[0] not in ends] + segs  # 端から始まる線を先に
    for s in order:
        if id(s) in used:
            continue
        used.add(id(s))
        c = s[:]
        while c[-1] != c[0]:
            nxt = next((t for t in by_start.get(c[-1], []) if id(t) not in used), None)
            if not nxt:
                break
            used.add(id(nxt))
            c += nxt[1:]
        out.append(c)
    return out


def path(rings, dec=1):
    return "".join("M" + "L".join(f"{x:.{dec}f} {y:.{dec}f}" for x, y in r[:-1]) + "Z" for r in rings)


def label_point(rings_xy, land):
    """いちばん大きい輪の中で、ふちから最も遠い点(陸の上)"""
    big = max(rings_xy, key=lambda r: abs(signed_area(r)))
    xs, ys = [p[0] for p in big], [p[1] for p in big]
    best, at = -1, None
    n = 40
    for i in range(1, n):
        for j in range(1, n):
            pt = (min(xs) + (max(xs) - min(xs)) * i / n, min(ys) + (max(ys) - min(ys)) * j / n)
            if not inside(pt, big) or not any(inside(pt, r) for r in land):
                continue
            d = min(seg_dist(pt, a, b) for a, b in zip(big, big[1:]))
            if d > best:
                best, at = d, pt
    return at


def seg_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)


def main(ward_file, station_file, coast_file):
    rels = {e["tags"]["name"]: e for e in json.loads(Path(ward_file).read_text(encoding="utf8"))["elements"]}
    missing = set(WARDS) - set(rels)
    if missing:
        sys.exit(f"区が足りません: {missing}")
    coast = [w for w in json.loads(Path(coast_file).read_text(encoding="utf8"))["elements"] if w.get("geometry")]
    land = [simplify(r[:-1], TOL) + [r[0]] for r in land_rings(coast)]
    land = [r for r in land if abs(signed_area(r)) > 2]  # ごく小さな島は省く

    # 区の境界: 区どうしで共有する線(way)を1回だけ間引くので、となりの区とすき間ができない
    cache, wards, errors = {}, {}, []
    for name in WARDS:
        segs, segs_ll = [], []
        for m in rels[name]["members"]:
            if m["type"] != "way" or m.get("role") != "outer" or "geometry" not in m:
                continue
            if m["ref"] not in cache:
                ll = [(p["lon"], p["lat"]) for p in m["geometry"]]
                cache[m["ref"]] = (simplify([proj(*p) for p in ll], TOL), ll)
            segs.append(cache[m["ref"]][0])
            segs_ll.append(cache[m["ref"]][1])
        rings = stitch(segs)
        rings_ll = stitch(segs_ll)
        # 海の上を除いた面積(陸の上にある格子点の割合で見積もる)
        a_all = sum(area_km2(r) for r in rings_ll)
        xs = [p[0] for r in rings for p in r]
        ys = [p[1] for r in rings for p in r]
        hit = tot = 0
        n = 60
        for i in range(n):
            for j in range(n):
                pt = (min(xs) + (max(xs) - min(xs)) * (i + .5) / n, min(ys) + (max(ys) - min(ys)) * (j + .5) / n)
                if any(inside(pt, r) for r in rings):
                    tot += 1
                    hit += any(inside(pt, r) for r in land)
        a_land = a_all * hit / max(tot, 1)
        if abs(a_land / AREA[name] - 1) > 0.2:
            errors.append(f"{name}: 陸の面積 {a_land:.1f}km² (公表 {AREA[name]})")
        lp = label_point(rings, land)
        wards[name] = {"d": path(rings), "label": [round(lp[0], 1), round(lp[1], 1)], "box": [round(min(xs), 1), round(min(ys), 1), round(max(xs), 1), round(max(ys), 1)], "_rings": rings}
        print(f"{name}: 面積 {a_all:.1f} → 陸 {a_land:.1f} km² (公表 {AREA[name]})")

    def ward_of(pt):
        hits = [n for n, w in wards.items() if any(inside(pt, r) for r in w["_rings"])]
        return hits[0] if len(hits) == 1 else ""

    # 駅: JRの駅はJRの点を使う。会社ごとの点が別の区に分かれる駅は「何区？」に出さない
    nodes = {}
    for e in json.loads(Path(station_file).read_text(encoding="utf8"))["elements"]:
        nodes.setdefault(e["tags"]["name"], []).append(e)
    stations = {}
    for name in dict.fromkeys(YAMANOTE + OTHER):
        es = nodes.get(name)
        if not es:
            sys.exit(f"駅が見つかりません: {name}")
        jr = [e for e in es if "東日本旅客鉄道" in e["tags"].get("operator", "")]
        e = (jr or es)[0]
        pt = proj(e["lon"], e["lat"])
        ward = ward_of(pt)
        if not ward:
            errors.append(f"{name}駅がどの区にも入りません")
        split = len({ward_of(proj(x["lon"], x["lat"])) for x in es}) > 1
        stations[name] = [SHORT.get(name, name), round(pt[0], 1), round(pt[1], 1), ward, 1 if name in YAMANOTE else 0, 1 if split else 0]

    def line(names, closed):
        pts = [stations[n][1:3] for n in names]
        if closed:
            pts.append(pts[0])
        return "M" + "L".join(f"{x} {y}" for x, y in pts) + ("Z" if closed else "")

    if len(YAMANOTE) != 30:
        errors.append("山手線の駅が30ではありません")
    for name, want in (("品川", "港区"), ("目黒", "品川区"), ("東京", "千代田区"), ("渋谷", "渋谷区"), ("池袋", "豊島区")):
        if stations[name][3] != want:
            errors.append(f"{name}駅は{want}のはず: {stations[name][3]}")

    out = {
        "box": [0, 0, round(X1, 1), round(Y1, 1)],
        "area": [round(min(w["box"][0] for w in wards.values()), 1), round(min(w["box"][1] for w in wards.values()), 1),
                 round(max(w["box"][2] for w in wards.values()), 1), round(max(w["box"][3] for w in wards.values()), 1)],
        "land": path(land),
        "wards": {n: {k: v for k, v in w.items() if k != "_rings"} for n, w in wards.items()},
        "stations": list(stations.values()),
        "yamanote": line(YAMANOTE, True),
        "chuo": line(CHUO, False),
    }
    text = ("// 東京23区の地図(tools/build_tokyo.py が作る。手で直さない)\n"
            "// 元データ: © OpenStreetMap contributors(ODbL)\n"
            "const TOKYO = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    (ROOT / "data" / "tokyo.js").write_text(text, encoding="utf8", newline="\n")
    print(f"data/tokyo.js {len(text.encode())} bytes, 区 {len(wards)}, 駅 {len(stations)}, 陸の輪 {len(land)}")
    for n, s in stations.items():
        if s[5]:
            print(f"  会社で区が分かれる駅: {n}")
    if errors:
        print("要確認:\n  " + "\n  ".join(errors))
        sys.exit(1)
    print("問題なし")


if __name__ == "__main__":
    main(*sys.argv[1:4])
