// 読み込み先を埋め込み、ダブルクリックで遊べる配布版を作る。
const fs = require("node:fs");
const read = (file) => fs.readFileSync(file, "utf8");
const data = (name, type) =>
  "data:" + type + ";base64," + fs.readFileSync(name).toString("base64");
const tiles = {};
for (const key of ["iron-dark", "stone-tomb", "lava-field", "steel-chased"])
  tiles[key] = data("art/art-pack/textures/" + key + ".jpg", "image/jpeg");
let page = read("index.html");
page = page.replace(
  /<link rel="stylesheet" href="game\/ui.css"\s*\/?>/,
  "<style>" + read("game/ui.css") + "</style>",
);
page = page.replace(/<script src="game\/([\w.]+)"><\/script>/g, (_, file) => {
  let source = read("game/" + file);
  if (file === "view.js")
    source =
      "const tiles=" +
      JSON.stringify(tiles) +
      ";\n" +
      source.replace(/loader\.load\([^)]*\)/, "loader.load(tiles[name])");
  if (file === "play.js")
    source = source.replace(
      "game/night.mp3",
      data("game/night.mp3", "audio/mpeg"),
    );
  return "<script>" + source.replace(/<\/script/gi, "<\\/script") + "</script>";
});
page +=
  "\n<!--\n" +
  read("game/THREE-LICENSE.txt") +
  "\n" +
  read("SOURCES.md") +
  "\n-->";
fs.writeFileSync("hellball2.html", page);
