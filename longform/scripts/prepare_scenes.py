"""GPT가 올린 장면 SVG(20개)를 영상 배경 PNG로 바꾼다. 원본 SVG는 수정하지 않는다.
- 하단 제작 메모 막대(예: '~하는 장면')는 지운다. 설명은 자막이 한다.
- 자막이 잘 보이도록 아래 200px에 어두운 띠를 깐다.
- 18번 장면의 빈 체크박스는 같은 SVG에 적힌 요점(전달 경로·전달 기술·제품 근거) 글자로 채운다.
사용: python3 longform/scripts/prepare_scenes.py <프로젝트이름>
필요: rsvg-convert (apt: librsvg2-bin), 글꼴 NanumGothic
"""
import re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
name = sys.argv[1] if len(sys.argv) > 1 else "PDRN_04_완성대본"
src_dir = ROOT / "projects" / name / "08_scene"
out_dir = ROOT / "assets" / "scenes" / name
out_dir.mkdir(parents=True, exist_ok=True)

STRIP = '<defs><linearGradient id="dk" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#111827" stop-opacity="0"/><stop offset="1" stop-color="#111827" stop-opacity=".92"/></linearGradient></defs><rect x="0" y="860" width="1920" height="220" fill="url(#dk)"/>'
SUMMARY = ["전달 경로", "전달 기술", "제품 근거"]

for f in sorted(src_dir.glob("scene_*.svg")):
    n = int(f.stem.split("_")[1])
    s = f.read_text("utf-8")
    s = re.sub(r'<rect x="90" y="930"[^>]*/><text[^>]*>[^<]*</text>', "", s)   # 제작 메모 막대
    if n == 18:   # 빈 체크박스 → 글자 있는 요점 카드
        a, b = s.index('<rect x="420"'), s.index("</svg>")
        cards = "".join(
            f'<rect x="{x}" y="380" width="460" height="360" rx="30" fill="#FFFFFF" stroke="#2F78B7" stroke-width="8"/>'
            f'<text x="{x+230}" y="500" text-anchor="middle" font-size="90" font-family="NanumGothic" font-weight="700" fill="#65A9A2">{i+1}</text>'
            f'<text x="{x+230}" y="640" text-anchor="middle" font-size="64" font-family="NanumGothic" font-weight="700" fill="#193B60">{t}</text>'
            for i, (x, t) in enumerate(zip((150, 730, 1310), SUMMARY)))
        s = s[:a] + cards + s[b:]
    s = s.replace("</svg>", STRIP + "</svg>")
    s = s.replace('font-family="sans-serif"', 'font-family="NanumGothic"')
    tmp = out_dir / f"{f.stem}.svg"
    tmp.write_text(s, "utf-8")
    png = out_dir / f"scene_{n:02d}.png"
    subprocess.run(["rsvg-convert", "-w", "1920", "-h", "1080", str(tmp), "-o", str(png)], check=True)
    tmp.unlink()
print("완료:", len(list(out_dir.glob("*.png"))), "개 →", out_dir)
