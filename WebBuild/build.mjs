// アプリに同梱する JS と CSS を node_modules から作り、Shared/Web に置く。
import { build } from "esbuild";
import { copyFile, readFile, writeFile } from "node:fs/promises";

const out = new URL("../Shared/Web/", import.meta.url);
const modules = new URL("./node_modules/", import.meta.url);

await build({
  entryPoints: ["highlighter.mjs"],
  outfile: new URL("highlighter.min.js", out).pathname,
  bundle: true,
  minify: true,
  format: "iife",
  target: "safari17",
});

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
  ["dompurify/LICENSE", "dompurify.LICENSE.txt"],
  ["github-markdown-css/github-markdown.css", "github-markdown.css"],
  ["github-markdown-css/license", "github-markdown-css.LICENSE.txt"],
  ["markdown-it/LICENSE", "markdown-it.LICENSE.txt"],
  ["mermaid/LICENSE", "mermaid.LICENSE.txt"],
  ["shiki/LICENSE", "shiki.LICENSE.txt"],
]) {
  await copyFile(new URL(from, modules), new URL(to, out));
}
