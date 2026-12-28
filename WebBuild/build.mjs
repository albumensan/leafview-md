// アプリに同梱する JS と CSS を node_modules から作り、Shared/Web に置く。
import { build } from "esbuild";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { writeNotices } from "./notices.mjs";

const out = new URL("../Shared/Web/", import.meta.url);
const modules = new URL("./node_modules/", import.meta.url);

const bundledFiles = [];
for (const name of ["highlighter", "marp", "plantuml"]) {
  const { metafile } = await build({
    entryPoints: [`${name}.mjs`],
    outfile: new URL(`${name}.min.js`, out).pathname,
    bundle: true,
    minify: true,
    format: "iife",
    target: "safari17",
    metafile: true,
    // Graphviz の部品が Node.js で動くときだけ使うもの。
    external: name === "plantuml" ? ["url"] : [],
  });
  for (const { inputs } of Object.values(metafile.outputs)) {
    bundledFiles.push(...Object.keys(inputs).filter((path) => inputs[path].bytesInOutput > 0));
  }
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
  ["github-markdown-css/github-markdown.css", "github-markdown.css"],
]) {
  await copyFile(new URL(from, modules), new URL(to, out));
}

await writeNotices(bundledFiles, modules, new URL("THIRD_PARTY_NOTICES.txt", out));

// GPL のテーマは同梱しない。themes.js は、1 行に 1 つずつテーマを登録するだけのもの。
const themesSource = await readFile(new URL("@plantuml/core/themes.js", modules), "utf8");
const themeLines = themesSource.split("\n").filter((line) => !/\\nlicense: [^\\]*GPL/.test(line));
await writeFile(new URL("themes.js", out), themeLines.join("\n"));

// アプリのメニューに並べる、PlantUML のテーマの名前。
await import(new URL("themes.js", out));
// 矢印のラベルが白い背景に白い文字になり、読めないテーマは並べない。図の中の !theme では使える。
const unreadable = [
  "black-knight", "cyborg", "cyborg-outline", "hacker", "minty", "sandstone",
  "sketchy", "spacelab", "spacelab-white", "superhero", "superhero-outline", "united",
];
const themes = Object.keys(globalThis.PLANTUML_THEMES)
  .filter((name) => name !== "_none_" && !unreadable.includes(name));
await writeFile(new URL("plantuml-themes.json", out), `${JSON.stringify(themes, null, 2)}\n`);
