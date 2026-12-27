# PlantUML

## シーケンス図

```plantuml
@startuml
actor あなた
participant エディタ
participant LeafViewMD
あなた -> エディタ : 保存する
エディタ -> LeafViewMD : ファイルの変更
LeafViewMD --> あなた : 表示を更新
@enduml
```

## クラス図

```plantuml
@startuml
interface 図 {
  +描く()
}
class Mermaid
class PlantUML
図 <|.. Mermaid
図 <|.. PlantUML
@enduml
```

## アクティビティ図

```plantuml
@startuml
start
:ファイルを開く;
if (図がある?) then (はい)
  :図を描く;
else (いいえ)
endif
:本文を表示する;
stop
@enduml
```

## コンポーネント図

`@startuml` と `@enduml` は省略できます。

```plantuml
[アプリ] --> [WebView]
[WebView] --> [PlantUML]
[WebView] --> [Mermaid]
```

## 状態遷移図

```plantuml
@startuml
[*] --> 待機
待機 --> 描画中 : 保存
描画中 --> 待機 : 完了
@enduml
```

## 誤りのある図

次の図には誤りがあります。エラーが表示され、その下の文も読めれば正常です。

```plantuml
@startuml
A -> B : 正しい行
これは誤り ->->
@enduml
```

この文が見えていれば、本文の表示は続いています。
