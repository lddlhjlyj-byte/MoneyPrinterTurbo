// 번들 폰트(모두 SIL OFL 1.1, 상업 사용 가능). 라이선스 원문은 public/fonts/*-OFL.txt
import { continueRender, delayRender, staticFile } from "remotion";

export const FONT_HEAD = '"Black Han Sans", "Noto Sans KR", sans-serif'; // 큰 제목
export const FONT_SUB = '"Do Hyeon", "Noto Sans KR", sans-serif'; // 항목 제목
export const FONT_CAP = '"Jua", "Noto Sans KR", sans-serif'; // 자막

const FILES: [string, string][] = [
  ["Black Han Sans", "black-han-sans"],
  ["Do Hyeon", "do-hyeon"],
  ["Jua", "jua"],
];

if (typeof document !== "undefined") {
  const h = delayRender("fonts");
  Promise.all(
    FILES.flatMap(([family, file]) =>
      ["korean", "latin"].map((sub) =>
        new FontFace(family, `url(${staticFile(`fonts/${file}-${sub}-400-normal.woff2`)})`, {
          weight: "400",
          unicodeRange: sub === "latin" ? "U+0000-00FF" : "U+1100-11FF,U+3130-318F,U+AC00-D7AF,U+2000-206F,U+3000-303F",
        })
          .load()
          .then((ff) => document.fonts.add(ff)),
      ),
    ),
  )
    .catch((e) => console.error("font load failed", e))
    .finally(() => continueRender(h));
}
