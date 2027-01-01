# 検査でよく出る誤り

ビューワの画面に出るメッセージと、原因、直し方の対応。旅程の中身の誤りにはメッセージの前に誤りのある場所 (`entries[0].start` など) が付く。場所を特定できない誤りには付かない。

## 日時

| メッセージ                                           | 原因                                                              | 直し方                           |
| ---------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------- |
| `Must be in the format YYYY-MM-DDTHH:MM:SS.`         | `start` の秒が無い。または `Z` や `+09:00` が付いている           | `2026-05-03T09:00:00` の形にする |
| `Must be an existing date and time.`                 | 存在しない日時 (2 月 30 日)。上のメッセージと一緒に出ることもある | 日付を直す                       |
| `Must be in the format YYYY-MM-DDTHH:MM:SSZ.`        | `updated` の末尾に `Z` が無い                                     | UTC で書き、`Z` を付ける         |
| `Must be an ISO 8601 duration such as P1DT2H30M.`    | `duration` が `1h` や `PT1.5H`                                    | `PT1H`、`PT1H30M` の形にする     |
| `Must be a name in the IANA Time Zone Database.`     | `timeZone` が `JST` などの略称                                    | `Asia/Tokyo` のような名前にする  |
| `Must be the same as "timeZone" of the first entry.` | 最初の Event と違う `timeZone`                                    | 全 Event で同じ値にする          |

## 種別と日付だけの Event

| メッセージ                                                                    | 原因                                                  | 直し方                              |
| ----------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------- |
| `Must have exactly one of move, stay, checkpoint, day, task.`                 | 種別が無い。または 2 つ以上ある                       | 種別を 1 つにする                   |
| `Must be true.`                                                               | `keywords` の値が `false`                             | そのキーを消す                      |
| `Must set "duration" and not set "showWithoutTime" to true when it has move.` | `move` に `duration` が無い。または日付だけにした     | `duration` を書き、時刻つきにする   |
| `Must set "showWithoutTime" to true when it has day.`                         | `day` が時刻つき                                      | 日付だけの Event として書く         |
| `Must be day or task when "showWithoutTime" is true.`                         | `stay`・`checkpoint` を日付だけにした                 | 時刻つきにするか、種別を替える      |
| `Must be at T00:00:00 when "showWithoutTime" is true.`                        | 日付だけの Event の `start` に時刻がある              | `T00:00:00` にする                  |
| `Must be PnD or PnW (n is 1 or more) when "showWithoutTime" is true.`         | 日付だけの Event に `duration` が無い。または `PT24H` | `P1D` の形にする                    |
| `Must be day when it spans more than one day.`                                | `task` が 2 日以上                                    | `P1D` にするか、種別を `day` にする |
| `Must not be set when "showWithoutTime" is true.`                             | 日付だけの Event に `cutoff` か `deadline` がある     | 時刻つきの Event に移す             |

## 場所とリンク

| メッセージ                                                                   | 原因                                                                                                                                | 直し方                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `Must be a geo URI in the format geo:latitude,longitude.`                    | `geo:` が無い。または経度を先に書いた (緯度が 90 を超える)                                                                          | `geo:35.6560,139.0190` の形にする             |
| `Must match a key in "locations" whose Location has "name".`                 | `mainLocationId` が `locations` に無いキー。または `name` の無い場所                                                                | キーを合わせ、その場所に `name` を書く        |
| `The first Location must have "name" when "mainLocationId" is absent.`       | `mainLocationId` が無く、`locations` の先頭の場所に `name` が無い。`"1"` のように整数として読めるキーは、書いた順に関係なく先に並ぶ | 先頭の場所に `name` を書く                    |
| `Must have at least one property other than "@type".`                        | 場所が `{}`                                                                                                                         | `name` を書く                                 |
| `Must be a token registered in the IANA Location Types Registry.`            | `locationTypes` に登録の無い語 (`station`)                                                                                          | 登録された語 (`train-station`) にするか、消す |
| `Must be a string of one or more letters, digits, hyphens, and underscores.` | `locations` や `links` のキーに空白や記号がある                                                                                     | 英数字・`-`・`_` だけにする                   |
| `Must be a URI starting with a scheme.`                                      | `href` が `example.com` のようにスキーム無し                                                                                        | `https://` から書く                           |

## 全体

| メッセージ                                             | 原因                                                         | 直し方                          |
| ------------------------------------------------------ | ------------------------------------------------------------ | ------------------------------- |
| `Must be set.`                                         | 必須のプロパティが無い。綴りの誤りでも出る                   | プロパティ名を確かめて書く      |
| `Must be set unless "method" is set.`                  | `start` が無い。`Must be set.` と並んで出る                  | `start` を書く                  |
| `Invalid key: Expected "@type" but received undefined` | Event に `@type` が無い                                      | `"@type": "Event"` を書く       |
| `Must be "Group".`                                     | 最上位の `@type` が `Group` 以外                             | `Group` にする                  |
| `Must be "2.0".`                                       | `version` が `2.0` 以外                                      | `"2.0"` を文字列で書く          |
| `Must be "Event".`                                     | `entries` の要素の `@type` が `Event` 以外                   | `entries` には Event だけを書く |
| `Must be an object.`                                   | 最上位か `entries` の要素がオブジェクトでない (配列、文字列) | `{ }` で書く                    |
| `Must be a string.`                                    | `proposed` か `cutoff` の `action` が文字列でない            | 文字列で書く                    |
| `Must not be empty.`                                   | `uid`・`title` が空文字。または `entries` が空               | 値を書く                        |
| `Must not be duplicated.`                              | `uid` が重複している                                         | 旅程の中で一意にする            |
| `Must not set "version" in an entry of a Group.`       | Event に `version` を書いた                                  | Event から消す                  |
| `Must be in the format HH:MM from 00:00 to 23:59.`     | `cutoff` の `time` か `deadline` が `9:00`                   | `09:00` のように時を 2 桁で書く |

## 読み込みの誤り

| メッセージ                                                                                                                          | 原因                                                                                                                         | 直し方                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `URL を解決できませんでした: …`                                                                                                     | `src` が URL として解釈できない                                                                                              | `src` の URL を直す                                                |
| `http: または https: の URL だけ取得できます (指定されたスキーム: …)`                                                               | `src` が `file:` などの URL                                                                                                  | JSON を `http:` か `https:` で取得できる場所に置く                 |
| `取得に失敗しました: HTTP …`                                                                                                        | サーバーがエラーのステータスを返した (404 など)                                                                              | `src` の URL と JSON の置き場所を確かめる                          |
| `取得に失敗しました: …`                                                                                                             | ネットワークに接続できない。別のオリジンの URL に CORS の許可が無い。`https:` のページから `http:` の URL を取得しようとした | 接続を確かめる。置いた側で CORS を許可する。`https:` の URL にする |
| `JSON として読み込めませんでした: …`                                                                                                | JSON の構文の誤り。または URL が JSON 以外 (HTML のページなど) を返した                                                      | カンマや括弧を直す。`src` の URL を確かめる                        |
| `このブラウザは Temporal に対応していません。iOS と iPadOS は 27.3 以上、Chrome は 144 以上、Firefox は 139 以上で開いてください。` | ブラウザが古い                                                                                                               | 対応しているブラウザで開く                                         |
