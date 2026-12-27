// コードブロックの色付け。viewer.js が、色付けの必要な文書でだけ読み込む。
import { createHighlighterCoreSync } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import githubDark from "shiki/themes/github-dark.mjs";
import githubLight from "shiki/themes/github-light.mjs";

import c from "shiki/langs/c.mjs";
import css from "shiki/langs/css.mjs";
import diff from "shiki/langs/diff.mjs";
import docker from "shiki/langs/docker.mjs";
import go from "shiki/langs/go.mjs";
import html from "shiki/langs/html.mjs";
import java from "shiki/langs/java.mjs";
import javascript from "shiki/langs/javascript.mjs";
import json from "shiki/langs/json.mjs";
import kotlin from "shiki/langs/kotlin.mjs";
import markdown from "shiki/langs/markdown.mjs";
import php from "shiki/langs/php.mjs";
import python from "shiki/langs/python.mjs";
import ruby from "shiki/langs/ruby.mjs";
import rust from "shiki/langs/rust.mjs";
import shellscript from "shiki/langs/shellscript.mjs";
import sql from "shiki/langs/sql.mjs";
import swift from "shiki/langs/swift.mjs";
import toml from "shiki/langs/toml.mjs";
import tsx from "shiki/langs/tsx.mjs";
import typescript from "shiki/langs/typescript.mjs";
import xml from "shiki/langs/xml.mjs";
import yaml from "shiki/langs/yaml.mjs";

const highlighter = createHighlighterCoreSync({
  themes: [githubLight, githubDark],
  langs: [
    c, css, diff, docker, go, html, java, javascript, json, kotlin, markdown, php,
    python, ruby, rust, shellscript, sql, swift, toml, tsx, typescript, xml, yaml,
  ],
  engine: createJavaScriptRegexEngine({ forgiving: true }),
});

const languages = new Set(highlighter.getLoadedLanguages());

/** 色付けした <pre> の HTML を返す。対応していない言語なら null。 */
window.highlightCode = (code, language) => {
  if (!languages.has(language)) return null;
  return highlighter.codeToHtml(code, {
    lang: language,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: "light-dark()",
    // JavaScriptCore では JS / TS の初回の処理が既定の制限（500 ms）を超え、色付けが途中で切れる。
    tokenizeTimeLimit: 0,
    // 背景は CSS で決める。直接の指定が残ると、自作 CSS で変えられない。
    transformers: [{ pre: (node) => { delete node.properties.style; } }],
  });
};
