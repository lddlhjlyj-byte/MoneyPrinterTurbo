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
# ── 문장(줄)마다 표정·동작·손짓을 그 줄 내용에 맞춰 고른다(2026-12-19). 같은 장면 안에서 같은 동작을 반복하지 않는다.
# (우선순위 위에서부터, 단어가 있으면 그 줄은 해당 연출) 표정은 줄 내용의 감정에 맞춘다: 주의·한계=sad, 기대·좋은 소식=happy, 숫자 놀람=normal+surprised
LINE_RULES = [
    (("주의", "단정할 수는", "한계", "보장하는 것은 아닙니", "중단", "따가움", "붉어짐"), "sad", ["worry", "shrug", "confused"], "shy"),
    (("광고", "재생, 치료", "예외", "오해", "착각"), "angry", ["shakeNo", "shrug"], "pointL"),
    (("할까요", "일까요", "인지,", "무엇을 기준", "어떤 기준"), "normal", ["thinking", "scratchHead", "confused"], "pointR"),
    (("10배", "차이", "1.22배", "1.40배", "81", "125나노", "48건", "1천143명", "31명", "28일", "0.1퍼센트"), "normal", ["surprised", "eureka", "pointForward"], "count"),
    (("첫째", "둘째", "셋째", "넷째", "첫 번째", "두 번째", "세 번째"), "happy", ["present", "pointForward", "nodYes"], "count"),
    (("정리하겠습니다", "핵심", "기억"), "shine", ["eureka", "present"], "up"),
    (("세안",), "happy", ["washFace", "present"], "idle"),
    (("바르", "발라", "도포"), "happy", ["applyCream", "patFace", "present"], "pointR"),
    (("연구", "시험", "임상", "실험", "문헌"), "normal", ["thinking", "present", "balance"], "pointL"),
    (("확인하세요", "살펴보세요", "확인해", "다시 보세요", "구분해야"), "normal", ["pointForward", "nodYes", "present"], "pointR"),
    (("살펴보겠습니다", "오늘은", "먼저", "이제"), "happy", ["present", "hello", "nodYes"], "both"),
    (("다음에도", "도움이 됩니다", "검증하겠습니다"), "happy", ["hello", "nodYes", "present"], "wave"),
    (("가격", "비싼", "저렴"), "normal", ["balance", "shrug", "surprised"], "both"),
]
NEUTRAL = ["nod", "present", "nodYes", "sway", "tilt", "thinking", "pointForward"]
GEST_CYCLE = ["pointR", "up", "pointL", "both", "idle", "count"]


def act_lines(lines, fallback):
    """줄마다 (mood, move, gesture). 직전 줄·같은 장면의 동작과 겹치지 않게 한다."""
    used, acts, pg, pm = [], [], None, None
    for k, ln in enumerate(lines):
        mood, cands, gest = None, [], None
        for words, md, mvs, g in LINE_RULES:
            if any(w in ln for w in words):
                mood, cands, gest = md, list(mvs), g
                break
        if mood is None:
            mood = "normal" if k % 3 else "happy"
        cands += [n for n in NEUTRAL if n not in cands]
        move = next((n for n in cands if n not in used and n != pm), None) or next((n for n in cands if n != pm), cands[0])
        if gest is None or gest == pg:
            gest = next(g for g in GEST_CYCLE[k % len(GEST_CYCLE):] + GEST_CYCLE if g != pg)
        used.append(move); pm = move; pg = gest
        acts.append({"mood": mood, "move": move, "gesture": gest})
    return acts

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
        "mood": mood, "move": move, "gesture": gesture, "acts": act_lines(s["lines"], (mood, move, gesture)),
    })
data = {"name": slug, "part": 1, "series": "노랑이 스킨랩", "rate": "+25%", "scenes": out}
dst = ROOT / f"shorts-video/src/longform-{slug}.json"
dst.write_text(json.dumps(data, ensure_ascii=False, indent=1), "utf-8")
print("장면", len(out), "→", dst)
