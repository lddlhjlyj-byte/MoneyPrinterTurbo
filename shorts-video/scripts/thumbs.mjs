// 여러 영상의 표지를 한 번에 만든다. 사용: node scripts/thumbs.mjs <출력폴더> <cards.json 경로들...>
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
const [out, ...files] = process.argv.slice(2);
const browserExecutable = process.env.CHROME || undefined;
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
fs.mkdirSync(out, { recursive: true });
let ok = 0;
for (const f of files) {
  try {
    const cards = JSON.parse(fs.readFileSync(f, "utf8"));
    const name = path.basename(path.dirname(path.dirname(f)));
    const inputProps = { cards: { ...cards, name } };
    const comp = await selectComposition({ serveUrl, id: "Thumbnail", inputProps, browserExecutable });
    await renderStill({ composition: comp, serveUrl, output: path.join(out, name + ".png"), inputProps, browserExecutable });
    ok++;
  } catch (e) { console.log("실패", f, String(e).slice(0, 120)); }
}
console.log("완료", ok, "/", files.length);
