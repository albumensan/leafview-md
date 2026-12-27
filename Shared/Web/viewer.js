// html: false のため、Markdown 内の生の HTML は実行されず文字として表示される。
const md = window.markdownit({ html: false, linkify: true });

// Swift 側（MarkdownWebView）から呼ばれる。
function renderMarkdown(source) {
  const content = document.getElementById("content");
  content.innerHTML = md.render(source);
  highlightCodeBlocks(content);
}

function highlightCodeBlocks(content) {
  const blocks = content.querySelectorAll('pre > code[class^="language-"]');
  if (blocks.length === 0) return;

  // 色付けの部品は大きいので、必要になったときに一度だけ読み込む。
  if (!window.highlightCode) {
    loadHighlighter().then(() => highlightCodeBlocks(content));
    return;
  }
  for (const code of blocks) {
    const language = code.className.slice("language-".length).toLowerCase();
    const html = window.highlightCode(code.textContent.replace(/\n$/, ""), language);
    if (html) code.parentElement.outerHTML = html;
  }
}

let highlighterLoading;

function loadHighlighter() {
  highlighterLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "highlighter.min.js";
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  return highlighterLoading;
}
