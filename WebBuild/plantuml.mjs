// PlantUML と、クラス図などの配置に使う Graphviz を 1 つのファイルにまとめる。
import "@plantuml/core/viz-global.js";
import { renderToString } from "@plantuml/core";

const render = (source, dark) =>
  new Promise((resolve, reject) => {
    renderToString(source.split(/\r?\n/), resolve, (message) => reject(new Error(message)), { dark });
  });

// viewer.js から呼ばれる。描画した SVG の文字列を返す。
window.renderPlantUML = async (source, dark) => {
  // PlantUML は図の種類を推測するとき、直前に描いた図の種類を優先する。前の図に左右されて
  // シーケンス図がクラス図などになるのを防ぐため、毎回、短いシーケンス図を先に描く。
  await render("@startuml\nA -> B\n@enduml", dark);
  return render(source, dark);
};
