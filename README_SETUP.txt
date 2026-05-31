Soccer Team Manager v11.2 rebuild

配置先:
- GitHub Pages: index.html / style.css / app.js
- Cloudflare Worker soccer-api: worker.js
- KV Binding: SOCCER_KV

公開後URL例:
https://hideomizu.github.io/jofjaoijfwapafjiojawojlkasjdfoiafjioajfewaifja/index.html?v=13

初期ログイン:
- スイタニ / 11111 / 会計管理者
- ヤマダ / 11111 / 管理者
- みずたに / 11111 / 管理者
- スズキ / 11111 / 一般

v11で変えたこと:
- 管理者/保護者ともに「今日やること」起点のUIに再設計
- 管理者ホームに 試合登録 / 練習一括 / 通知 の3大ショートカット
- 試合は未来=招集、当日/過去=記録の導線を明確化
- 練習はテンプレ場所 + 直接入力に対応
- 練習の個別編集で日付/時間/場所/対象学年/対象サブチームを修正可能
- 通知対象を 全体/学年/サブチーム のチェック選択に変更
- サブチームのメンバ追加/削除を画面チェックで完結
- 集金は年度内の未収月をまとめて表示
- 右上更新は v11 のまま共有DBを読み直すだけ。v9へ戻らない

注意:
- 既存のKVデータは旧スキーマでもnormalizeで吸収する想定
- ただし本番認証ではない。GitHub Pages上のJSは見える
- 本名、住所、電話番号、健康情報、写真は入れない運用を継続


2026-05 patch: 既存KVに残った旧パスワード 111/222/333 は、読み込み時に 11111 へ移行します。index.html は app.js?v=12 を参照します。

2026-05 v11.2 patch: 管理者ユーザー「みずたに / 11111」を初期データと既存KV読込時の自動追加に対応。ログイン画面を赤基調に変更。index.html は app.js?v=13 / style.css?v=13 を参照します。
