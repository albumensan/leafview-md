// html: false のため、Markdown 内の生の HTML は実行されず文字として表示される。
const md = window.markdownit({ html: false, linkify: true });

// Swift 側（MarkdownWebView）から呼ばれる。
function renderMarkdown(source) {
  document.getElementById("content").innerHTML = md.render(source);
}
