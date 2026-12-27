// Markdown の中の HTML も描画する。安全でないものは sanitize で取り除く。
const md = window.markdownit({ html: true, linkify: true });

// Swift 側（MarkdownWebView）から呼ばれる。
function renderMarkdown(source, replacingAll) {
  const content = document.getElementById("content");
  const fragment = sanitize(md.render(source));
  useLocalImages(fragment);
  if (replacingAll) shownBlocks = [];
  updateBlocks(content, fragment);
  highlightCodeBlocks(content);
}

// 表示中の各ブロックの、色付けする前の HTML。content.childNodes と同じ順に並ぶ。
let shownBlocks = [];

// 先頭と末尾から見て同じブロックは残し、間だけを差し替える。
// 残したブロックでは、画像、コードの色、折りたたみの状態がそのまま保たれる。
function updateBlocks(content, fragment) {
  const oldNodes = [...content.childNodes];
  const newNodes = [...fragment.childNodes];
  const newBlocks = newNodes.map((node) => node.outerHTML ?? node.textContent);
  const shorter = Math.min(shownBlocks.length, newBlocks.length);

  let head = 0;
  while (head < shorter && shownBlocks[head] === newBlocks[head]) head++;
  let tail = 0;
  while (tail < shorter - head && shownBlocks.at(-1 - tail) === newBlocks.at(-1 - tail)) tail++;
  shownBlocks = newBlocks;

  const removed = oldNodes.slice(head, oldNodes.length - tail);
  const added = newNodes.slice(head, newNodes.length - tail);
  const kept = oldNodes.slice(oldNodes.length - tail);
  keepDetailsOpen(removed, added);

  // 画面の上端にあるブロックより上が変わったときは、その分だけスクロールして位置を保つ。
  const isVisible = (node) => node instanceof Element && node.getBoundingClientRect().bottom > 0;
  const top = window.scrollY > 0 ? oldNodes.find(isVisible) : undefined;
  const anchor = kept.includes(top) ? top : undefined;
  const before = anchor?.getBoundingClientRect().top;

  for (const node of removed) node.remove();
  const next = kept[0] ?? null;
  for (const node of added) content.insertBefore(node, next);

  if (anchor) window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: "instant" });
}

// 折りたたみの数が同じなら、開閉の状態を引き継ぐ。
function keepDetailsOpen(removed, added) {
  const find = (nodes) =>
    nodes.flatMap((node) =>
      node instanceof Element ? [...(node.matches("details") ? [node] : []), ...node.querySelectorAll("details")] : [],
    );
  const from = find(removed);
  const to = find(added);
  if (from.length === to.length) to.forEach((details, index) => (details.open = from[index].open));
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
