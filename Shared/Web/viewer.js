// Markdown の中の HTML も描画する。安全でないものは sanitize で取り除く。
const md = window.markdownit({ html: true, linkify: true });

// Swift 側（MarkdownWebView）から呼ばれる。
function renderMarkdown(source, replacingAll) {
  const content = document.getElementById("content");
  const fragment = sanitize(md.render(source));
  useLocalImages(fragment);
  prepareDiagrams(fragment);
  if (replacingAll) shownBlocks = [];
  updateBlocks(content, fragment);
  highlightCodeBlocks(content);
  renderDiagrams();
}

// 表示中の各ブロックの、色付けする前の HTML。content.childNodes と同じ順に並ぶ。
let shownBlocks = [];

// 同じ内容のブロックは表示中のものを使い続け、変わったブロックだけを差し替える。
// 使い続けるブロックでは、画像、コードの色、折りたたみの状態がそのまま保たれる。
function updateBlocks(content, fragment) {
  const oldNodes = [...content.childNodes];
  const newNodes = [...fragment.childNodes];
  const newBlocks = newNodes.map((node) => node.outerHTML ?? node.textContent);

  const reusable = new Map();
  shownBlocks.forEach((html, index) => {
    if (!reusable.has(html)) reusable.set(html, []);
    reusable.get(html).push(oldNodes[index]);
  });
  // 同じ内容のブロックが複数あるときは、前から順に使う。
  const nodes = newNodes.map((node, index) => reusable.get(newBlocks[index])?.shift() ?? node);
  shownBlocks = newBlocks;

  const used = new Set(nodes);
  const removed = oldNodes.filter((node) => !used.has(node));
  const added = newNodes.filter((node) => used.has(node));
  keepDetailsOpen(removed, added);
  keepOldDiagrams(removed, added);

  // 画面の上端にあるブロックを目印にし、更新後も同じ高さに見えるようにスクロールする。
  // そのブロック自体が変わったときは、直前の残っているブロックを目印にする。
  const isVisible = (node) => node instanceof Element && node.getBoundingClientRect().bottom > 0;
  const top = window.scrollY > 0 ? oldNodes.findIndex(isVisible) : -1;
  const anchor = oldNodes.slice(0, top + 1).findLast((node) => node instanceof Element && used.has(node));
  const before = anchor?.getBoundingClientRect().top;

  for (const node of removed) node.remove();
  // すでに正しい位置にあるブロックは動かさない。
  let next = content.firstChild;
  for (const node of nodes) {
    if (node === next) next = next.nextSibling;
    else content.insertBefore(node, next);
  }

  if (anchor) window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: "instant" });
}

// 折りたたみの数が同じなら、開閉の状態を引き継ぐ。
function keepDetailsOpen(removed, added) {
  const from = findAll(removed, "details");
  const to = findAll(added, "details");
  if (from.length === to.length) to.forEach((details, index) => (details.open = from[index].open));
}

function findAll(nodes, selector) {
  return nodes
    .filter((node) => node instanceof Element)
    .flatMap((node) => [...(node.matches(selector) ? [node] : []), ...node.querySelectorAll(selector)]);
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
darkAppearance.addEventListener("change", () => renderDiagrams());
document.addEventListener("DOMContentLoaded", updateAppearanceClass);

async function highlightCodeBlocks(content) {
  const blocks = content.querySelectorAll('pre > code[class^="language-"]');
  if (blocks.length === 0) return;

  // 色付けの部品は大きいので、必要になったときに一度だけ読み込む。
  // 文書内の id="highlightCode" も window から見えるので、関数かどうかで判定する。
  if (typeof window.highlightCode !== "function") await loadScript("highlighter.min.js");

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

// 図ごとの、元の文字列（source）と、描画済みの内容（rendered）。
const diagrams = new WeakMap();

// mermaid のコードブロックを、あとで図に置き換わる要素で包む。
function prepareDiagrams(fragment) {
  for (const code of fragment.querySelectorAll("pre > code.language-mermaid")) {
    const pre = code.parentElement;
    const diagram = document.createElement("div");
    diagram.className = "leaf-diagram";
    diagrams.set(diagram, { source: code.textContent });
    // Shiki で色付けする対象から外す。
    code.removeAttribute("class");
    pre.replaceWith(diagram);
    diagram.append(pre);
  }
}

// 図の数が同じなら、新しい図ができるまで前の図を表示しておく。
function keepOldDiagrams(removed, added) {
  const from = findAll(removed, ".leaf-diagram");
  const to = findAll(added, ".leaf-diagram");
  if (from.length === to.length) to.forEach((diagram, index) => diagram.replaceChildren(...from[index].childNodes));
}

let diagramQueue = Promise.resolve();
let diagramCount = 0;

// まだ描いていない図と、外観が変わった図を描く。mermaid の設定は全体で 1 つなので、順番に処理する。
function renderDiagrams() {
  diagramQueue = diagramQueue.then(renderPendingDiagrams).catch(console.error);
}

async function renderPendingDiagrams() {
  const theme = darkAppearance.matches ? "dark" : "default";
  for (const diagram of document.querySelectorAll(".leaf-diagram")) {
    const state = diagrams.get(diagram);
    if (!state || !diagram.isConnected || state.rendered === theme) continue;
    // 部品は大きいので、必要になったときに一度だけ読み込む。
    await loadScript("mermaid.min.js");
    diagram.replaceChildren(...(await drawMermaid(state.source, theme)));
    state.rendered = theme;
  }
}

async function drawMermaid(source, theme) {
  const workspace = document.getElementById("diagram-workspace");
  workspace.style.width = `${document.getElementById("content").clientWidth}px`;
  try {
    window.mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      suppressErrorRendering: true,
      theme,
      fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
    });
    const { svg } = await window.mermaid.render(`leaf-mermaid-${++diagramCount}`, source, workspace);
    const template = document.createElement("template");
    template.innerHTML = svg;
    return template.content.childNodes;
  } catch (error) {
    return diagramError(error, source);
  } finally {
    workspace.replaceChildren();
  }
}

// 描けない図は、その場所に理由と元の文字列を表示する。
function diagramError(error, source) {
  const message = document.createElement("div");
  message.className = "leaf-diagram-error";
  message.textContent = `図を描画できません: ${error?.message ?? error}`;
  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.textContent = source;
  pre.append(code);
  return [message, pre];
}

const loadingScripts = new Map();

function loadScript(name) {
  if (!loadingScripts.has(name)) {
    loadingScripts.set(name, new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = name;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    }));
  }
  return loadingScripts.get(name);
}
