// Markdown の中の HTML も描画する。安全でないものは sanitize で取り除く。
const md = window.markdownit({ html: true, linkify: true });

// Swift 側（MarkdownWebView）から呼ばれる。
function renderMarkdown(source) {
  const content = document.getElementById("content");
  const fragment = sanitize(md.render(source));
  useLocalImages(fragment);
  content.replaceChildren(fragment);
  highlightCodeBlocks(content);
}

// GitHub と同じように、スクリプト、フォーム、style の指定などを取り除く。
function sanitize(html) {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "input", "button", "select", "textarea", "dialog", "audio", "video"],
    RETURN_DOM_FRAGMENT: true,
  });
}

DOMPurify.addHook("uponSanitizeAttribute", (_node, data) => {
  // style は、表の列をそろえるために markdown-it が付けるものだけを残す。
  if (data.attrName === "style" && !/^text-align:(left|center|right)$/.test(data.attrValue)) {
    data.keepAttr = false;
  }
});

// 相対パスの画像は、Swift 側（LocalImageLoader）が文書のフォルダから読み込む。
function useLocalImages(fragment) {
  for (const image of fragment.querySelectorAll("img[src]")) {
    image.setAttribute("src", localImageURL(image.getAttribute("src")));
  }
  for (const source of fragment.querySelectorAll("picture > source[srcset]")) {
    const srcset = source.getAttribute("srcset").trim();
    // 複数の候補（"a.png 1x, b.png 2x"）には対応しない。
    if (!/[\s,]/.test(srcset)) source.setAttribute("srcset", localImageURL(srcset));
  }
}

function localImageURL(src) {
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) return src;
  let path = src.replace(/[?#].*$/, "");
  try {
    path = decodeURIComponent(path);
  } catch {
    // "100%.png" のように、エンコードされていない % を含む名前はそのまま使う。
  }
  return `leaf-image://document/?path=${encodeURIComponent(path)}`;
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
  // 文書内の id="highlightCode" も window から見えるので、関数かどうかで判定する。
  if (typeof window.highlightCode !== "function") await loadHighlighter();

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
