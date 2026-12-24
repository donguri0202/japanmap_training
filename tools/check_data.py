"""data/prefs.js を検査する: 件数・必須項目・出題名の重複・ピンが県内にあるか。"""
import json
import re
from pathlib import Path

from build_map import edge_distance, inside, project

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: re.sub(r"^//.*$", "", (ROOT / p).read_text(encoding="utf8"), flags=re.M).split("=", 1)[1].strip().rstrip(";")
prefs = json.loads(load("data/prefs.js"))
shapes = json.loads(load("data/map.js"))["prefs"]
problems = []
seen = {}
if [p["code"] for p in prefs] != list(range(1, 48)):
    problems.append("47件が番号順にそろっていない")
for p in prefs:
    rings = [[tuple(map(float, xy.split())) for xy in part.rstrip("Z").split("L")] for part in shapes[str(p["code"])]["d"].split("M")[1:]]
    for key in ("name", "yomi", "city", "catch", "where", "foods", "sights"):
        if not p.get(key):
            problems.append(f"{p['name']}: {key} がない")
    pins = [(p["city"][0], *p["city"][2:])] + [(s[1], *s[3:]) for s in p["sights"]]
    for name, lat, lon in pins:
        x, y = project(lon, lat)
        if not any(inside(x, y, r) for r in rings):
            km = min(edge_distance(x, y, r) for r in rings) / 100 * 91
            problems.append(f"{p['name']}: {name} が県の外 {km:.1f}km")
    for item in p["foods"] + p["sights"]:
        if item[1].startswith("*"):
            if item[1] in seen:
                problems.append(f"出題名が重複: {item[1]}")
            seen[item[1]] = p["name"]
    if sum(i[1].startswith("*") for i in p["foods"] + p["sights"]) < 3:
        problems.append(f"{p['name']}: 出題が3つ未満")
print("出題数", len(seen))
print("\n".join(problems) or "問題なし")
