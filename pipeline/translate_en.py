"""영어 번역 자동 채우기. 사용: python3 pipeline/translate_en.py
scripts/final/*.md 중 english/translations.json 에 없는 영상을 LLM(pipeline/auto/generate.py 의 chat)으로 번역해 채운다.
실패해도 종료 코드 0(업로드 흐름을 막지 않는다). 실제 LLM 호출 결과는 Actions에서 확인하기 전까지 '미확인'."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "pipeline", "auto"))
S = os.path.join(ROOT, "scripts", "final"); TJ = os.path.join(ROOT, "english", "translations.json")
T = json.load(open(TJ, encoding="utf-8")) if os.path.exists(TJ) else {}
todo = []
for f in sorted(os.listdir(S)):
    if not f.endswith(".md"): continue
    n = f[:-3]; md = open(os.path.join(S, f), encoding="utf-8").read()
    rows = re.findall(r"## 장면 (\d+) \((\w+)\)\n- 화면 글자: (.*)\n- 대사: (.*)", md)
    if n in T or not rows or "확인 필요" in md: continue
    todo.append((n, rows))
if not todo:
    print("번역할 영상 없음"); sys.exit(0)
try:
    import generate
except Exception as ex:  # noqa: BLE001
    print("generate 불러오기 실패:", ex); sys.exit(0)
for n, rows in todo:
    src = [[r[2], r[3]] for r in rows]
    msg = [{"role": "system", "content": "너는 한국어 피부 정보 쇼츠를 영어로 옮기는 번역가다. 의학·효능 표현은 may/can으로 단정하지 말고, 숫자는 그대로 둔다. 입력은 [화면글자, 대사] 목록 JSON이다. 같은 길이의 JSON 배열만 출력한다. 각 항목은 [영어 화면글자, 영어 대사]이다. 설명이나 코드블록 없이 JSON만 쓴다."},
           {"role": "user", "content": json.dumps(src, ensure_ascii=False)}]
    try:
        out = generate.chat(msg, temperature=0.3)
        m = re.search(r"\[.*\]", out, re.S)
        arr = json.loads(m.group(0))
        assert len(arr) == len(src) and all(isinstance(a, list) and len(a) == 2 and all(isinstance(x, str) for x in a) for a in arr)
        T[n] = arr; print("번역 완료:", n)
    except Exception as ex:  # noqa: BLE001
        print("번역 실패(건너뜀):", n, str(ex)[:200])
json.dump(T, open(TJ, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
