# Mermaid

## フローチャート

```mermaid
flowchart LR
    A[ファイルを開く] --> B{Markdown?}
    B -- はい --> C[描画する]
    B -- いいえ --> D[開かない]
    C --> E((完了))
```

## シーケンス図

```mermaid
sequenceDiagram
    participant U as あなた
    participant E as エディタ
    participant L as LeafViewMD
    U->>E: 保存する
    E->>L: ファイルの変更
    L-->>U: 表示を更新
```

## 状態遷移図

```mermaid
stateDiagram-v2
    [*] --> 待機
    待機 --> 描画中: 保存
    描画中 --> 待機: 完了
```

## 円グラフ

```mermaid
pie title 内訳
    "本文" : 60
    "図" : 25
    "コード" : 15
```

## 誤りのある図

次の図には誤りがあります。エラーが表示され、その下の文も読めれば正常です。

```mermaid
flowchart LR
    A[閉じていない --> B
```

この文が見えていれば、本文の表示は続いています。
