# Academia Match Duel

学園 × パズルバトル。iPhone Safari の「ホーム画面に追加」でフルスクリーンPWAとして遊べます。

## iPhoneにインストールする手順

1. ファイル一式を **HTTPS 対応のサーバー** にアップロード（GitHub Pages / Netlify / Vercel / Cloudflare Pages など、どれも無料で使えます）
   - Service Worker と PWA 機能は `https://` 経由でのみ動きます（`file://` では不可）
2. iPhone の **Safari** で公開URLを開く
3. 下のシェアボタン（□↑）をタップ
4. メニューから「**ホーム画面に追加**」を選択
5. ホーム画面のアイコンから起動するとフルスクリーン (アドレスバー・タブ無し) で遊べます

## ローカルで試す（PC）

```bash
# Python が入っていれば
cd puzzle-battle-game
python -m http.server 8000
# → http://localhost:8000/index.html
```

`file://` で直接開いても遊べますが、Service Worker は動かないのでオフライン非対応になります。

## ファイル構成

```
puzzle-battle-game/
├─ index.html               メインHTML（PWAメタ + SW登録）
├─ styles.css               UIスタイル
├─ game.js                  ゲームロジック
├─ manifest.webmanifest     PWAマニフェスト
├─ sw.js                    Service Worker（オフライン対応）
└─ assets/
   ├─ bg.png                背景
   ├─ char_player.png       プレイヤー
   ├─ char_enemy.png        対戦相手
   ├─ piece_*.png           パズルピース 7種
   ├─ skill_*.png           スキル 3種
   └─ icon-180/192/512.png  アプリアイコン
```

## PWA仕様

- `display: fullscreen` / `orientation: portrait`
- 黒透過ステータスバー（ノッチ対応）
- ピンチ・ダブルタップズーム禁止
- ラバーバンドスクロール禁止
- 全アセット Service Worker でキャッシュ → 初回ロード後はオフライン可
