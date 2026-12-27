# HTML と画像

<details>
<summary>押すと開く折りたたみ</summary>

中では **Markdown** も使えます。

</details>

改行<br>の指定。<kbd>⌘</kbd> + <kbd>R</kbd>、H<sub>2</sub>O、x<sup>2</sup>

<p align="center">
  <img src="images/leaf.svg" width="80" alt="幅 80 の葉">
</p>

![葉](images/leaf.svg)

![日本語と空白を含む名前](<images/緑の 帯.png>)

| 左 | 右 |
|:--|--:|
| a | 100 |

## 取り除かれるもの

次の 2 行の間に何も表示されなければ正常です。

---

<script>document.body.textContent = "スクリプトが動いてしまった"</script>
<img src="data:," onerror="document.body.textContent = 'onerror が動いてしまった'" hidden>
<iframe src="https://example.com/"></iframe>
<style>body { display: none }</style>

---

<p style="position: fixed; top: 0; font-size: 80px">この文がふつうの大きさなら正常です。</p>
