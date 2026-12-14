#!/usr/bin/env python3
"""롱폼 대본(.md) -> 노랑이 롱폼용 장면 JSON(shorts-video/src/longform-<slug>.json) + 그림 복사.
사용: python3 longform/scripts/make_cards.py <대본.md> <slug>
- 그림: longform/assets/map.json 에 있는 장면은 인포그래픽, 나머지는 longform/photos/<프로젝트>/NN.jpg(사진)
- 대사는 한 글자도 바꾸지 않는다. 표정·동작은 장면 내용에 맞춰 ACTING 표에서 고른다.
"""
import json, re, shutil, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build import parse  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
src, slug = Path(sys.argv[1]), sys.argv[2]
name = src.stem
title, scenes = parse(src.read_text("utf-8"))
mp = json.loads((ROOT / "longform/assets/map.json").read_text("utf-8")).get(name, {})
photos = ROOT / "longform/photos" / name
pub = ROOT / "shorts-video/public/longform" / slug
pub.mkdir(parents=True, exist_ok=True)

# 장면 번호 -> (표정, 동작, 손짓). 대사의 감정·내용에 맞춤(걱정 대사에 웃는 표정 금지)
ACTING = {
    1: ("sad", "worry", "idle"), 2: ("normal", "present", "pointR"), 3: ("happy", "nodYes", "up"),
    4: ("normal", "thinking", "count"), 5: ("normal", "present", "pointL"), 6: ("normal", "shrug", "both"),
    7: ("happy", "nod", "up"), 8: ("shine", "thinking", "count"), 9: ("normal", "surprised", "both"),
    10: ("normal", "scratchHead", "pointR"), 11: ("normal", "thinking", "pointL"), 12: ("normal", "balance", "count"),
    13: ("normal", "shrug", "idle"), 14: ("happy", "pointForward", "count"), 15: ("happy", "nodYes", "pointR"),
    16: ("happy", "applyCream", "idle"), 17: ("normal", "shakeNo", "pointL"), 18: ("shine", "nodYes", "count"),
    19: ("normal", "checkWatch", "up"), 20: ("happy", "hello", "wave"),
}
out = []
for i, s in enumerate(scenes, 1):
    info = str(i) in mp
    img = (ROOT / "longform/assets" / mp[str(i)]) if info else None
    if not info:
        for ext in ("jpg", "jpeg", "png", "webp"):
            f = photos / f"{i:02d}.{ext}"
            if f.exists():
                img = f
                break
    if img is None or not img.exists():
        sys.exit(f"장면 {i}: 그림 파일이 없습니다 ({photos}/{i:02d}.jpg)")
    dest = pub / f"{i:02d}{img.suffix}"
    shutil.copy(img, dest)
    mood, move, gesture = ACTING.get(i, ("normal", "nod", "idle"))
    out.append({
        "voice": " ".join(s["lines"]), "caps": s["lines"],
        "title": re.sub(r"^\d+\.\s*", "", s["name"]),
        "image": f"longform/{slug}/{dest.name}", "kind": "info" if info else "photo",
        "mood": mood, "move": move, "gesture": gesture,
    })
data = {"name": slug, "part": 1, "series": "노랑이 스킨랩", "rate": "+10%", "scenes": out}
dst = ROOT / f"shorts-video/src/longform-{slug}.json"
dst.write_text(json.dumps(data, ensure_ascii=False, indent=1), "utf-8")
print("장면", len(out), "→", dst)
