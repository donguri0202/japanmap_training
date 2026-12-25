# にほん地図さんぽ

都道府県の場所と名物を、地図をさわって気軽に覚えるスマホ向けWebアプリです。

- **地図**: 全国 → 地方 → 都道府県と近づき、県庁所在地・名所・名産を見られます
- **練習**: 場所のタップと4択。まちがえたものほど先に出ます
- **記録**: 覚え具合を地図の色で表示します（記録は端末の中だけに保存）

## iPhoneで使う

1. 公開したURLをSafariで開く
2. 共有ボタン →「ホーム画面に追加」
3. 以後はホーム画面のアイコンから開く（一度開けば電波がなくても動きます）

Safariで開いたときとホーム画面から開いたときで、記録は別々になることがあります。

## パソコンで動かす

```
python -m http.server 8000
```

http://localhost:8000 を開きます。ビルドは不要です。

## 内容を直す

`data/prefs.js` を編集し、`python tools/check_data.py` で検査します。

地図は `tools/build_map.py` で [Natural Earth](https://www.naturalearthdata.com/)（パブリックドメイン）から作っています。

新幹線・特急・空港の位置（`data/transit.js`）は `tools/build_transit.py` で [OpenStreetMap](https://www.openstreetmap.org/copyright) のデータから作っています（© OpenStreetMap contributors、ODbL）。
Overpass API で取った元データ（駅・新幹線の線路・空港）はリポジトリに入れていません。作り直すときは、取りなおしてから
`python -X utf8 tools/build_transit.py 駅.json 新幹線.json 空港.json` を実行します。特急・在来線は、主な駅を結んだ略図です。

東京23区の地図（`data/tokyo.js`）も `tools/build_tokyo.py` で OpenStreetMap から作っています（区の境界・海岸線・駅の位置）。
Overpass API で東京都の `admin_level=7` の区、`natural=coastline`、駅（`railway=station`）を取り、
`python -X utf8 tools/build_tokyo.py 区.json 駅.json 海岸線.json` を実行します。山手線・中央線は駅を順に結んだ略図です。
