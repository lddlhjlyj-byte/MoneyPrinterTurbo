#!/usr/bin/env python3
"""영상별 진행 상태 점검(읽기만 함). 작업이 끝날 때마다 돌려 그 표를 그대로 보고한다.
빈칸(X)이 있으면 '완료'라고 말하지 않는다. 사용: python3 pipeline/status_check.py [이름 ...]"""
import json, sys
from pathlib import Path
R = Path(__file__).resolve().parents[1]
q = {x["name"]: x for x in json.loads((R / "content/queue.json").read_text("utf-8"))}
names = sys.argv[1:] or sorted(p.stem for p in (R / "content/videos").glob("*.mp4") if not p.stem.endswith(".youtube"))
ok = lambda b: "O" if b else "X"
print(f"{'영상':34}렌더 만화판 썸네일 메타 목록 업로드 올라갈파일(사용자사진)  공개예약")
for n in names:
    v = R / f"content/videos/{n}.mp4"; t = R / f"content/videos/{n}.youtube.mp4"
    inbox = R / f"projects/{n}/07_video/inbox"
    photos = len([f for f in inbox.glob("*") if f.suffix.lower() in (".jpg", ".png", ".jpeg")]) if inbox.exists() else 0
    e = q.get(n)
    cartoon = bool(e and e.get("youtube_cartoon"))
    use = ("만화판(사진 없음)" if cartoon and t.exists() else "본편" + (f"(사진 {photos}장)" if photos else ""))
    if t.exists() and not cartoon and e and e.get("status") == "uploaded" and photos:
        use += " ※기존 업로드는 만화판일 수 있음"
    print(f"{n:34}{ok(v.exists()):5}{ok(t.exists()):5}{ok((R/f'content/thumbnails/{n}.png').exists()):6}{ok((R/f'content/metadata/{n}.json').exists() or (e and e.get('description'))):5}{ok(e):5}{ok(e and e.get('status')=='uploaded'):6}{use:28}{(e or {}).get('publishAt','-')}")
