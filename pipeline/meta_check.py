#!/usr/bin/env python3
"""게시 전 필수 항목 검사: 영상·썸네일·제목·설명·태그. 사용: python3 pipeline/meta_check.py <이름>"""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
name = sys.argv[1]
bad = []
p = ROOT / f"content/metadata/{name}.json"
if p.exists():
    m = json.loads(p.read_text("utf-8"))
else:
    q = json.loads((ROOT / "content/queue.json").read_text("utf-8"))
    m = next((x for x in q if x["name"] == name), {})
for f in (f"content/videos/{name}.mp4", f"content/thumbnails/{name}.png"):
    if not (ROOT / f).exists():
        bad.append(f"파일 없음: {f}")
t, d, g = m.get("title", ""), m.get("description", ""), m.get("tags", [])
if not 0 < len(t) <= 100: bad.append("제목 없음 또는 100자 초과")
if "#" in t: bad.append("제목에 해시태그 있음(설명에 넣기)")
if len(d) < 50: bad.append("설명 부족")
if "전문의" not in d: bad.append("설명에 상담 안내 문구 없음")
if not 3 <= d.count("#") <= 15: bad.append("설명 해시태그는 3~15개")
if not g or sum(map(len, g)) > 450: bad.append("태그 없음 또는 너무 김")
for w in json.loads((ROOT / "pipeline/auto/config.json").read_text("utf-8"))["banned_words"]:
    if w in t + d + " ".join(g): print("확인 필요 단어:", w)
print("\n".join(bad) if bad else "필수 항목 통과")
sys.exit(1 if bad else 0)
