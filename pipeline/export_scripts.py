"""최종 대본 모음 생성기. 사용: python3 pipeline/export_scripts.py
- 올린(uploaded)/렌더링 완료 영상의 최종 대본을 scripts/final/<name>.md 로 저장하고 scripts/INDEX.md 를 만든다.
- 소스: projects/<name>/04_script/cards.json (레티놀 2부작은 shorts-video/src/retinal1·2.json)
- 새 대본을 확정할 때마다 실행해서 폴더에 남긴다(CLAUDE.md 규칙)."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "scripts", "final")
os.makedirs(OUT, exist_ok=True)

def load(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return json.load(f)

def cards_lines(d):
    rows = []
    for i, s in enumerate(d["scenes"], 1):
        t = s["type"]
        if t == "hook":
            screen = " / ".join(x for x in (s.get("line1"), s.get("line2"), s.get("warn")) if x).replace("\n", " ")
        elif t == "item":
            screen = f'{s.get("n","")}. {s.get("head","")} - {s.get("sub","")}'
        elif t == "outro":
            screen = (s.get("text") or "").replace("\n", " ")
        else:
            screen = s.get("title") or s.get("text") or ""
        rows.append((i, t, s.get("voice", ""), (" ".join(screen) if isinstance(screen, list) else str(screen)).replace("\n", " ")))
    return rows

def retinal_lines(d):
    return [(i, s["art"], s["voice"], " / ".join(s.get("title", []))) for i, s in enumerate(d["scenes"], 1)]

def write(name, title, rows, source, extra=""):
    chars = sum(len(re.sub(r"\s", "", r[2])) for r in rows)
    lines = [f"# {title}", "", f"- 영상 이름: `{name}`", f"- 출처: {source}",
             f"- 대사 글자 수(공백 제외): {chars}자 (약 {round(chars/4.6)}초, 실측 4.2~5자/초)", ""]
    if extra: lines += [extra, ""]
    for i, typ, voice, screen in rows:
        lines += [f"## 장면 {i} ({typ})", f"- 화면 글자: {screen}", f"- 대사: {voice}", ""]
    with open(os.path.join(OUT, name + ".md"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    return chars

def main():
    q = load("content/queue.json")
    done = [x for x in q if x["status"] in ("uploaded", "rendered", "generated")]
    index = ["# 최종 대본 모음", "", "| 영상 | 제목 | 상태 | 글자수 | 대본 파일 |", "|---|---|---|---|---|"]
    miss = []
    for x in done:
        n = x["name"]
        try:
            if n.startswith("retinol-retinal-"):
                k = n[-1]
                rows = retinal_lines(load(f"shorts-video/src/retinal{k}.json"))
                src = f"shorts-video/src/retinal{k}.json (사용자 ChatGPT 대본 재구성 + 검수 반영)"
            else:
                d = load(f"projects/{n}/04_script/cards.json")
                if d.get("name") != n:  # backfill 오류: 다른 영상 대본이 들어 있음
                    pub = load(f"projects/{n}/09_publish/publish.json")
                    rows = [(0, "미확인", "(대본 파일이 다른 영상 것이라 수록하지 않음)", "")]
                    c = write(n, x["title"], rows, f"projects/{n}/04_script/cards.json 은 '{d.get('name')}' 대본이라 사용 불가",
                              "- **확인 필요**: 실제 영상 대본을 찾지 못함. 게시 설명문(09_publish/publish.json)은 다음과 같음:\n\n> " + pub["description"].split("\n\n")[0].replace("\n", "\n> "))
                    index.append(f'| {n} | {x["title"]} | {x["status"]} | 확인 필요 | [{n}.md](final/{n}.md) |'); miss.append(n + "(대본 파일 오류)")
                    continue
                rows = cards_lines(d)
                src = f"projects/{n}/04_script/cards.json"
        except FileNotFoundError:
            miss.append(n); continue
        c = write(n, x["title"], rows, src, f'- 공개 예약: {x.get("publishAt","")}' if x.get("publishAt") else "")
        index.append(f'| {n} | {x["title"]} | {x["status"]} | {c} | [{n}.md](final/{n}.md) |')
    if miss: index += ["", "대본 원본을 찾지 못한 영상(미수집): " + ", ".join(miss)]
    # 예약·렌더링에 들어간 영상의 사용자 원문(drafts/<name>.txt)은 final/<name>.original.txt 로 자동 이동
    dd = os.path.join(ROOT, "scripts", "drafts")
    names = {x["name"] for x in done}
    for fn in sorted(os.listdir(dd)) if os.path.isdir(dd) else []:
        if fn.endswith(".txt") and fn[:-4] in names:
            os.replace(os.path.join(dd, fn), os.path.join(OUT, fn[:-4] + ".original.txt"))
            print("drafts → final 이동:", fn)
    with open(os.path.join(ROOT, "scripts", "INDEX.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(index) + "\n")
    print("완료", len(done) - len(miss), "개, 미수집", miss)

main()
