#!/usr/bin/env python3
"""queue.json의 한 항목 상태를 한 줄로 출력한다(Actions 요약용). 사용: queue_summary.py <name>"""
import json
import sys
from pathlib import Path

q = json.loads((Path(__file__).parents[2] / "content/queue.json").read_text("utf-8"))
e = next(x for x in q if x["name"] == sys.argv[1])
print(f"- 상태: {e['status']} | 영상 ID: {e.get('videoId', '없음')} | 공개 예약(UTC): {e.get('publishAt')} | 오류: {e.get('error', '없음')}")
