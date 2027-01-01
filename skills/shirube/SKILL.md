---
name: shirube
description: 旅程を JSCalendar 2.0 の JSON で書く・直すときの約束事と、ビューワで開いて確かめる方法。旅程の JSON を新しく書くとき、既存の旅程に Event を足す・直すとき、検査のエラーを直すときに使う。行き先や日程を決める進め方は扱わない。
---

# shirube

旅程を JSCalendar 2.0 (RFC 8984 の後継の草案) の JSON で書くための約束事を定める。書いた JSON は shirube のビューワで開いて確かめ、地図とタイムラインとして表示する。

## 進め方

1. テンプレート `${CLAUDE_SKILL_DIR}/assets/itinerary.json` を読む。検査を通る旅程の例で、この文書の約束事を一通り含む。
2. 旅程を 1 つの JSON ファイルに書く。
3. ビューワで開く。画面にエラーが出たら直し、旅程が表示されるまで繰り返す。
4. 検査を通っても、プロパティ名の綴りは自分で見直す (「検査が見ないもの」節)。

## 全体の形

旅程は Group 1 つで、`entries` に Event を並べる。次は検査を通る最小の旅程である。

```json
{
  "@type": "Group",
  "version": "2.0",
  "uid": "trip-1",
  "title": "旅",
  "entries": [
    {
      "@type": "Event",
      "uid": "e1",
      "updated": "2026-01-01T00:00:00Z",
      "title": "駅を出発",
      "start": "2026-05-03T09:00:00",
      "timeZone": "Asia/Tokyo",
      "keywords": { "checkpoint": true }
    }
  ]
}
```

### Group

| プロパティ | 必須 | 値                                                              |
| ---------- | ---- | --------------------------------------------------------------- |
| `@type`    | 必須 | `"Group"`                                                       |
| `version`  | 必須 | `"2.0"`                                                         |
| `uid`      | 必須 | 空でない文字列                                                  |
| `updated`  | 任意 | この Group を最後に書き換えた日時。`YYYY-MM-DDTHH:MM:SSZ` (UTC) |
| `title`    | 必須 | 空でない文字列。ビューワの見出しになる                          |
| `entries`  | 必須 | Event の配列。1 件以上                                          |

`entries` には次の条件がある。

- 要素は Event だけにする。
- `uid` を旅程の中で重複させない。
- `timeZone` を全 Event で同じ値にする。
- 並び順は自由である。ビューワは `start` の順に並べ替える。

### Event

| プロパティ | 必須 | 値                                                                 |
| ---------- | ---- | ------------------------------------------------------------------ |
| `@type`    | 必須 | `"Event"`                                                          |
| `uid`      | 必須 | 空でない文字列                                                     |
| `updated`  | 必須 | この Event を最後に書き換えた日時。`YYYY-MM-DDTHH:MM:SSZ` (UTC)    |
| `title`    | 必須 | 空でない文字列                                                     |
| `start`    | 必須 | 開始の日時。`YYYY-MM-DDTHH:MM:SS`                                  |
| `timeZone` | 必須 | IANA のタイムゾーン名 (`Asia/Tokyo`)。`JST` のような略称は書けない |
| `keywords` | 必須 | 種別を 1 つ持つ (「種別」節)                                       |
| `duration` | 任意 | 長さ (「日時」節)。種別によっては必須                              |

Event に `version` を書かない。`version` は Group にだけ書く。

## 種別

`keywords` に、次の 5 つのうちちょうど 1 つを、値 `true` で書く。0 個でも 2 個以上でも検査を通らない。値に `false` は書けない。

| 種別         | 使う場面                                                          | `duration`       | 日付だけ |
| ------------ | ----------------------------------------------------------------- | ---------------- | -------- |
| `move`       | 移動の区間 (電車・徒歩・車)                                       | 必須             | 不可     |
| `stay`       | 1 か所で時間を過ごす (食事・見学・宿泊)                           | 任意             | 不可     |
| `checkpoint` | ある時刻に通る地点 (出発・到着・分岐)                             | 任意             | 不可     |
| `day`        | その日の見出し (「1 日目 登山」)                                  | 必須             | 必ず     |
| `task`       | やること・確かめること・期限 (予約の開始と締切、キャンセルの期限) | 日付だけなら必須 | 可       |

- 種別のほかに、自由なキーを `keywords` に足してよい (`{ "stay": true, "hike": true }`)。ビューワは種別以外のキーを表示しない。
- `move` の出発地と到着地は `title` に書く (`"あおば駅 → 登山口"`)。`move` に場所を持たせる書き方はまだ決めていない。

## 日時

- `start` は `YYYY-MM-DDTHH:MM:SS` で書く。秒を省かない。`Z` や `+09:00` を付けない。理由: どのタイムゾーンの時刻かは `timeZone` が決める。
- `duration` は ISO 8601 の形式で書く。使える単位は `W`・`D`・`H`・`M`・`S` である (`PT50M`、`PT2H30M`、`P1DT2H`)。`1h` や `PT1.5H` は書けない。
- 終了の時刻は書かない。理由: ビューワが `start` と `duration` から求める。
- 時刻つきの Event は日をまたいでよい (宿泊を `PT17H` と書く)。

### 日付だけの Event

時刻を持たない Event は次のすべてを満たすように書く。

- `showWithoutTime` を `true` にする。
- `start` の時刻を `T00:00:00` にする。
- `duration` を `PnD` か `PnW` (n は 1 以上) にする。`PT24H` は書けない。
- 種別を `day` か `task` にする。
- 2 日以上にわたるのは `day` だけにする。`task` は `P1D` にする。

```json
{
  "@type": "Event",
  "uid": "d1",
  "updated": "2026-01-01T00:00:00Z",
  "title": "1 日目 登山",
  "start": "2026-05-03T00:00:00",
  "timeZone": "Asia/Tokyo",
  "duration": "P1D",
  "showWithoutTime": true,
  "keywords": { "day": true }
}
```

## 場所

Event の場所は `locations` に書き、地図に出す場所を `mainLocationId` で指す。

```json
"locations": {
  "1": { "@type": "Location", "name": "みどり岳の山頂", "coordinates": "geo:35.6560,139.0190" }
},
"mainLocationId": "1"
```

- `locations` のキーは英数字・`-`・`_` だけの文字列にする。
- `coordinates` は `geo:緯度,経度` で書く。緯度が先である。`geo:` を省かない。
- `mainLocationId` は `locations` のキーのうち、`name` を持つ場所を指す。
- `mainLocationId` を書かないときは、`locations` の先頭の場所 (順は下記のビューワでの扱い) が表示に使われるので、その場所に `name` を書く。
- 座標は実在の地点を調べて書く。分からない場所は `name` だけを書き、座標を推測で埋めない。
- 場所の種類を書くときは、`locationTypes` に IANA Location Types Registry の語を値 `true` で書く (`{ "train-station": true }`)。`station` のような登録の無い語は書けない。ビューワは種類を表示しない。

ビューワでの扱いは次のとおり。

- `mainLocationId` が指す場所を使う。`mainLocationId` が無ければ、`locations` に最初に書いた場所を使う。ただし `"1"` のように整数として読めるキーは、書いた順に関係なく先に並ぶ。
- 使う場所に座標があれば、地図にピンが立つ。無ければ、タイムラインに `name` だけが出る。
- 使う場所以外の場所はどこにも表示しない。

## リンク

出典や予約のページは Event の `links` に書く。

```json
"links": {
  "source": { "@type": "Link", "href": "https://example.com/inn", "title": "宿のページ" }
}
```

- キーは `locations` と同じく英数字・`-`・`_` だけにする。
- `href` はスキームから始まる URI にする (`example.com` だけでは書けない)。
- ビューワがリンクとして表示するのは、`http:` と `https:` の `href` だけである。表示名は `title` で、`title` が無ければキーになる。

## 独自のプロパティ

JSCalendar に無い情報は `ansanloms.org:` で始まる次の 3 つのプロパティで Event に書く。

| プロパティ               | 値                                   | 書く内容                                                                                                             |
| ------------------------ | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `ansanloms.org:cutoff`   | `{ "time": "HH:MM", "action": "…" }` | 過ぎたら決めておいた行動を取る時刻。`time` を過ぎたら `action` を取る (引き返す・区間を省く・出発を見送る・中止する) |
| `ansanloms.org:deadline` | `"HH:MM"`                            | 締め切りの時刻 (最終のチェックイン、最終のバス)                                                                      |
| `ansanloms.org:proposed` | 文字列                               | エージェントが置いた値で、利用者の了承を待っていること。何を置いたかと根拠を 1 行で書き、了承されたら消す            |

- `HH:MM` は `00:00` から `23:59` までで、時を 2 桁で書く (`"9:00"` は書けない)。
- `cutoff` と `deadline` は日付だけの Event には書けない。
- ビューワはこの 3 つをまだ表示しない。

## 検査

ビューワは、旅程を読み込むときに検査する。開き方は「ビューワで開く」節に従う。

- 通らないと、画面に「旅程を読み込めませんでした」と、その下にエラーの一覧が出る。
- 旅程の中身の誤りの行は `<場所>: <メッセージ>` の形である。場所を特定できない誤りは、メッセージだけが出る。

  ```text
  entries[1].uid: Must not be duplicated.
  entries[3].keywords: Must have exactly one of move, stay, checkpoint, day, task.
  ```

  `entries[3]` は `entries` の 4 番目の Event を指す (0 から数える)。

- ブラウザを操作できない場合は、利用者に開いてもらい、画面のエラーを教えてもらう。

よく出る誤りと直し方は [references/errors.md](references/errors.md) にある。メッセージを読んでも直し方が分からないときに読む。

### 検査が見ないもの

- プロパティ名の綴り。知らないプロパティは誤りにならず、読み飛ばされる。`description` を `descripton` と書いても検査を通る。必須のプロパティの綴りを誤ったときだけ、そのプロパティが無いものとして落ちる。メッセージは `Must be set.` で、Event の `@type` だけは `Invalid key: Expected "@type" but received undefined` になる。
- 内容の正しさ。座標がその場所を指しているか、時刻がつながっているか、`move` の `duration` が実際の所要時間かは見ない。

## ビューワで開く

ビューワの URL に、旅程の JSON の URL を `src` で渡す。

```text
<ビューワの URL>/?src=<旅程の JSON の URL>
```

- ビューワの URL は使う側の環境で決まる。分からなければ利用者に聞く。
- `src` は `http:` か `https:` の URL で、ビューワからの相対 URL でもよい。
- 旅程の JSON を置く場所が分からなければ利用者に聞く。利用者に断らずに、旅程を外部のサービスへ置かない。
- ビューワと別のオリジンに置いた JSON は、置いた側が CORS を許可していないと読めない。
- 表示には Temporal に対応したブラウザが要る (Chrome 144 以上、Firefox 139 以上、iOS と iPadOS は 27.3 以上)。

ビューワが表示するのは、Group の `title` と、Event ごとの時刻・種別・`title`・場所の `name`・リンクである。`description` は書けるが、表示しない。
