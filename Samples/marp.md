---
marp: true
paginate: true
footer: LeafViewMD
---

<!-- _class: lead -->

# <!-- fit --> Marp のスライド

先頭の設定に `marp: true` がある文書は、スライドとして表示します。

---

## 文字と表

- **太字**、*斜体*、`コード`
- 絵文字 :tada: 🍃

| 項目 | 値 |
| --- | ---: |
| りんご | 120 |
| みかん | 80 |

---

## コードと数式

```swift
let name = "LeafView"
print("Hello, \(name)")
```

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

---

![bg right:40%](images/leaf.svg)

## 画像

右側は `![bg right:40%](images/leaf.svg)` で置いた背景です。

---

<!-- _class: invert -->

## 色の反転

このスライドだけ `invert` を指定しています。
