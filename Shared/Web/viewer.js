// Markdown の中の HTML も描画する。安全でないものは sanitize で取り除く。
const md = window.markdownit({ html: true, linkify: true });

// Swift 側（MarkdownWebView）から呼ばれる。
async function renderMarkdown(source, replacingAll) {
  const id = ++renderID;
  const content = document.getElementById("content");
  if (isMarp(source)) {
    await loadScript("marp.min.js");
    // 読み込んでいる間に新しい内容が届いたら、古い内容は表示しない。
    if (id === renderID) showSlides(content, source);
    return;
  }
  if (slides) hideSlides(content);
  const fragment = sanitize(md.render(source));
  useLocalImages(fragment);
  prepareDiagrams(fragment);
  if (replacingAll) shownBlocks = [];
  updateBlocks(content, fragment);
  highlightCodeBlocks(content);
  renderDiagrams();
}

let renderID = 0;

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

  // 画面の上端にあるブロックを目印にし、更新後も同じ高さに見えるようにスクロールする。
  // そのブロック自体が変わったときは、直前の残っているブロックを目印にする。
  const top = oldNodes.indexOf(topVisibleBlock());
  const anchor = oldNodes.slice(0, top + 1).findLast((node) => node instanceof Element && used.has(node));
  const before = anchor && blockRect(anchor).top;

  // 前の図の中身を移すと高さが変わるので、位置を測ったあとに行う。
  const added = newNodes.filter((node) => used.has(node));
  keepDetailsOpen(removed, added);
  keepOldDiagrams(removed, added);

  for (const node of removed) node.remove();
  // すでに正しい位置にあるブロックは動かさない。
  let next = content.firstChild;
  for (const node of nodes) {
    if (node === next) next = next.nextSibling;
    else content.insertBefore(node, next);
  }

  if (anchor) window.scrollBy({ top: blockRect(anchor).top - before, behavior: "instant" });
}

// 画面の上端にかかっているブロック。先頭までスクロールしているときは undefined。
function topVisibleBlock() {
  if (window.scrollY <= 0) return undefined;
  return [...document.getElementById("content").children].find((block) => blockRect(block).bottom > 0);
}

// 拡大・縮小の影響を除いた、画面上でのブロックの位置。
// getBoundingClientRect は、WebKit の版によって CSS の zoom で割った値を返すので、実際の大きさに直す。
function blockRect(block) {
  const content = document.getElementById("content");
  const ratio = document.body.getBoundingClientRect().height / content.getBoundingClientRect().height;
  const scale = Math.abs(ratio - zoom) < Math.abs(ratio - 1) ? zoom : 1;
  const { top, bottom, height } = block.getBoundingClientRect();
  return { top: top * scale, bottom: bottom * scale, height: height * scale };
}

const zoomLevels = [0.5, 0.75, 0.85, 1, 1.15, 1.25, 1.5, 1.75, 2, 2.5, 3];
let zoom = 1;

// 以下の 3 つは Swift 側（Zoom）から呼ばれる。
function zoomIn() {
  setZoom(zoomLevels.find((level) => level > zoom) ?? zoom);
}

function zoomOut() {
  setZoom(zoomLevels.findLast((level) => level < zoom) ?? zoom);
}

function resetZoom() {
  setZoom(1);
}

// 文字を折り返し直して拡大・縮小し、画面の上端に見えていた場所を保つ。
function setZoom(level) {
  const block = topVisibleBlock();
  const before = block && blockRect(block);
  zoom = level;
  applyZoom();
  if (!block) return;
  const after = blockRect(block);
  // ブロックの途中が上端にあるときは、その割合を保つ。
  const target = before.top < 0 ? (before.top / before.height) * after.height : before.top;
  window.scrollBy({ top: after.top - target, behavior: "instant" });
}

function applyZoom() {
  const { style } = document.getElementById("content");
  // スライドは文字を折り返さず、幅を変えて全体を拡大・縮小する。
  style.zoom = slides ? "" : zoom;
  style.setProperty("--slide-zoom", zoom);
  // 横に広い図は本文の幅に縮めて表示するので、拡大したときは縮める幅も広げる。
  style.setProperty("--diagram-width", `${Math.max(zoom, 1) * 100}%`);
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

DOMPurify.addHook("uponSanitizeAttribute", (node, data) => {
  // style は、表の列をそろえるために markdown-it が付けるものだけを残す。
  // 図（SVG）では、色や線の指定に使われるので残す。
  if (data.attrName === "style" && !(node instanceof SVGElement) && !/^text-align:(left|center|right)$/.test(data.attrValue)) {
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

// CSS の url(…) にある相対パスを、useLocalImages と同じように置き換える。
function useLocalImagesInCSS(css) {
  return css.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]*))\s*\)/g, (match, double, single, bare) => {
    const src = double ?? single ?? bare;
    const url = localImageURL(src);
    return url === src || src.startsWith("#") ? match : `url("${url}")`;
  });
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

// 先頭の設定に marp: true がある文書を、Marp のスライドとして表示する。
function isMarp(source) {
  const frontMatter = source.match(/^---[ \t]*\r?\n([\s\S]*?)\n---[ \t\r]*(\n|$)/)?.[1];
  return frontMatter !== undefined && /^marp:[ \t]*true[ \t]*$/m.test(frontMatter);
}

// 表示中のスライド。元の文字列（source）と、補正を止める関数（stop）。スライドでなければ undefined。
let slides;
let marpThemes = [];

// Swift 側から呼ばれる。@theme の宣言がある、自作 CSS の一覧を渡す。
function setMarpThemes(themes) {
  marpThemes = themes;
  if (slides) showSlides(document.getElementById("content"), slides.source);
}

// 本文用の CSS と混ざらないように、スライドは Shadow DOM の中に表示する。
// スクリプトなどの危険な HTML は、marp-core が取り除く。
function showSlides(content, source) {
  if (!slides) {
    shownBlocks = [];
    const host = document.createElement("div");
    host.className = "leaf-slides";
    host.attachShadow({ mode: "open" });
    content.replaceChildren(host);
  }
  const root = content.firstElementChild.shadowRoot;
  const { html, css } = window.renderMarp(source, marpThemes);

  const template = document.createElement("template");
  template.innerHTML = html;
  const fragment = document.importNode(template.content, true);
  useLocalImages(fragment);
  for (const element of fragment.querySelectorAll('[style*="url("]')) {
    element.setAttribute("style", useLocalImagesInCSS(element.getAttribute("style")));
  }
  const style = document.createElement("style");
  style.textContent = useLocalImagesInCSS(css);
  const layout = document.createElement("style");
  layout.textContent = slideLayout;

  const top = window.scrollY;
  root.replaceChildren(style, layout, fragment);
  slides = { source, stop: window.setUpSlides(root) };
  applyZoom();
  window.scrollTo({ top, behavior: "instant" });
}

const slideLayout = `
  .marpit > svg {
    display: block;
    margin-bottom: 24px;
    box-shadow: 0 0 0 1px rgb(128 128 128 / 30%), 0 2px 8px rgb(0 0 0 / 15%);
  }
`;

function hideSlides(content) {
  slides.stop();
  slides = undefined;
  content.replaceChildren();
  applyZoom();
}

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

// コードブロックの言語名と、図を描く関数。
const diagramRenderers = new Map([["mermaid", drawMermaid], ["plantuml", drawPlantUML], ["puml", drawPlantUML]]);

// 図ごとの、元の文字列（source）、描く関数（draw）、描画済みの外観とテーマ（rendered）。
const diagrams = new WeakMap();

// 図のコードブロックを、あとで図に置き換わる要素で包む。
function prepareDiagrams(fragment) {
  for (const code of fragment.querySelectorAll('pre > code[class^="language-"]')) {
    const draw = diagramRenderers.get(code.className.slice("language-".length));
    if (!draw) continue;
    const pre = code.parentElement;
    const diagram = document.createElement("div");
    diagram.className = "leaf-diagram";
    diagrams.set(diagram, { source: code.textContent, draw });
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

// まだ描いていない図と、外観やテーマが変わった図を、順番に描く。
function renderDiagrams() {
  diagramQueue = diagramQueue.then(renderPendingDiagrams).catch(console.error);
}

async function renderPendingDiagrams() {
  const dark = darkAppearance.matches;
  const look = `${dark} ${plantUMLTheme}`;
  for (const diagram of document.querySelectorAll(".leaf-diagram")) {
    const state = diagrams.get(diagram);
    if (!state || !diagram.isConnected || state.rendered === look) continue;
    let nodes;
    try {
      nodes = await state.draw(state.source, dark);
    } catch (error) {
      nodes = diagramError(error, state.source);
    }
    diagram.replaceChildren(...nodes);
    state.rendered = look;
  }
}

async function drawMermaid(source, dark) {
  // 部品は大きいので、必要になったときに一度だけ読み込む。
  await loadScript("mermaid.min.js");
  const workspace = document.querySelector("body > #diagram-workspace");
  workspace.style.width = `${document.getElementById("content").clientWidth}px`;
  try {
    window.mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      suppressErrorRendering: true,
      theme: dark ? "dark" : "default",
      fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
    });
    const { svg } = await window.mermaid.render(`leaf-mermaid-${++diagramCount}`, source, workspace);
    const template = document.createElement("template");
    template.innerHTML = svg;
    return template.content.childNodes;
  } finally {
    workspace.replaceChildren();
  }
}

let plantUMLTheme = "";

// Swift 側から呼ばれる。テーマを使わないときは空文字を渡す。
function setPlantUMLTheme(name) {
  plantUMLTheme = name;
  renderDiagrams();
}

async function drawPlantUML(source, dark) {
  await loadScript("plantuml.min.js");
  let text = source;
  let addedLines = 0;
  if (!/^\s*@start/m.test(text)) {
    text = `@startuml\n${text}\n@enduml`;
    addedLines++;
  }
  // 図の中でテーマを指定しているときは、そちらを使う。
  const hasOwnTheme = /^\s*!theme\s/m.test(text);
  if (plantUMLTheme && !hasOwnTheme) {
    text = text.replace(/^\s*@start.*$/m, (start) => `${start}\n!theme ${plantUMLTheme}`);
    addedLines++;
  }
  // テーマの色は明るい背景が前提なので、ダークでも明るい配色で描く。
  const themed = hasOwnTheme || plantUMLTheme !== "";
  const svg = await window.renderPlantUML(text, dark && !themed);
  const fragment = DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    RETURN_DOM_FRAGMENT: true,
  });
  // 誤りがあると、理由を書いた画像が返る。ほかの図と同じ形で表示するため、行番号と理由を取り出す。
  const texts = [...fragment.querySelectorAll("text")].map((text) => text.textContent.trim());
  const line = texts[1]?.match(/^\[From textarea \(line (\d+)\)/)?.[1];
  if (line) throw new Error(`${line - addedLines} 行目: ${texts.at(-1)}`);
  // ダークのとき、図によって付く背景色を消し、本文の背景になじませる。
  const background = fragment.querySelector('svg > rect[fill="#1B1B1B"]');
  if (background) {
    background.parentElement.style.removeProperty("background-color");
    background.remove();
  }
  if (dark && themed && !fragment.querySelector("svg > rect")) {
    fragment.firstElementChild.style.backgroundColor = "white";
  }
  return fragment.childNodes;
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
