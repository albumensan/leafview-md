// Marp のスライド。viewer.js が、先頭の設定に marp: true がある文書でだけ読み込む。
import { Marp } from "@marp-team/marp-core";
import { browser } from "@marp-team/marp-core/browser";

/** スライドの HTML と CSS を返す。themes は、@theme の宣言がある CSS の中身。 */
window.renderMarp = (source, themes) => {
  const marp = new Marp({
    // 見出しの大きさを合わせる処理は、setUpSlides で行う。
    script: false,
    // 絵文字を Web 上の画像に置き換えず、Mac の文字で表示する。
    emoji: { shortcode: true, unicode: false },
    math: "mathjax",
  });
  for (const theme of themes) {
    try {
      marp.themeSet.add(theme);
    } catch (error) {
      console.error(error);
    }
  }
  return marp.render(useMathJax(source));
};

/** 大きさを自動で合わせる見出しなどと、WebKit の表示のずれの補正を有効にする。止める関数を返す。 */
window.setUpSlides = (root) => browser(root);

// KaTeX は専用のフォントを Web から読み込むので、図形で描く MathJax を必ず使う。
function useMathJax(source) {
  const [frontMatter] = source.match(/^---[ \t]*\r?\n[\s\S]*?\n---/) ?? [""];
  return frontMatter.replace(/^math:[ \t]*(["']?)katex\1[ \t]*$/m, "math: mathjax") + source.slice(frontMatter.length);
}
