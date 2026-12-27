// html: false のため、Markdown 内の生の HTML は実行されず文字として表示される。
const md = window.markdownit({ html: false, linkify: true });

// Swift 側（MarkdownWebView）から呼ばれる。
function renderMarkdown(source) {
  const content = document.getElementById("content");
  content.innerHTML = md.render(source);
  highlightCodeBlocks(content);
}

// Swift 側から呼ばれる。自作 CSS がなければ空文字を渡す。
function setUserStyle(css) {
  document.getElementById("user-style").textContent = css;
}

// VS Code の Markdown プレビュー用 CSS が使うクラス名を、現在の外観に合わせて付ける。
const darkAppearance = window.matchMedia("(prefers-color-scheme: dark)");

function updateAppearanceClass() {
  document.body.classList.toggle("vscode-dark", darkAppearance.matches);
  document.body.classList.toggle("vscode-light", !darkAppearance.matches);
}

darkAppearance.addEventListener("change", updateAppearanceClass);
document.addEventListener("DOMContentLoaded", updateAppearanceClass);

async function highlightCodeBlocks(content) {
  const blocks = content.querySelectorAll('pre > code[class^="language-"]');
  if (blocks.length === 0) return;

  // 色付けの部品は大きいので、必要になったときに一度だけ読み込む。
  if (!window.highlightCode) await loadHighlighter();

  for (const code of blocks) {
    // 言語によっては初回に時間がかかるので、1 つごとに画面の更新を挟む。
    await new Promise((resolve) => setTimeout(resolve));
    // 待っている間に別の内容が描画されたら、古いブロックは飛ばす。
    if (!code.isConnected) continue;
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
