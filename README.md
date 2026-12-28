# dsh-nexus-provider

> [!NOTE]
> **Vibe coded** — このプラグインはAI（Claude Code）が書いたコードです。

**APIキーを入れるだけで、[Fireworks Nexus](https://nexus.fireworks.ai) のモデルを DeepSeek Harness（DSH）で使えるプラグイン。** モデル一覧は自動で更新され、プランの残量も見えます。

![DSH 0.3](https://img.shields.io/badge/DSH-0.3-4D6BFE?style=flat-square) ![依存パッケージ 0](https://img.shields.io/badge/dependencies-0-success?style=flat-square) ![非公式](https://img.shields.io/badge/status-unofficial-lightgrey?style=flat-square)

![モデル選択に Nexus のモデルと残量が表示された画面](docs/model-picker.jpg)

<sub>テスト用のデータで撮影した画面です。</sub>

## 使い方

1. プラグインを入れます。Web版で使うなら `desktop` を `web` に変えてください。

   ```powershell
   dsh plugin --profile desktop add github:ykundesu/dsh-nexus-provider
   ```

   DSHの **プラグイン → インストール** に `github:ykundesu/dsh-nexus-provider` と入力しても入れられます。

2. DSHを再起動します。
3. **設定 → モデル → Nexus → 編集** を開き、APIキーを貼り付けて **適用** を押します。

キーは [Nexusアプリ](https://nexus.fireworks.ai) の Settings で作れます。環境変数 `NEXUS_API_KEY` でも指定できます。Fireworks Platform のキーでは Nexus のプランが使われず、Fire Pass のキー（`fpk_…`）では `auto` が使えません。

## できること

- **モデルの自動取得**: そのキーで使えるコーディング向けモデルと、自動選択の `Nexus Auto` が並びます。
- **残量表示**: `Nexus（残り 5h 92%・月 98%）` のように、5時間枠と月間枠の残りを表示します。
- **自動更新**: 起動時、キーの変更時、その後は5分ごとに更新します。

## 知っておくこと

- 残量は、公式の Nexus CLI も使っている非公開APIから取得します。仕様が変わると表示されなくなることがありますが、モデルはそのまま使えます。
- 残量を取得できないとき（個人にひも付かないキーなど）は、名前だけの `Nexus` になります。
- Claude や GPT のモデルを `Nexus Auto` に選ばせるには、Nexus 側に [Provider Key](https://docs.fireworks.ai/nexus/provider-keys.md) の登録が必要です。
- **本物の Nexus ではまだ確認していません。** 動作確認は模擬APIで行いました。
- DSH `0.3.0-rc.4`（Web版）で動作を確認しています。それより前のバージョンでは未確認です。

## アンインストール

```powershell
dsh plugin --profile desktop remove dsh-nexus-provider
```

## 開発

```powershell
npm test
```

| ファイル | 役割 |
|---|---|
| `nexus.js` | Nexus API からモデル一覧と残量を取得 |
| `index.js` | DSH への登録と定期更新 |
| `cordis.patch.yml` | プロバイダーの設定（接続先、キーの名前） |
| `test.js` | 模擬APIを使ったテスト |

## ライセンス

[MIT](LICENSE)
