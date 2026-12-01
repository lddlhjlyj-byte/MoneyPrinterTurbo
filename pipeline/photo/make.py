#!/usr/bin/env python3
"""사진 쇼츠 자동 제작: 아이디어 한 줄 → 대본 → 장면 이미지 → (워크플로가 음성·렌더링).
사용:
  python3 pipeline/photo/make.py script "아이디어 한 줄"   대본·이미지 지시문 작성 → projects/<name>/
  python3 pipeline/photo/make.py paste pipeline/photo/script.txt   붙여넣은 대본(대사 불변) → projects/<name>/
  python3 pipeline/photo/make.py images <name>             장면 이미지 준비(올려 둔 그림 → 없으면 Cloudflare 무료 생성)
  python3 pipeline/photo/make.py prepare <name>            렌더링용 JSON을 shorts-video/out/render.json 에 복사
환경변수: OPENROUTER_API_KEY(대본), CF_ACCOUNT_ID·CF_API_TOKEN(이미지, 선택), LLM_MOCK_FILE(시험용)
종료 코드: 0 성공 / 2 입력 오류 / 3 대본 실패 / 4 이미지 없음"""
import base64
import datetime
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pipeline"))
sys.path.insert(0, str(ROOT / "pipeline/auto"))
import generate  # noqa: E402  (LLM 호출·연출 지정 재사용)
import project  # noqa: E402

CFG = generate.CFG
MAX_CHARS = 170  # 공백 제외 대사 합계(CLAUDE.md 렌더링 전 게이트)
CF_MODEL = "@cf/black-forest-labs/flux-2-klein-4b"
# 대사 내용 → 캐릭터 동작(앞쪽 우선). 맞는 단어가 없으면 설명 동작(present·nodYes)
TIME_WORDS = ("타이머", "시간", "기다", "흡수시", *[f"{d}{u}" for d in range(10) for u in ("분", "초")])  # '부분만'은 시간이 아님
MOVE_WORDS = [(TIME_WORDS, "checkWatch"), (("문지", "비비", "뜯"), "shakeNo"),
              (("세안", "씻", "헹", "거품"), "washFace"), (("닦", "티슈", "화장솜"), "wipe"), (("두드", "톡톡", "토닥"), "patFace"),
              (("크림", "바르", "발라", "로션", "앰플"), "applyCream"), (("거울", "살펴", "확인"), "mirror"), (("물 ", "마시"), "drink")]
SUB_CAPS = ["다음 피부 팁이 궁금하다면", "구독을 눌러", "노랑이를 키워주세요.", "노랑이의 힘이 되어 주세요!"]

PROMPT = """너는 한국어 피부·화장품 쇼츠 작가다. 아이디어를 받으면 JSON 한 덩어리만 출력한다.
{
 "name": "english-slug (소문자·숫자·하이픈)",
 "title": "유튜브 제목 40자 이내",
 "hashtags": ["#Shorts", ... 총 8개],
 "person": "English. one Korean woman: age, hair, clothes, room, light. 모든 장면에 같은 인물",
 "hook": {"title": ["8자 이하", "7자 이하"], "lines": ["문제 상황 질문", "~하면 이거부터 바꾸세요 형"], "bubble": "9자 이하", "image": "English. what the woman is doing, visible objects"},
 "items": [ 정확히 2개: {"title": ["8자 이하", "7자 이하"], "lines": ["...", "..."], "bubble": "9자 이하", "image": "English"} ],
 "outro_image": "English. same woman smiling after the routine",
 "next_topic": "다음 편 주제 10자 이하",
 "facts": ["대본의 수치·효능 주장 — 미확인"]
}
규칙
- lines는 자막 한 화면씩이다. 한 줄 17자 이하, 말하듯 자연스러운 존댓말(~요). hook은 2줄, item은 2~3줄.
- 모든 lines를 합쳐 공백 제외 100자 이하.
- hook과 모든 item의 lines에 구체적 숫자(몇 초·몇 분·몇 번)를 1개 이상 넣는다. 확실하지 않은 의학 수치는 쓰지 않는다(횟수·시간 같은 행동 숫자만).
- 효과 보장·단정 금지("~할 수 있어요"). 가상 인물 이야기 금지. 기관·논문 이름 같은 출처를 지어내지 않는다.
- 눈에 보이는 명사·동사를 쓴다(손가락, 티슈, 거울, 크림).
- image 설명에는 글자·로고·상표를 넣지 않는다."""

REVIEW = """너는 이 대본을 처음 보는 검수자다. JSON만 출력: {"pass": true|false, "issues": ["..."]}.
fail 기준: 일상에서 안 쓰는 말, 처음 보는 사람이 이해 못 함, 앞뒤 장면의 흐름·숫자 불일치, 효능 단정, 아이디어와 다른 내용, 이미지 설명이 대사와 다름. 사소한 표현 취향은 통과."""


def nospace(s):
    return len(re.sub(r"\s", "", s))


def banned():
    return CFG.get("banned_words", [])


def check(d, used):
    e = []
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{2,49}", str(d.get("name", ""))):
        e.append("name: 소문자·숫자·하이픈 3~50자")
    elif d["name"] in used:
        e.append(f"name '{d['name']}'은 이미 있음")
    if not isinstance(d.get("title"), str) or not 0 < len(d["title"]) <= 40:
        e.append("title: 40자 이내")
    tags = d.get("hashtags")
    if not isinstance(tags, list) or not 5 <= len(tags) <= 10 or not all(str(t).startswith("#") for t in tags):
        e.append("hashtags: #태그 5~10개")
    for k in ("person", "outro_image", "next_topic"):
        if not isinstance(d.get(k), str) or not d[k].strip():
            e.append(f"{k} 필요")
    if len(str(d.get("next_topic", ""))) > 12:
        e.append("next_topic: 10자 이하")
    items = d.get("items")
    if not isinstance(items, list) or len(items) != 2:
        return e + ["items는 정확히 2개"]
    if not isinstance(d.get("facts"), list) or not d["facts"]:
        e.append("facts 목록 필요")
    for label, s, lo, hi in [("hook", d.get("hook"), 2, 3), ("item1", items[0], 2, 3), ("item2", items[1], 2, 3)]:
        if not isinstance(s, dict):
            e.append(f"{label} 필요")
            continue
        t = s.get("title")
        if not (isinstance(t, list) and len(t) == 2 and all(isinstance(x, str) and x for x in t) and len(t[0]) <= 8 and len(t[1]) <= 7):
            e.append(f"{label}.title: [8자 이하, 7자 이하]")
        ls = s.get("lines")
        if not (isinstance(ls, list) and lo <= len(ls) <= hi and all(isinstance(x, str) and x for x in ls)):
            e.append(f"{label}.lines: {lo}~{hi}줄")
            continue
        for x in ls:
            if len(x) > 18:
                e.append(f"{label} '{x}': 한 줄 17자 이하")
        if not re.search(r"\d", " ".join(ls)):
            e.append(f"{label}: 숫자가 없음")
        if not isinstance(s.get("bubble"), str) or not 0 < len(s["bubble"]) <= 10:
            e.append(f"{label}.bubble: 9자 이하")
        if not isinstance(s.get("image"), str) or not s["image"].strip():
            e.append(f"{label}.image 필요")
    if not e:
        text = json.dumps({k: d[k] for k in ("title", "hook", "items", "next_topic")}, ensure_ascii=False)
        e += [f"금지어 '{w}'" for w in banned() if w in text]
        total = sum(nospace(s["voice"]) for s in build(d)["scenes"])
        if total > MAX_CHARS:
            e.append(f"대사 합계 {total}자(공백 제외, 마무리·구독 문장 포함): {MAX_CHARS}자 이하로 hook·item 문장을 {total - MAX_CHARS}자 줄여라")
    return e


def build(d):
    """LLM 결과 → 렌더링 형식. 마무리·구독 장면과 연출(표정·동작)은 코드가 정한다."""
    name = d["name"]

    def scene(kind, s, art, mood, move, gesture, step=0, **extra):
        return {"type": kind, "voice": " ".join(s["lines"]), "caps": s["lines"], "title": s["title"], "bubble": s["bubble"],
                "art": art, "mood": mood, "move": move, "gesture": gesture, "step": step, **extra}

    hook = d["hook"]
    # 훅은 항상 '문제 상황' 대사(PROMPT 규칙)이므로 걱정하는 표정·동작
    scenes = [scene("hook", hook, "photo", "sad", "worry", "shy", prompt=hook["image"])]
    for k, s in enumerate(d["items"]):
        text = " ".join(s["lines"] + s["title"])
        caution = any(w in text for w in generate.CAUTION + ("마세요", "그만"))
        said = " ".join(s["lines"])
        prev = [x["move"] for x in scenes]
        mv = next((m for words, m in MOVE_WORDS if m not in prev and any(w in said for w in words)),
                  "shakeNo" if caution else ("present", "nodYes")[k % 2])
        scenes.append(scene("item", s, "photo", "sad" if caution else ("happy", "normal")[k % 2], mv,
                            "shy" if caution else ("pointR", "pointL")[k % 2], k + 1, prompt=s["image"],
                            **({"mark": "no"} if caution else {})))
    outro = {"lines": ["저장해 두고 따라 해 보세요.", f"다음 편은 {d['next_topic']}!"], "title": ["겨울 피부 구원", "저장 꾹!"], "bubble": "저장 꾹!"}
    scenes.append(scene("outro", outro, "save", "shine", "present", "up", prompt=d["outro_image"]))
    sub = {"lines": SUB_CAPS, "title": ["노랑이를", "키워주세요"], "bubble": ""}
    scenes.append(scene("subscribe", sub, "subscribe", "shine", "love", "cheer"))
    return {"name": name, "title": d["title"], "hashtags": d["hashtags"], "rate": "+25%", "synthetic": True, "person": d["person"], "scenes": scenes}


def existing():
    names, titles = set(), []
    for p in (ROOT / "projects").glob("*/04_script/cards.json"):
        names.add(p.parts[-3])
        try:
            titles.append(json.loads(p.read_text("utf-8")).get("title", ""))
        except ValueError:
            pass
    names |= {p.stem for p in (ROOT / "content/videos").glob("*.mp4")}
    return names, sorted(set(filter(None, titles)))


def image_prompts(c):
    shots = [s for s in c["scenes"] if s.get("prompt")]
    n = len(shots)
    base = f"Photorealistic photo. {c['person']} Same person and same room in every shot. No text, no captions, no logos."
    out = [f"# 장면 이미지 지시문 — {c['name']}", "",
           f"필요한 그림 {n}장. `projects/{c['name']}/07_video/inbox/` 에 올립니다.", ""]
    if n in GRIDS:
        cols, rows = GRIDS[n]
        out += [f"## 방법 A: 한 장에 {n}칸 (가로 {cols} x 세로 {rows})", "```", base,
                f"One image split into a {cols}x{rows} grid ({cols} columns, {rows} rows) of {n} equal panels with no borders, order: left to right, then top to bottom.",
                *[f"Panel {i + 1}: {s['prompt']}" for i, s in enumerate(shots)], "```", f"파일 1개만 올리면 자동으로 {n}칸을 자릅니다.", "",
                "## 방법 B: 한 장씩 (화질이 더 좋음)"]
    out += [f"파일 이름을 1부터 {n}까지 번호로 올립니다.", ""]
    for i, s in enumerate(shots):
        out += [f"### {i + 1}.png — {s['voice']}", "```", f"{base} {s['prompt']} Landscape 5:4.", "```", ""]
    return "\n".join(out)


def cmd_script(idea):
    idea = idea.strip()
    if not 2 <= len(idea) <= 300:
        print("아이디어를 2~300자로 입력하세요", file=sys.stderr)
        return 2
    used, titles = existing()
    today = datetime.datetime.now(generate.KST)
    msgs = [{"role": "system", "content": PROMPT},
            {"role": "user", "content": f"오늘: {today:%Y-%m-%d} ({generate.season(today.month)})\n아이디어: {idea}\n"
                                        f"이미 만든 영상 제목(같은 조언 금지): {titles}"}]
    notes = []
    for attempt in range(1, CFG["max_attempts"] + 1):
        raw = generate.chat(msgs)
        try:
            d = generate.extract_json(raw)
            errs = check(d, used)
        except Exception as ex:  # noqa: BLE001
            d, errs = None, [f"형식 오류: {ex}"]
        if not errs:
            try:
                rv = generate.extract_json(generate.chat([{"role": "system", "content": REVIEW},
                        {"role": "user", "content": f"아이디어: {idea}\n" + json.dumps(d, ensure_ascii=False)}], 0.2))
                if not rv.get("pass", True):
                    errs = [f"검수: {x}" for x in rv.get("issues") or ["불통과"]]
                notes.append(f"{attempt}차 AI 검수: {'통과' if not errs else '불통과'}")
            except Exception as ex:  # noqa: BLE001
                notes.append(f"{attempt}차 AI 검수 호출 실패(형식 검사만 통과): {ex}")
        if not errs:
            break
        notes.append(f"{attempt}차: " + " / ".join(errs))
        print(f"[{attempt}차 실패] " + " / ".join(errs), file=sys.stderr)
        msgs += [{"role": "assistant", "content": raw}, {"role": "user", "content": "다음을 모두 고쳐 JSON만 다시 출력:\n- " + "\n- ".join(errs)}]
    else:
        print("검사를 통과하는 대본을 만들지 못함", file=sys.stderr)
        return 3
    c = build(d)
    base = project.scaffold(c["name"])
    project.from_cards(c["name"], c)
    cards = base / "04_script/cards.json"
    dup = subprocess.run([sys.executable, "pipeline/dup_check.py", str(cards)], cwd=ROOT, capture_output=True, text=True)
    (base / "08_verify/facts.md").write_text("# 사실 확인\nAI가 적은 목록입니다. 출처 이름도 AI가 지어냈을 수 있으니 확인 전에는 근거로 쓰지 않습니다.\n" + "\n".join(f"- [확인 전] {x}" for x in d["facts"]) + "\n", "utf-8")
    (base / "08_verify/script_review.md").write_text(f"# 대본 검수 (자동, {today:%Y-%m-%d %H:%M} KST)\n아이디어: {idea}\n"
        + "\n".join(f"- {n}" for n in notes) + f"\n\n## 중복 검토\n{dup.stdout}\n사람 확인: 전\n", "utf-8")
    if dup.returncode:
        print(dup.stdout)
        print("기존 영상과 중복 → 중단", file=sys.stderr)
        return 3
    (base / "07_video/inbox").mkdir(parents=True, exist_ok=True)
    (base / "07_video/inbox/README.md").write_text("여기에 장면 그림(png/jpg)을 올립니다. 지시문: ../image_prompts.md\n", "utf-8")
    (base / "07_video/image_prompts.md").write_text(image_prompts(c), "utf-8")
    report = [f"## 대본 완성: {c['name']}", f"**제목:** {c['title']}", ""]
    report += [f"{i + 1}. [{s['title'][0]} {s['title'][1]}] {s['voice']}" for i, s in enumerate(c["scenes"])]
    report += ["", "**확인할 사실(AI가 적은 것, 출처 포함 모두 확인 전):**", *[f"- {x}" for x in d["facts"]], "",
               f"다음: 대본을 확인한 뒤 step=video, name={c['name']} 로 실행"]
    summary(report)
    return 0


def summary(lines):
    text = "\n".join(lines) + "\n"
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(text)
    if os.environ.get("NAME_FILE"):
        Path(os.environ["NAME_FILE"]).write_text(re.search(r"대본 완성: (\S+)", text).group(1), "utf-8")


# ───────── 이미지 ─────────
def natural(p):
    return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", p.name.lower())]


GRIDS = {4: (2, 2), 6: (2, 3)}  # 그림 수 → (가로 칸, 세로 칸)


def from_inbox(inbox, n):
    from PIL import Image
    files = sorted([p for p in inbox.glob("*") if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")], key=natural)
    if not files:
        return None
    if len(files) == 1 and n in GRIDS:  # 격자 한 장 → n칸(4칸 2x2, 6칸 가로2 x 세로3)
        cols, rows = GRIDS[n]
        im = Image.open(files[0]).convert("RGB")
        w, h = im.width // cols, im.height // rows
        m = max(2, im.width // 200)  # 칸 사이 경계선 제거
        return [im.crop((x * w + m, y * h + m, (x + 1) * w - m, (y + 1) * h - m)) for y in range(rows) for x in range(cols)], f"올린 격자 그림 {files[0].name}"
    if len(files) != n:
        raise SystemExit(f"그림이 {len(files)}개입니다. {n}개(또는 {n}칸 격자 1개)가 필요합니다.")
    return [Image.open(p).convert("RGB") for p in files], "올린 그림 " + ", ".join(p.name for p in files)


def cf_image(prompt, ref=None):
    import requests
    url = f"https://api.cloudflare.com/client/v4/accounts/{os.environ['CF_ACCOUNT_ID']}/ai/run/{CF_MODEL}"
    files = {"prompt": (None, prompt), "width": (None, "1024"), "height": (None, "832")}
    if ref:
        files["input_image_0"] = ("ref.jpg", ref, "image/jpeg")
    r = requests.post(url, headers={"Authorization": f"Bearer {os.environ['CF_API_TOKEN']}"}, files=files, timeout=180)
    try:
        b64 = r.json()["result"]["image"]
    except Exception:  # noqa: BLE001
        raise SystemExit(f"Cloudflare 이미지 생성 실패: HTTP {r.status_code} {r.text[:300]}")
    return base64.b64decode(b64)


def from_cloudflare(c, shots):
    from io import BytesIO
    from PIL import Image
    out, ref = [], None
    for i, s in enumerate(shots):
        base = f"Photorealistic photo. {c['person']} {s['prompt']} Face and hands clearly visible, centered. No text, no captions, no logos."
        if ref:
            base = "Keep the same woman, hair, clothes and room as image 0. " + base
        im = Image.open(BytesIO(cf_image(base, ref))).convert("RGB")
        out.append(im)
        if ref is None:  # 첫 그림을 인물 기준 그림으로(512보다 작아야 함)
            small = im.copy()
            small.thumbnail((504, 504))
            buf = BytesIO()
            small.save(buf, "JPEG", quality=92)
            ref = buf.getvalue()
        print("이미지", i + 1, "생성")
    return out, f"Cloudflare Workers AI {CF_MODEL}"


def load(name):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{2,49}", name):
        raise SystemExit("name 형식 오류")
    p = ROOT / f"projects/{name}/04_script/cards.json"
    if not p.exists():
        raise SystemExit(f"대본 없음: {p.relative_to(ROOT)} (먼저 script 실행)")
    return p, json.loads(p.read_text("utf-8"))


def cmd_images(name):
    path, c = load(name)
    shots = [s for s in c["scenes"] if s.get("prompt")]
    if not shots:
        print("이미지 지시문이 없는 대본(그림이 이미 지정됨) → 건너뜀")
        return 0
    got = from_inbox(ROOT / f"projects/{name}/07_video/inbox", len(shots))
    if not got and os.environ.get("CF_ACCOUNT_ID") and os.environ.get("CF_API_TOKEN"):
        got = from_cloudflare(c, shots)
    if not got:
        msg = [f"## 그림이 필요합니다: {name}", f"`projects/{name}/07_video/inbox/` 에 올리거나 Secrets에 CF_ACCOUNT_ID·CF_API_TOKEN 을 등록하세요.",
               f"지시문: `projects/{name}/07_video/image_prompts.md`"]
        print("\n".join(msg))
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            Path(os.environ["GITHUB_STEP_SUMMARY"]).write_text("\n".join(msg) + "\n", "utf-8")
        return 4
    images, source = got
    out = ROOT / f"shorts-video/public/photo/{name}"
    out.mkdir(parents=True, exist_ok=True)
    for i, (s, im) in enumerate(zip(shots, images)):
        if im.width > 2160:
            im = im.resize((2160, round(im.height * 2160 / im.width)))
        im.save(out / f"{i + 1:02d}.jpg", quality=92)
        s["image"] = f"photo/{name}/{i + 1:02d}.jpg"
    last = None
    for s in c["scenes"]:
        if s.get("same") and last:
            s["image"] = last
        last = s.get("image") or last
    path.write_text(json.dumps(c, ensure_ascii=False, indent=2), "utf-8")
    (ROOT / f"projects/{name}/08_verify/license.md").write_text(
        f"# 라이선스 (자동 기록)\n- 그림: {source} / AI 생성 이미지(화면에 'AI 이미지' 표시, 업로드 때 '변경·합성 콘텐츠' 표시 필요)\n"
        "- 글꼴: OFL / 음성: edge-tts (수익화 사용 가능 여부 미확인)\n", "utf-8")
    print("이미지 준비 완료:", source)
    return 0


def cmd_prepare(name):
    _, c = load(name)
    missing = [s["image"] for s in c["scenes"] if s.get("image") and not (ROOT / "shorts-video/public" / s["image"]).exists()]
    if missing:
        raise SystemExit(f"그림 파일 없음: {missing}")
    out = ROOT / "shorts-video/out/render.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(c, ensure_ascii=False, indent=2), "utf-8")
    return 0


def cmd_paste(path):
    import paste
    return paste.run(path)


if __name__ == "__main__":
    sys.modules["make"] = sys.modules["__main__"]  # paste.py가 같은 모듈을 쓰도록
    cmd = {"script": cmd_script, "paste": cmd_paste, "images": cmd_images, "prepare": cmd_prepare}.get(sys.argv[1] if len(sys.argv) > 2 else "")
    if not cmd:
        print(__doc__)
        sys.exit(2)
    sys.exit(cmd(sys.argv[2]))
