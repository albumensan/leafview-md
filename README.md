# LeafViewMD

Mac 用の軽い Markdown ビューアです。表示専用で、編集機能はありません。無料で、オフラインでも動きます。

*LeafViewMD is a lightweight, view-only Markdown viewer for macOS. The menus are in Japanese. There is no prebuilt download; build it with Xcode as described below.*

## できること

- GitHub と同じ見た目で表示（ライト・ダーク）
- 自分の CSS をテーマとして追加
- ファイルを保存すると、表示を自動で更新
- Mermaid と PlantUML の図
- Marp のスライド（先頭の設定に `marp: true` がある文書）
- Markdown の中の HTML（スクリプトなどは取り除きます）
- Finder でスペースキーを押すと表示される、Quick Look のプレビュー
- ピンチと ⌘+ / ⌘- / ⌘0 での拡大・縮小

図やスライドの描画に必要なものは、すべてアプリに入っています。通信するのは、Markdown に Web 上の画像があり、それをアプリ本体で表示するときだけです。

## ビルドと導入

アプリの配布はしていません。Xcode でビルドしてください。Apple Developer Program への登録は不要です。

必要なもの:

- Xcode 27.3（この版で確認しています。古い Xcode ではプロジェクトを開けないことがあります）
- Xcode 27.3 が動く macOS（アプリ自体の対象は macOS 14.6 以降です）

```sh
git clone https://github.com/albumensan/leafview-md.git
cd leafview-md
xcodebuild -scheme LeafViewMD -configuration Release -derivedDataPath build build
cp -R build/Build/Products/Release/LeafViewMD.app /Applications/
```

Xcode の画面で試すときは、`LeafViewMD.xcodeproj` を開いて ⌘R を押します。このときのアプリ名は「LeafViewMD Dev」になり、設定も別に保存されます。

署名は、ビルドした Mac で動かすためのもの（Sign to Run Locally）です。ほかの Mac にコピーすると、macOS に止められることがあります。

### `.md` をいつも LeafViewMD で開く

Finder で `.md` ファイルを選んで ⌘I を押し、「このアプリケーションで開く」で LeafViewMD を選んで「すべてを変更」を押します。

### Quick Look

LeafViewMD を一度起動すると使えるようになります。ほかの Markdown 用の Quick Look 拡張が入っていると、そちらが優先されることがあります。

## 使い方

`Samples/` に、表示を試すためのファイルがあります。

- **外観とテーマ**: 「表示」メニューの「外観」「テーマ」「PlantUML のテーマ」で選びます。
- **自分の CSS**: 「表示」→「テーマ」→「CSS を追加…」で加えます。例は `Samples/leaf-theme.css` です。
- **Marp のテーマ**: `@theme 名前` のコメントがある CSS を同じように加え、文書の先頭で `theme: 名前` と指定します。例は `Samples/marp-theme.css` です。
- **文書と同じフォルダの画像**: 最初に、上部の案内からフォルダの読み取りを許可します。

## 制限

- 文字コードは UTF-8 だけに対応しています。
- PlantUML の標準ライブラリ（C4、AWS など）と、ほかのファイルの `!include` は使えません。
- Quick Look では、相対パスの画像と Web 上の画像は表示されません。
- CSS の `@import` と Web フォントは読み込みません。

## 同梱の JS を作り直す

`Shared/Web/` の JS と CSS は、Node.js で作り直せます。アプリのビルドには不要です。

```sh
cd WebBuild
npm ci
npm run build
```

## ライセンス

LeafViewMD は [MIT License](LICENSE) です。同梱している外部のソフトウェアには、それぞれのライセンスが適用されます。一覧と本文は [THIRD_PARTY_NOTICES.txt](Shared/Web/THIRD_PARTY_NOTICES.txt) にあります。
