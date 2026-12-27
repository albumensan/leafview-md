// アプリに同梱する JS と CSS を node_modules から作り、Shared/Web に置く。
import { build } from "esbuild";
import { copyFile, readFile, writeFile } from "node:fs/promises";

const out = new URL("../Shared/Web/", import.meta.url);
const modules = new URL("./node_modules/", import.meta.url);

for (const name of ["highlighter", "marp", "plantuml"]) {
  await build({
    entryPoints: [`${name}.mjs`],
    outfile: new URL(`${name}.min.js`, out).pathname,
    bundle: true,
    minify: true,
    format: "iife",
    target: "safari17",
    // Graphviz の部品が Node.js で動くときだけ使うもの。
    external: name === "plantuml" ? ["url"] : [],
  });
}

// 配布済みの JS は、同梱しないソースマップへの参照だけを消して使う。
for (const [from, to] of [
  ["markdown-it/dist/browser/markdown-it.umd.min.js", "markdown-it.min.js"],
  ["mermaid/dist/mermaid.min.js", "mermaid.min.js"],
  ["dompurify/dist/purify.min.js", "purify.min.js"],
]) {
  const source = await readFile(new URL(from, modules), "utf8");
  await writeFile(new URL(to, out), source.replace(/^\/\/# sourceMappingURL=.*\n?/m, ""));
}

for (const [from, to] of [
  // PlantUML が、絵文字、アイコン、テーマを使う図のときだけ読み込む。ファイル名は変えられない。
  ["@plantuml/core/emoji.js", "emoji.js"],
  ["@plantuml/core/openiconic.js", "openiconic.js"],
  ["@plantuml/core/themes.js", "themes.js"],
  ["@marp-team/marp-core/LICENSE", "marp-core.LICENSE.txt"],
  ["@plantuml/core/LICENSE", "plantuml.LICENSE.txt"],
  ["dompurify/LICENSE", "dompurify.LICENSE.txt"],
  ["github-markdown-css/github-markdown.css", "github-markdown.css"],
  ["github-markdown-css/license", "github-markdown-css.LICENSE.txt"],
  ["markdown-it/LICENSE", "markdown-it.LICENSE.txt"],
  ["mermaid/LICENSE", "mermaid.LICENSE.txt"],
  ["shiki/LICENSE", "shiki.LICENSE.txt"],
]) {
  await copyFile(new URL(from, modules), new URL(to, out));
}

// アプリのメニューに並べる、PlantUML のテーマの名前。themes.js は PLANTUML_THEMES に登録するだけのもの。
await import(new URL("@plantuml/core/themes.js", modules));
// 矢印のラベルが白い背景に白い文字になり、読めないテーマは並べない。図の中の !theme では使える。
const unreadable = [
  "black-knight", "cyborg", "cyborg-outline", "hacker", "minty", "sandstone",
  "sketchy", "spacelab", "spacelab-white", "superhero", "superhero-outline", "united",
];
const themes = Object.keys(globalThis.PLANTUML_THEMES)
  .filter((name) => name !== "_none_" && !unreadable.includes(name));
await writeFile(new URL("plantuml-themes.json", out), `${JSON.stringify(themes, null, 2)}\n`);
