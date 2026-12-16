#!/usr/bin/env python3
"""브랜드 자산(캐릭터시트·채널아트·팔레트·음성 설정)을 brand/ 폴더에 다시 만든다.
사용: python3 pipeline/brand_build.py            (표정 목록·팔레트·글꼴 JSON만 갱신)
      python3 pipeline/brand_build.py --render   (표정 시트·프로필·배너 이미지도 렌더링. 브라우저 경로는 환경변수 CHROME)
"""
import json, os, re, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "shorts-video/src"
B = ROOT / "brand"

expr = (SRC / "Expr.tsx").read_text("utf-8")
body = expr.split("export const EXPRS = {")[1].split("} satisfies")[0]
keys = re.findall(r"^  (\w+): \{ eye:", body, re.M)
labels = dict(re.findall(r"(\w+): \"([^\"]+)\"", expr.split("EXPR_LABELS")[1].split("};")[0]))
moods = [{"key": "normal", "label": "기본"}] + [{"key": k, "label": labels.get(k, k)} for k in keys]
moods += [{"key": k, "label": l, "legacy": True} for k, l in (("happy", "웃음"), ("sad", "슬픔"), ("angry", "화남"), ("shine", "반짝"), ("teary", "눈물"))]
(B / "character/moods.json").write_text(json.dumps(moods, ensure_ascii=False, indent=1), "utf-8")

bg = (SRC / "Bg.tsx").read_text("utf-8")
pal = re.findall(r'\{ bg: "(#\w+)", ray: "(#\w+)", accent: "(#\w+)", ink: "(#\w+)" \}', bg)
(B / "design/palettes.json").write_text(json.dumps([dict(zip(("bg", "ray", "accent", "ink"), p)) for p in pal], ensure_ascii=False, indent=1), "utf-8")
print(f"표정 {len(moods)}개, 팔레트 {len(pal)}개 기록")

if "--render" in sys.argv:
    chrome = os.environ.get("CHROME", "")
    extra = [f"--browser-executable={chrome}"] if chrome else []
    for comp, out in (("ExprSheet", "character/expression-sheet.png"), ("Profile", "channel-art/profile.png"), ("Banner", "channel-art/banner.png")):
        subprocess.run(["npx", "remotion", "still", comp, str(B / out), *extra], cwd=ROOT / "shorts-video", check=True)
