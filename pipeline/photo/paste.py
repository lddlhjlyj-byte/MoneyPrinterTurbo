"""붙여넣은 대본(GPT 등) → 렌더링 형식. 대사 문구는 바꾸지 않고 자막 줄만 나눈다.
화면 제목·말풍선·그림 지시문이 대본에 없으면 AI가 채운다(대본에 있으면 그대로 사용)."""
import datetime
import json
import math
import os
import re
import subprocess
import sys
import textwrap

import make
from make import ROOT, generate, project

CAP_MAX = 17  # 자막 한 화면 글자 수
SHOTS = 4     # '그림:'이 없는 대본에 만들 사진 수(지금까지 쓰던 4칸)
TAG = re.compile(r"^(이름|제목|해시태그|인물|화면제목|말풍선|그림|대사)\s*[:：]\s*(.*)$")
HEAD = re.compile(r"^[\[【(]\s*(장면|오프닝|훅|도입|본문|마무리|아웃트로|엔딩|결론)[^\]】)]*[\]】)]$")
BARE_HEAD = re.compile(r"^(장면 ?\d+|(오프닝|훅|도입|본문|마무리|아웃트로|엔딩)\s*([/(].*초\)?)?)\s*[:：]?$")  # 괄호 없는 제목 줄
STEP = [("첫째", 1), ("둘째", 2), ("셋째", 3), ("넷째", 4), ("첫 번째", 1), ("두 번째", 2), ("세 번째", 3)]

FILL = """너는 한국어 쇼츠 화면 연출가다. 번호가 붙은 장면 대사를 받고 JSON만 출력한다. 대사는 고치지 않는다.
{"name": "english-slug (소문자·숫자·하이픈)", "title": "유튜브 제목 40자 이내", "hashtags": ["#Shorts", ... 8개],
 "person": "English. one Korean woman: age, hair, clothes, room, light",
 "scenes": [ 장면 수만큼: {"title": ["8자 이하", "7자 이하"], "bubble": "9자 이하 짧은 감탄·행동 말"} ],
 "shots": [ 요청한 개수만큼: "English. that woman doing what those lines say, visible objects, no text" ]}
규칙: 화면 제목과 말풍선은 그 장면 대사의 내용·감정과 맞춘다. 대사에 없는 효능·수치를 새로 쓰지 않는다.
화면 제목은 대사의 핵심 명사+동작을 두 줄로 나눈 자연스러운 말이다. 같은 단어를 되풀이하지 않는다.
말풍선은 그 장면의 노란 캐릭터가 하는 짧은 존댓말이나 감탄이다. 뜻이 안 통하는 말을 만들지 않는다.
예) 대사 "세수하고 나면 볼이 당기나요?" → title ["세수 뒤에", "볼이 당겨요?"], bubble "따가워요!"
예) 대사 "둘째, 수건으로 톡톡 눌러 닦아요." → title ["수건은", "톡톡 누르기"], bubble "살살요!"
"""

SCREEN_REVIEW = """너는 처음 보는 검수자다. JSON만 출력: {"issues": ["장면 번호: 문제와 고칠 말"]}.
장면별 title(화면 제목)과 bubble(말풍선)만 검수한다. voice(대사)는 고칠 수 없으니 지적하지 않는다.
지적 기준: 일상에서 안 쓰는 말, 뜻이 안 통함, 대사와 내용·감정이 다름. 문제가 없으면 빈 목록."""


def clean(prompt):
    """무료 AI가 지시문 앞에 따라 쓰는 'English.' 제거."""
    return re.sub(r"^\s*English[.:,]\s*", "", prompt)


def wrap(line):
    """긴 줄을 단어 경계에서 고르게 나눈다(글자는 바꾸지 않음)."""
    if len(line) <= CAP_MAX:
        return [line]
    line = re.sub(r" (?=(수|것|거|게|건|줄)(?:[ .,!?은는이을도]|$|보다))", "\u00a0", line)  # '해질 수'가 두 줄로 갈리지 않게
    return [p.replace("\u00a0", " ") for p in _wrap(line)]


def _wrap(line):
    n = math.ceil(len(line) / CAP_MAX)
    for w in range(math.ceil(len(line) / n), CAP_MAX + 1):
        parts = textwrap.wrap(line, w, break_long_words=False, break_on_hyphens=False)
        if len(parts) <= n:
            return parts
    return textwrap.wrap(line, CAP_MAX, break_long_words=False, break_on_hyphens=False)


def parse(text):
    meta, scenes, cur = {}, [], None
    lines = [re.sub(r"\*\*|`{3}\w*", "", x).strip() for x in text.replace("\r", "").split("\n")]
    tagged = any(re.match(r"^[\[【]\s*장면", x) for x in lines)

    def new():
        nonlocal cur
        cur = {"lines": []}
        scenes.append(cur)

    for x in lines:
        if x.startswith("//") or x.startswith("---") or re.match(r"^#{1,6}\s", x):
            continue
        if re.fullmatch(r"(#[^\s#]+[\s,]*)+", x):  # 해시태그만 있는 줄은 읽지 않는다
            meta["해시태그"] = f"{meta.get('해시태그', '')} {x}"
            continue
        if BARE_HEAD.match(x):
            cur = None
            continue
        h = HEAD.match(x)
        if h:
            k = h.group(1)
            cur = None
            if tagged and k == "장면":
                new()
            continue
        m = TAG.match(x)
        if m:
            key, val = m.group(1), m.group(2).strip()
            if key in ("이름", "제목", "해시태그", "인물"):
                meta[key] = val
                continue
            if cur is None:
                new()
            if key == "화면제목":
                cur["title"] = [p.strip() for p in val.split("/")][:2]
            elif key == "말풍선":
                cur["bubble"] = val.strip('"“”')
            elif key == "그림":
                cur["image"] = val
            elif val:
                cur["lines"].append(val)
            continue
        if not x:
            if not tagged:  # 일반 대본은 빈 줄에서 장면을 나눈다
                cur = None
            continue
        if cur is None:
            new()
        cur["lines"].append(x)
    return meta, [s for s in scenes if s["lines"]]


def fill_errors(d, n, shots):
    e = []
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{2,49}", str(d.get("name", ""))):
        e.append("name: 소문자·숫자·하이픈 3~50자")
    if not isinstance(d.get("title"), str) or not 0 < len(d["title"]) <= 60:
        e.append("title 필요")
    if not isinstance(d.get("hashtags"), list) or not d["hashtags"]:
        e.append("hashtags 필요")
    if not isinstance(d.get("person"), str) or not d["person"]:
        e.append("person 필요")
    sc = d.get("scenes")
    if not isinstance(sc, list) or len(sc) != n:
        return e + [f"scenes는 정확히 {n}개"]
    for i, s in enumerate(sc):
        t = s.get("title") if isinstance(s, dict) else None
        if not (isinstance(t, list) and len(t) == 2 and all(isinstance(x, str) and x for x in t) and len(t[0]) <= 9 and len(t[1]) <= 8):
            e.append(f"scenes[{i}].title: [8자 이하, 7자 이하]")
        elif not isinstance(s.get("bubble"), str) or not 0 < len(s["bubble"]) <= 11:
            e.append(f"scenes[{i}].bubble: 9자 이하")
    if shots and (not isinstance(d.get("shots"), list) or len(d["shots"]) != shots or not all(isinstance(x, str) and x for x in d["shots"])):
        e.append(f"shots는 정확히 {shots}개")
    return e


def stop(msg, code):
    """멈추는 이유를 화면과 Actions 요약에 남긴다."""
    print(msg, file=sys.stderr)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(f"## 만들지 못함\n{msg}\n")
    return code


def screen_review(scenes):
    rv = generate.extract_json(generate.chat([{"role": "system", "content": SCREEN_REVIEW},
         {"role": "user", "content": json.dumps({"scenes": scenes}, ensure_ascii=False)}], 0.2))
    return [str(x) for x in rv.get("issues") or []]


def ai_fill(scenes, shots, groups, notes):
    listing = "\n".join(f"{i + 1}. {' '.join(s['lines'])}" for i, s in enumerate(scenes))
    ask = f"장면 {len(scenes)}개:\n{listing}\n\nshots {shots}개" + (f" (순서대로 다음 장면 묶음에 쓰는 사진: {groups})" if shots else " (필요 없음, 빈 목록)")
    msgs = [{"role": "system", "content": FILL}, {"role": "user", "content": ask}]
    reviewed = False
    for attempt in range(1, make.CFG["max_attempts"] + 1):
        raw = generate.chat(msgs, 0.5)
        try:
            d = generate.extract_json(raw)
            errs = fill_errors(d, len(scenes), shots)
        except Exception as ex:  # noqa: BLE001
            d, errs = None, [f"형식 오류: {ex}"]
        if not errs and attempt < make.CFG["max_attempts"] and not reviewed:
            reviewed = True  # 화면 글자는 한 번 검수받아 지적이 있으면 다시 쓴다
            try:
                errs = screen_review([{"voice": " ".join(s["lines"]), **x} for s, x in zip(scenes, d["scenes"])])
            except Exception as ex:  # noqa: BLE001
                notes.append(f"화면 글자 AI 검수 호출 실패: {ex}")
        if not errs:
            notes.append(f"화면 제목·말풍선·그림 지시문: AI 작성({attempt}차) — 어색할 수 있으니 장면 표를 확인")
            return d
        print(f"[{attempt}차 실패] " + " / ".join(errs), file=sys.stderr)
        msgs += [{"role": "assistant", "content": raw}, {"role": "user", "content": "고쳐서 JSON만 다시:\n- " + "\n- ".join(errs)}]
    raise SystemExit(stop("화면 제목·그림 지시문을 만들지 못했습니다. 다시 실행하거나 GPT지시문.md 형식으로 붙여넣으세요.", 3))


def run(path):
    raw = (ROOT / path).read_text("utf-8")
    allow_dup = any(x.strip().startswith("//") and "중복 허용" in x for x in raw.splitlines())  # 사용자가 겹침을 알고 지시한 경우
    meta, scenes = parse(raw)
    if len(scenes) < 2:
        return stop("장면이 2개 미만입니다. 대본을 빈 줄로 나눠 붙여넣으세요.", 2)
    notes, used = [], make.existing()[0]
    n = len(scenes)
    given = any(s.get("image") for s in scenes)
    if given:
        starts = sorted({0} | {i for i, s in enumerate(scenes) if s.get("image")})
        shots_needed = 0 if scenes[0].get("image") else 1
    else:
        k = min(SHOTS, n)
        starts = [round(i * n / k) for i in range(k)]
        shots_needed = k
    complete = all(s.get("title") and len(s["title"]) == 2 and s.get("bubble") for s in scenes) and meta.get("제목") and meta.get("인물") and given and not shots_needed
    groups = ", ".join(f"{a + 1}~{b}번" for a, b in zip(starts, starts[1:] + [n]))
    d = None if complete else ai_fill(scenes, shots_needed, groups, notes)
    if complete:
        notes.append("화면 제목·말풍선·그림 지시문: 붙여넣은 대본의 것을 사용")
    today = datetime.datetime.now(generate.KST)
    name = meta.get("이름") if re.fullmatch(r"[a-z0-9][a-z0-9-]{2,49}", meta.get("이름", "")) else None
    name = name or (d or {}).get("name") or f"script-{today:%m%d-%H%M}"
    while name in used:
        name = f"{name}-2"
    title = meta.get("제목") or d["title"]
    tags = re.findall(r"#[^\s#,]+", meta.get("해시태그", "")) or (d or {}).get("hashtags") or ["#Shorts", "#노랑이스킨랩"]

    out = []
    for i, s in enumerate(scenes):
        caps = [p for line in s["lines"] for sent in re.split(r"(?<=[.?!])\s+", line) for p in wrap(sent)]  # 문장 끝에서 먼저 줄 나눔
        assert re.sub(r"\s", "", "".join(caps)) == re.sub(r"\s", "", "".join(s["lines"])), "대사가 바뀜"
        said = " ".join(caps)
        kind = "hook" if i == 0 else "outro" if i == n - 1 else "item"
        step = next((v for w, v in STEP if said.startswith(w)), 0)
        if "STEP" in " ".join(s.get("title") or []):
            step = 0  # 화면 제목에 이미 STEP 번호가 있으면 번호 배지는 쓰지 않는다
        caution = any(w in said for w in generate.CAUTION + ("마세요", "그만", "지저분", "문지르"))
        worry = kind == "hook" and ("?" in said or caution)
        mood = "shine" if kind == "outro" else "sad" if worry or caution else ("happy", "normal")[i % 2]
        prev = [x["move"] for x in out[-2:]]
        move = "present" if kind == "outro" else "worry" if worry else next((m for words, m in make.MOVE_WORDS if m not in prev and any(w in said for w in words)),
                                          "shakeNo" if caution else ("present", "nodYes")[i % 2])
        gesture = "shy" if mood == "sad" else "up" if kind == "outro" else ("pointR", "pointL", "both")[i % 3]
        art = "save" if kind == "outro" and "저장" in said else "photo"
        screen = s.get("title") if s.get("title") and len(s["title"]) == 2 else d["scenes"][i]["title"]
        sc = {"type": kind, "voice": said, "caps": caps, "title": screen, "bubble": s.get("bubble") or d["scenes"][i]["bubble"],
              "art": art, "mood": mood, "move": move, "gesture": gesture, "step": step}
        if given and s.get("image"):
            sc["prompt"] = s["image"]
        elif i in starts and shots_needed:
            sc["prompt"] = clean(d["shots"][0 if given else starts.index(i)])
        else:
            sc["same"] = True  # 앞 장면 사진을 다시 사용
        out.append(sc)
    everything = " ".join(x["voice"] for x in out)
    if "구독" not in everything:
        out.append({"type": "subscribe", "voice": " ".join(make.SUB_CAPS), "caps": make.SUB_CAPS, "title": ["노랑이를", "키워주세요"], "bubble": "",
                    "art": "subscribe", "mood": "shine", "move": "love", "gesture": "cheer", "step": 0})
        notes.append("마지막에 고정 구독 장면 추가")
    c = {"name": name, "title": title, "hashtags": tags, "rate": "+25%", "synthetic": True, "source": "pasted",
         "person": meta.get("인물") or clean(d["person"]), "scenes": out}

    warns = [f"금지어 '{w}' 있음" for w in make.banned() if w in everything]
    warns += [f"{i + 1}번 장면 화면 제목·말풍선이 길어 너무 길어 글자가 작아질 수 있음" for i, x in enumerate(out)
              if x["type"] != "subscribe" and (len(x["title"][0]) > 12 or len(x["title"][1]) > 12 or len(x["bubble"]) > 11)]
    chars = sum(make.nospace(x["voice"]) for x in out)
    sec = round(chars / 6.5)
    if sec > 40:
        warns.append(f"예상 길이 약 {sec}초(공백 제외 {chars}자): 목표 30~35초보다 김")
    try:  # 화면 글자 검수(막지는 않고 알려 줌)
        issues = screen_review([{k: x[k] for k in ("voice", "title", "bubble")} for x in out if x["type"] != "subscribe"])
        notes.append("화면 글자 AI 검수 의견: " + (" / ".join(issues) or "지적 없음"))
    except Exception as ex:  # noqa: BLE001
        notes.append(f"AI 검수 호출 실패: {ex}")

    base = project.scaffold(name)
    project.from_cards(name, c)
    cards = base / "04_script/cards.json"
    dup = subprocess.run([sys.executable, "pipeline/dup_check.py", str(cards)], cwd=ROOT, capture_output=True, text=True)
    (base / "05_narration/original.txt").write_text((ROOT / path).read_text("utf-8"), "utf-8")
    (base / "08_verify/facts.md").write_text("# 사실 확인\n붙여넣은 대본의 수치·효능 문구는 출처 확인 전입니다(미확인).\n", "utf-8")
    (base / "08_verify/script_review.md").write_text(f"# 대본 점검 (자동, {today:%Y-%m-%d %H:%M} KST)\n대사는 원문 그대로, 자막 줄만 나눔.\n"
        + "\n".join(f"- {x}" for x in notes + ["알림: " + w for w in warns]) + f"\n\n## 중복 검토\n{dup.stdout}\n사람 확인: 전\n", "utf-8")
    if dup.returncode and not allow_dup:
        return stop("기존 영상과 중복이라 만들지 않음\n" + dup.stdout, 3)
    (base / "07_video/inbox").mkdir(parents=True, exist_ok=True)
    (base / "07_video/inbox/README.md").write_text("여기에 장면 그림(png/jpg)을 올립니다. 지시문: ../image_prompts.md\n", "utf-8")
    (base / "07_video/image_prompts.md").write_text(make.image_prompts(c), "utf-8")
    if dup.returncode:
        warns.append("기존 영상과 겹침. 사용자가 알고 제작하라고 지시해 계속함(2026-12-02)")
    report = [f"## 대본 완성: {name}", f"**제목:** {title}", "", "| # | 화면 제목 | 대사(원문) | 말풍선 |", "|---|---|---|---|"]
    report += [f"| {i + 1} | {' '.join(x['title'])} | {x['voice']} | {x['bubble']} |" for i, x in enumerate(out)]
    report += ["", *[f"- {x}" for x in notes], *[f"- **알림:** {w}" for w in warns], *[f"- 중복 검토: {x}" for x in dup.stdout.strip().splitlines()[1:]],
               f"- 필요한 그림: {sum(1 for x in out if x.get('prompt'))}장 → `projects/{name}/07_video/image_prompts.md`"]
    make.summary(report)
    return 0
