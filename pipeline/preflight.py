"""렌더링·업로드 전 기계 점검 한 번에: 음성 속도, 전체 검사, 중복(같은 name·같은 주제 uploaded). 사용: python3 pipeline/preflight.py [cards.json]"""
import json, re, subprocess, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent
cards = Path(sys.argv[1]) if len(sys.argv) > 1 else R / "shorts-video/src/cards.json"
bad = 0
m = re.search(r'RATE\s*=\s*"([^"]+)"', (R / "shorts-video/scripts/tts.py").read_text(encoding="utf-8"))
rate = m.group(1) if m else None
print("음성 속도", rate, "OK" if rate == "+40%" else "오류: +40%여야 함"); bad += rate != "+40%"
d = json.loads(cards.read_text(encoding="utf-8")); name = d.get("name")
q = json.loads((R / "content/queue.json").read_text(encoding="utf-8"))
base = re.sub(r"-v\d+$", "", name or "")
same = [x["name"] for x in q if x.get("status") == "uploaded" and x["name"] != name and re.sub(r"-v\d+$", "", x["name"]) == base]
print("이미 업로드된 같은 계열:", same or "없음")
if same: print("→ 새 영상으로 올리지 말고 사용자에게 기존 영상 삭제 후 교체를 알릴 것"); bad += 1
r = subprocess.run([sys.executable, str(R / "pipeline/validate_cards.py"), str(cards), "--allow-existing"], capture_output=True, text=True)
print((r.stdout + r.stderr).strip()[-600:]); bad += r.returncode != 0
sys.exit(1 if bad else 0)
