"""Natural Earth (パブリックドメイン) の GeoJSON から data/map.js を作る。標準ライブラリのみ。

使い方: python tools/build_map.py <ne_10m_admin_1_states_provinces.geojson> <ne_10m_lakes.geojson>
入手元: https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
"""
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REGIONS = {
    "hokkaido": [1], "tohoku": range(2, 8), "kanto": range(8, 15), "chubu": range(15, 24),
    "kinki": range(24, 31), "chugoku": range(31, 36), "shikoku": range(36, 40), "kyushu": range(40, 48),
}


def project(lon, lat):
    """メルカトル図法。経度1度 = 100単位。data/prefs.js のピンも js/app.js で同じ式を使う。"""
    y = math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))
    return round((lon - 122) * 100, 1), round((52 - y) * 100, 1)


def bbox(points):
    xs, ys = zip(*points)
    return [min(xs), min(ys), max(xs), max(ys)]


def union(boxes):
    a, b, c, d = zip(*boxes)
    return [min(a), min(b), max(c), max(d)]


def polygons(feature):
    g = feature["geometry"]
    return g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]


def area(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def inside(x, y, ring):
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def edge_distance(x, y, ring):
    best = 1e9
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        dx, dy = x2 - x1, y2 - y1
        n = dx * dx + dy * dy
        t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / n)) if n else 0
        best = min(best, math.hypot(x - x1 - t * dx, y - y1 - t * dy))
    return best


def label_point(ring):
    """県名を置く位置: 県の内側で、県境から最も遠い点。"""
    x0, y0, x1, y1 = bbox(ring)
    best = (-1, 0, 0)
    for i in range(1, 40):
        for j in range(1, 40):
            x, y = x0 + (x1 - x0) * i / 40, y0 + (y1 - y0) * j / 40
            if inside(x, y, ring):
                best = max(best, (edge_distance(x, y, ring), x, y))
    return [round(best[1], 1), round(best[2], 1)]


def path(polys):
    return "".join("M" + "L".join(f"{x:g} {y:g}" for x, y in ring[:-1]) + "Z" for p in polys for ring in p)


def is_main(code, lon, lat):
    """県を拡大したとき、最初に画面へ収める範囲。遠い離島は外す。"""
    if code == 13:
        return lat > 35
    if code == 46:
        return lat > 30.1
    if code == 47:
        return 127.2 < lon < 128.35 and 26 < lat < 27
    return True


def main():
    features = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))["features"]
    lakes = json.loads(Path(sys.argv[2]).read_text(encoding="utf8"))["features"]
    raw = {}
    northern = []
    for f in features:
        p = f["properties"]
        if p.get("admin") == "Japan":
            raw[int(p["iso_3166_2"][3:])] = polygons(f)
        elif p.get("admin") == "Russia" and "Sakhal" in (p.get("name") or ""):
            for poly in polygons(f):
                x0, y0, x1, y1 = bbox(poly[0])
                if 145.3 < x0 and x1 < 149 and y1 < 45.6:
                    northern.append(poly)
    # 元データの補正1: 奄美群島が沖縄県に入っているので、鹿児島県へ移す
    amami = [p for p in raw[47] if 128.35 < p[0][0][0] < 131 and p[0][0][1] > 26.9]
    raw[47] = [p for p in raw[47] if p not in amami]
    raw[46] += amami
    # 元データの補正2: 北方領土を、日本の教科書の地図と同じく北海道に含める
    raw[1] += northern
    print("amami", len(amami), "northern", len(northern))

    vertex_owner = {}
    prefs = {}
    for code in sorted(raw):
        geo = raw[code]
        polys = [[[project(*pt[:2]) for pt in ring] for ring in poly] for poly in geo]
        main_polys = [q for g, q in zip(geo, polys) if is_main(code, *g[0][0][:2])]
        # 南鳥島は遠すぎるので「島まで見る」範囲からも外す
        full = [q for g, q in zip(geo, polys) if g[0][0][0] < 150]
        for poly in polys:
            for pt in poly[0]:
                vertex_owner.setdefault(pt, set()).add(code)
        biggest = max(polys, key=lambda q: area(q[0]))
        prefs[code] = {
            "d": path(polys),
            "box": union([bbox(q[0]) for q in main_polys]),
            "full": union([bbox(q[0]) for q in full]),
            "label": label_point(biggest[0]),
            "near": set(),
        }
    shared = {}
    for owners in vertex_owner.values():
        for a in owners:
            for b in owners:
                if a != b:
                    shared[a, b] = shared.get((a, b), 0) + 1
    for (a, b), n in shared.items():
        if n >= 2:
            prefs[a]["near"].add(b)
    # 元データの補正3: 県境が粗く、茨城・栃木・群馬・埼玉が集まる付近の隣接関係が実際と違う
    prefs[8]["near"].discard(10)
    prefs[10]["near"].discard(8)
    prefs[9]["near"].add(11)
    prefs[11]["near"].add(9)
    for v in prefs.values():
        v["near"] = sorted(v["near"])
    regions = {k: union([prefs[c]["box"] for c in cs if c != 47]) for k, cs in REGIONS.items()}
    biwa = next(f for f in lakes if f["properties"]["name"] == "Biwa Ko")
    data = {
        "prefs": prefs,
        "regions": regions,
        "biwa": path([[[project(*pt[:2]) for pt in ring] for ring in poly] for poly in polygons(biwa)]),
    }
    out = ROOT / "data" / "map.js"
    out.write_text("// tools/build_map.py が生成。手で編集しない。地図: Natural Earth (public domain)\nconst MAP = "
                   + json.dumps(data, separators=(",", ":")) + ";\n", encoding="utf8", newline="\n")
    print(out.stat().st_size, "bytes")
    for k, v in prefs.items():
        print(k, v["near"], end="; ")
    print("\n", regions)


if __name__ == "__main__":
    main()
