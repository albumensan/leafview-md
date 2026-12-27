// PlantUML と、クラス図などの配置に使う Graphviz を 1 つのファイルにまとめる。
import "@plantuml/core/viz-global.js";
import { renderToString } from "@plantuml/core";

// viewer.js から呼ばれる。描画した SVG の文字列を返す。
window.renderPlantUML = (source, dark) =>
  new Promise((resolve, reject) => {
    renderToString(source.split(/\r?\n/), resolve, (message) => reject(new Error(message)), { dark });
  });
