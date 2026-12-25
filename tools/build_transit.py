"""新幹線・主な特急・空港のデータ data/transit.js を作る。標準ライブラリのみ。

駅の並び順と、どの県の駅かは下の LINES に手で書く(これを正とする)。
座標だけを OpenStreetMap から取る。地図データ © OpenStreetMap contributors (ODbL)。

使い方:
  python tools/build_transit.py <stations.json> <shinkansen.json> <airports.json>
入手(Overpass API, area は日本):
  stations.json   node["railway"="station"]; out;
  shinkansen.json relation["route"="railway"]["name"~"新幹線"]; out geom;
  airports.json   nwr["aeroway"="aerodrome"]["iata"]; out center tags;
"""
import json
import math
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_map import edge_distance, inside, project  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent

# [id, 名前, 種類, 色, OSMの路線(relation)番号, "駅:県番号 ..."]
# 種類: shin=新幹線  mini=ミニ新幹線(在来線を走る)  ltd=特急・在来線(駅を結んだ略図)
LINES = [
    ["tokaido", "東海道新幹線", "shin", "#1c5ab0", 5263977,
     "東京:13 品川:13 新横浜:14 小田原:14 熱海:22 三島:22 新富士:22 静岡:22 掛川:22 浜松:22 豊橋:23 三河安城:23 名古屋:23 岐阜羽島:21 米原:25 京都:26 新大阪:27"],
    ["sanyo", "山陽新幹線", "shin", "#3aa6dc", 1837932,
     "新大阪:27 新神戸:28 西明石:28 姫路:28 相生:28 岡山:33 新倉敷:33 福山:34 新尾道:34 三原:34 東広島:34 広島:34 新岩国:35 徳山:35 新山口:35 厚狭:35 新下関:35 小倉:40 博多:40"],
    ["kyushu", "九州新幹線", "shin", "#e03131", 1565609,
     "博多:40 新鳥栖:41 久留米:40 筑後船小屋:40 新大牟田:40 新玉名:43 熊本:43 新八代:43 新水俣:43 出水:46 川内:46 鹿児島中央:46"],
    ["nishikyushu", "西九州新幹線", "shin", "#f76707", 7356208,
     "武雄温泉:41 嬉野温泉:41 新大村:42 諫早:42 長崎:42"],
    ["tohoku", "東北新幹線", "shin", "#2b8a3e", 1860622,
     "東京:13 上野:13 大宮:11 小山:9 宇都宮:9 那須塩原:9 新白河:7 郡山:7 福島:7 白石蔵王:4 仙台:4 古川:4 くりこま高原:4 一ノ関:3 水沢江刺:3 北上:3 新花巻:3 盛岡:3 いわて沼宮内:3 二戸:3 八戸:2 七戸十和田:2 新青森:2"],
    ["hokkaido", "北海道新幹線", "shin", "#6741d9", 5947648,
     "新青森:2 奥津軽いまべつ:2 木古内:1 新函館北斗:1"],
    ["joetsu", "上越新幹線", "shin", "#f59f00", 1860557,
     "大宮:11 熊谷:11 本庄早稲田:11 高崎:10 上毛高原:10 越後湯沢:15 浦佐:15 長岡:15 燕三条:15 新潟:15"],
    ["hokuriku", "北陸新幹線", "shin", "#c2255c", 1926393,
     "高崎:10 安中榛名:10 軽井沢:20 佐久平:20 上田:20 長野:20 飯山:20 上越妙高:15 糸魚川:15 黒部宇奈月温泉:16 富山:16 新高岡:16 金沢:17 小松:17 加賀温泉:17 芦原温泉:18 福井:18 越前たけふ:18 敦賀:18"],
    ["yamagata", "山形新幹線", "mini", "#8f5b2e", 5361845,
     "福島:7 米沢:6 高畠:6 赤湯:6 かみのやま温泉:6 山形:6 天童:6 さくらんぼ東根:6 村山:6 大石田:6 新庄:6"],
    ["akita", "秋田新幹線", "mini", "#d9480f", 5361971,
     "盛岡:3 雫石:3 田沢湖:5 角館:5 大曲:5 秋田:5"],
    # ---- 新幹線の駅がない県へ向かう、主な特急・在来線(主な駅を結んだ略図) ----
    ["hitachi", "特急ひたち（常磐線）", "ltd", "#495867", None, "上野:13 柏:12 土浦:8 石岡:8 友部:8 水戸:8 勝田:8 日立:8 いわき:7"],
    ["nex", "成田エクスプレス（総武線）", "ltd", "#495867", None, "東京:13 錦糸町:13 船橋:12 千葉:12 佐倉:12 成田:12 成田空港:12"],
    ["azusa", "特急あずさ（中央線）", "ltd", "#495867", None,
     "新宿:13 立川:13 八王子:13 大月:19 塩山:19 山梨市:19 甲府:19 韮崎:19 小淵沢:19 茅野:20 上諏訪:20 塩尻:20 松本:20"],
    ["mie", "快速みえ（関西本線など）", "ltd", "#495867", None, "名古屋:23 桑名:24 四日市:24 津:24 松阪:24 伊勢市:24 鳥羽:24"],
    ["nara", "JR奈良線", "ltd", "#495867", None, "京都:26 宇治:26 木津:26 奈良:29"],
    ["kuroshio", "特急くろしお（阪和線・紀勢本線）", "ltd", "#495867", None,
     "新大阪:27 天王寺:27 日根野:27 和歌山:30 海南:30 御坊:30 紀伊田辺:30 白浜:30"],
    ["haruka", "特急はるか（関西空港へ）", "ltd", "#495867", None, "日根野:27 関西空港:27"],
    ["hakuto", "特急スーパーはくと（智頭急行）", "ltd", "#495867", None, "姫路:28 上郡:28 佐用:28 大原:33 智頭:31 郡家:31 鳥取:31"],
    ["sanin", "山陰本線（特急スーパーまつかぜ）", "ltd", "#495867", None, "鳥取:31 倉吉:31 米子:31 安来:32 松江:32 出雲市:32"],
    ["yakumo", "特急やくも（伯備線）", "ltd", "#495867", None, "岡山:33 倉敷:33 備中高梁:33 新見:33 生山:31 根雨:31 米子:31"],
    ["marine", "快速マリンライナー（瀬戸大橋線）", "ltd", "#495867", None, "岡山:33 茶屋町:33 児島:33 坂出:37 高松:37"],
    ["shiokaze", "特急しおかぜ（予讃線）", "ltd", "#495867", None,
     "児島:33 宇多津:37 丸亀:37 多度津:37 観音寺:37 川之江:38 伊予三島:38 新居浜:38 伊予西条:38 今治:38 松山:38"],
    ["nanpu", "特急南風（土讃線）", "ltd", "#495867", None, "多度津:37 琴平:37 阿波池田:36 大歩危:36 土佐山田:39 高知:39"],
    ["uzushio", "特急うずしお（高徳線）", "ltd", "#495867", None, "高松:37 志度:37 三本松:37 引田:37 板野:36 徳島:36"],
    ["sonic", "特急ソニック（日豊本線）", "ltd", "#495867", None, "小倉:40 行橋:40 中津:44 宇佐:44 杵築:44 別府:44 大分:44"],
    ["nichirin", "特急にちりん（日豊本線）", "ltd", "#495867", None, "大分:44 臼杵:44 佐伯:44 延岡:45 日向市:45 高鍋:45 宮崎:45"],
    ["kirishima", "特急きりしま（日豊本線）", "ltd", "#495867", None, "鹿児島中央:46 隼人:46 国分:46 霧島神宮:46 都城:45 宮崎:45"],
    ["relay", "特急リレーかもめ（長崎本線など）", "ltd", "#495867", None, "博多:40 新鳥栖:41 佐賀:41 江北:41 武雄温泉:41"],
    ["yui", "ゆいレール（沖縄都市モノレール）", "ltd", "#495867", None, "那覇空港:47 県庁前:47 おもろまち:47 首里:47 てだこ浦西:47"],
]

# 地図に名前を出す主な駅(地方の地図でも名前が出る)
MAJOR_STATIONS = set("東京 新横浜 名古屋 京都 新大阪 新神戸 岡山 広島 博多 熊本 鹿児島中央 長崎 仙台 盛岡 新青森 新函館北斗 新潟 長野 富山 金沢 福井 敦賀 山形 秋田 高崎 大宮 静岡 小倉 松山 高松 高知 徳島 鳥取 松江 大分 宮崎 甲府 水戸 千葉 津 奈良 和歌山".split())

# 地図に出す、有名な空港。IATAコード: [名前, 地図に出す短い名前, 県番号]
# 県は手で指定する(海の埋立地にあり、地図の県の形からはみ出すため)
AIRPORTS = {
    "HND": ["羽田空港（東京国際空港）", "羽田", 13], "NRT": ["成田空港", "成田", 12],
    "KIX": ["関西国際空港", "関空", 27], "ITM": ["伊丹空港（大阪国際空港）", "伊丹", 27],
    "NGO": ["中部国際空港（セントレア）", "中部", 23], "CTS": ["新千歳空港", "新千歳", 1],
    "FUK": ["福岡空港", "福岡", 40], "OKA": ["那覇空港", "那覇", 47],
}

# OSMで駅が点(node)として登録されていないもの。緯度・経度を手で補う
STATION_FALLBACK = {("佐賀", 41): (33.2643, 130.2973)}

# 新幹線の駅がないはずの県(検査用)
NO_SHINKANSEN = {8, 12, 19, 24, 29, 30, 31, 32, 36, 37, 38, 39, 44, 45, 47}


def load_js(path):
    text = re.sub(r"^//.*$", "", (ROOT / path).read_text(encoding="utf8"), flags=re.M)
    return json.loads(text.split("=", 1)[1].strip().rstrip(";"))


def pref_rings():
    shapes = load_js("data/map.js")["prefs"]
    return {int(c): [[tuple(map(float, xy.split())) for xy in part.rstrip("Z").split("L")] for part in v["d"].split("M")[1:]]
            for c, v in shapes.items()}


def pref_distance(rings, code, x, y):
    """県の内側なら 0、外なら県境までの距離(地図単位)"""
    rs = rings[code]
    if any(inside(x, y, r) for r in rs):
        return 0
    return min(edge_distance(x, y, r) for r in rs)


def pref_of(rings, x, y):
    return min(rings, key=lambda c: pref_distance(rings, c, x, y))


def simplify(points, tol):
    """ダグラス・ポイカー法で点を減らす"""
    if len(points) < 3:
        return points
    (x1, y1), (x2, y2) = points[0], points[-1]
    dx, dy = x2 - x1, y2 - y1
    n = math.hypot(dx, dy) or 1e-9
    far, i = max((abs(dy * (x - x1) - dx * (y - y1)) / n, i) for i, (x, y) in enumerate(points[1:-1], 1))
    if far <= tol:
        return [points[0], points[-1]]
    return simplify(points[: i + 1], tol)[:-1] + simplify(points[i:], tol)


def between(a, b, track):
    """駅 a から b までの線路の形。線路の点のうち、2駅を結ぶ帯の中にあるものを、進む順に並べる"""
    (ax, ay), (bx, by) = a, b
    dx, dy = bx - ax, by - ay
    length = math.hypot(dx, dy)
    if length < 1:
        return [a, b]
    width = max(4.0, length * 0.35)
    bins = {}
    count = max(2, int(length / 2.5))
    for x, y in track:
        t = ((x - ax) * dx + (y - ay) * dy) / length ** 2
        if 0.01 < t < 0.99 and abs(dy * (x - ax) - dx * (y - ay)) / length < width:
            bins.setdefault(int(t * count), []).append((x, y))
    mids = [(sum(p[0] for p in v) / len(v), sum(p[1] for p in v) / len(v)) for _, v in sorted(bins.items())]
    return simplify([a] + mids + [b], 0.35)


def main():
    stations_raw = json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))["elements"]
    shin_raw = {e["id"]: e for e in json.loads(Path(sys.argv[2]).read_text(encoding="utf8"))["elements"]}
    air_raw = json.loads(Path(sys.argv[3]).read_text(encoding="utf8"))["elements"]
    rings = pref_rings()

    by_name = {}
    for e in stations_raw:
        for key in ("name", "name:ja"):
            n = e.get("tags", {}).get(key)
            if n:
                by_name.setdefault(n, []).append(project(e["lon"], e["lat"]))
    problems = []

    def find(name, code, prev):
        cands = by_name.get(name, [])
        if not cands and (name, code) in STATION_FALLBACK:
            lat, lon = STATION_FALLBACK[name, code]
            cands = [project(lon, lat)]
        ok = [p for p in cands if pref_distance(rings, code, *p) < 3]
        if not ok:
            problems.append(f"駅が見つからない: {name}（県{code}）候補{len(cands)}")
            return None
        if prev:
            ok.sort(key=lambda p: math.hypot(p[0] - prev[0], p[1] - prev[1]))
        return ok[0]

    lines = []
    for lid, name, kind, color, rel, spec in LINES:
        stops = []
        prev = None
        for token in spec.split():
            sname, code = token.rsplit(":", 1)
            p = find(sname, int(code), prev)
            if p:
                stops.append([sname, round(p[0], 1), round(p[1], 1), int(code)])
                prev = p
        track = []
        if rel:
            for m in shin_raw[rel]["members"]:
                if m["type"] == "way" and "geometry" in m:
                    track += [project(g["lon"], g["lat"]) for g in m["geometry"]]
        pts = [(s[1], s[2]) for s in stops[:1]]
        for s0, s1 in zip(stops, stops[1:]):
            a, b = (s0[1], s0[2]), (s1[1], s1[2])
            seg = between(a, b, track) if track else [a, b]
            pts += seg[1:]
            gap = math.hypot(b[0] - a[0], b[1] - a[1])
            if gap > (150 if kind != "ltd" else 110):
                problems.append(f"駅の間が遠すぎる: {name} {s0[0]}→{s1[0]} {gap:.0f}")
        d = "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts)
        lines.append({"id": lid, "name": name, "kind": kind, "color": color, "d": d,
                      "stations": [[s[0], s[1], s[2], s[3], 1 if s[0] in MAJOR_STATIONS else 0] for s in stops]})

    airports = []
    seen = set()
    for e in air_raw:
        iata = e["tags"].get("iata")
        if iata not in AIRPORTS or iata in seen:
            continue
        seen.add(iata)
        lat, lon = (e["lat"], e["lon"]) if "lat" in e else (e["center"]["lat"], e["center"]["lon"])
        x, y = project(lon, lat)
        name, short, code = AIRPORTS[iata]
        found = pref_of(rings, x, y)
        if found != code:
            km = pref_distance(rings, code, x, y) / 100 * 91
            if km > 3:
                problems.append(f"空港の県が地図と違う: {iata} {name} 地図では県{found} 指定は県{code} ({km:.1f}km)")
        airports.append([iata, name, short, round(x, 1), round(y, 1), code])
    for iata in AIRPORTS:
        if iata not in seen:
            problems.append(f"空港が見つからない: {iata}")

    with_station = {s[3] for line in lines if line["kind"] != "ltd" for s in line["stations"]}
    without = set(range(1, 48)) - with_station
    if without != NO_SHINKANSEN:
        problems.append(f"新幹線の駅がない県が想定と違う: {sorted(without)} 想定 {sorted(NO_SHINKANSEN)}")

    out = ROOT / "data" / "transit.js"
    out.write_text("// tools/build_transit.py が生成。手で編集しない。駅・線路・空港の位置: © OpenStreetMap contributors (ODbL)\n"
                   "const TRANSIT = " + json.dumps({"lines": lines, "airports": airports}, ensure_ascii=False, separators=(",", ":")) + ";\n",
                   encoding="utf8", newline="\n")
    print(out.stat().st_size, "bytes", "路線", len(lines), "駅", sum(len(l["stations"]) for l in lines), "空港", len(airports))
    print("新幹線の駅がない県:", sorted(without))
    print("\n".join(problems) or "問題なし")


if __name__ == "__main__":
    main()
