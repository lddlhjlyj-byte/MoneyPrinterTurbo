#!/usr/bin/env python3
"""롱폼 자동 제작: 원고(.md) 1개 -> 검사 -> 음성 -> 자막 -> 배경영상 -> mp4.
사용: python build.py longform/inbox/파일.md [--mock]   (--mock = 음성 없이 형식 시험)
"""
import json, os, re, subprocess, sys
from pathlib import Path

W, H, FPS = 1920, 1080, 30
FOLDERS = ["01_research", "02_topic", "03_plan", "04_script", "05_narration",
           "06_voice", "07_sound", "08_scene", "09_video", "10_verify"]


def parse(text):
    """제목, 장면 목록(소제목/영상 검색어/대사 줄/출처)을 읽는다."""
    title, scenes, cur = "", [], None
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("```"):
            continue
        if line.startswith("## "):
            cur = {"name": line[3:].strip(), "query": "", "lines": [], "sources": []}
            scenes.append(cur)
        elif re.match(r"제목\s*:", line) and cur is None:
            title = line.split(":", 1)[1].strip()
        elif cur is None:
            continue
        elif re.match(r"영상\s*:", line):
            cur["query"] = line.split(":", 1)[1].strip()
        elif re.match(r"출처\s*:", line):
            cur["sources"].append(line.split(":", 1)[1].strip())
        else:
            cur["lines"].append(line)
    return title, scenes


def check(title, scenes):
    """errors는 제작 중단, warnings는 알리기만 한다. 대사는 절대 고치지 않는다."""
    errors, warns = [], []
    if not title:
        errors.append("'제목:' 줄이 없습니다")
    if not scenes:
        errors.append("'## 장면이름' 이 하나도 없습니다")
    total = 0
    for i, s in enumerate(scenes, 1):
        tag = f"장면 {i}({s['name']})"
        if not s["lines"]:
            errors.append(f"{tag}: 대사가 없습니다")
        if not s["query"]:
            warns.append(f"{tag}: '영상:' 검색어가 없어 단색 배경이 됩니다")
        for ln in s["lines"]:
            total += len(re.sub(r"\s", "", ln))
            if len(ln) > 24:
                warns.append(f"{tag}: 24자 초과 -> {ln}")
            for bad in ("치료", "재생", "완치", "부작용 없"):
                if bad in ln:
                    warns.append(f"{tag}: 광고·의학 주의 표현 '{bad}' -> {ln}")
    if scenes and re.search(r"ppm|ppb|kDa|달톤", " ".join(scenes[0]["lines"]), re.I):
        warns.append("첫 장면(후킹)에 전문 단위가 있습니다")
    if scenes and not any(s["sources"] for s in scenes):
        warns.append("'출처:' 줄이 하나도 없습니다 (수치·효능은 미확인 상태)")
    minutes = total / 4.6 / 60
    warns.append(f"글자 수(공백 제외) {total}자, 예상 길이 약 {minutes:.1f}분 (15분은 약 4,100자)")
    return errors, warns


def run(*args):
    subprocess.run([str(a) for a in args], check=True)


def duration(path):
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                   "-of", "csv=p=0", str(path)], text=True)
    return float(out)


def make_voice(lines, out_dir, mock):
    """자막 1줄 = 음성 1개. 그래서 자막과 음성이 어긋나지 않는다."""
    model = None
    if not mock:
        from melo.api import TTS  # MeloTTS-Korean, MIT 라이선스
        model = TTS(language="KR", device="cpu")
        speaker = model.hps.data.spk2id["KR"]
    files = []
    for i, text in enumerate(lines):
        raw, wav = out_dir / f"{i:04d}.raw.wav", out_dir / f"{i:04d}.wav"
        if mock:
            run("ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono",
                "-t", f"{max(1.0, len(text) / 5):.2f}", raw)
        else:
            model.tts_to_file(text, speaker, str(raw), speed=1.15)
        run("ffmpeg", "-v", "error", "-y", "-i", raw, "-af", "apad=pad_dur=0.18",
            "-ar", "44100", "-ac", "1", wav)
        raw.unlink()
        files.append(wav)
    return files


def stock_clip(query, dest, used):
    """Pixabay 영상 1개 내려받기. 키가 없거나 결과가 없으면 None."""
    key = os.environ.get("PIXABAY_API_KEY")
    if not key or not query:
        return None
    import requests
    try:
        r = requests.get("https://pixabay.com/api/videos/",
                         params={"key": key, "q": query, "per_page": 20, "safesearch": "true"}, timeout=30)
        r.raise_for_status()
        for hit in r.json().get("hits", []):
            if hit["id"] in used:
                continue
            video = hit["videos"].get("medium") or hit["videos"]["small"]
            data = requests.get(video["url"], timeout=120)
            data.raise_for_status()
            dest.write_bytes(data.content)
            used.add(hit["id"])
            return {"file": dest, "page": hit["pageURL"]}
    except Exception as ex:  # 검색 실패는 단색 배경으로 넘어간다 (키는 출력하지 않는다)
        print("Pixabay 실패:", query, type(ex).__name__)
    return None


def render_scene(clip, seconds, dest, overlay=None, bg=None):
    """overlay: 인포그래픽 PNG(1920x840). 아래 240px은 자막 자리라 비워 둔다."""
    if clip:
        src = ["-stream_loop", "-1", "-i", clip]
        vf = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},eq=brightness=-0.08"
    elif bg:
        src = ["-loop", "1", "-framerate", str(FPS), "-i", str(bg)]
        vf = f"scale={W}:{H},fps={FPS}"
    else:
        src = ["-f", "lavfi", "-i", f"gradients=s={W}x{H}:c0=0x2b2d42:c1=0x8d5a97:speed=0.01:r={FPS}"]
        vf = f"fps={FPS}"
    if overlay:
        run("ffmpeg", "-v", "error", "-y", *src, "-i", str(overlay), "-t", f"{seconds:.3f}",
            "-filter_complex", f"[0:v]{vf}[bg];[bg][1:v]overlay=0:20[o]", "-map", "[o]", "-an",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", dest)
        return
    run("ffmpeg", "-v", "error", "-y", *src, "-t", f"{seconds:.3f}", "-vf", vf, "-an",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", dest)


def scene_bg(name, n):
    """longform/assets/scenes/<프로젝트>/scene_NN.png (prepare_scenes.py가 만듦). 스톡 영상이 없을 때 배경으로 쓴다."""
    f = Path(__file__).resolve().parent.parent / "assets" / "scenes" / name / f"scene_{n:02d}.png"
    return f if f.exists() else None


def load_overlays(name):
    """longform/assets/map.json: {프로젝트이름: {장면번호(1부터): PNG파일명}}. 파일이 없으면 건너뛴다."""
    mp = Path(__file__).resolve().parent.parent / "assets" / "map.json"
    if not mp.exists():
        return {}
    out = {}
    for k, fn in json.loads(mp.read_text("utf-8")).get(name, {}).items():
        f = mp.parent / fn
        if f.exists():
            out[int(k)] = f
        else:
            print(f"경고: 이미지 없음 {fn}")
    return out


def stamp(t, sep=","):
    ms = round(t * 1000)
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


def write_subtitles(cues, srt, ass):
    srt.write_text("".join(f"{i}\n{stamp(a)} --> {stamp(b)}\n{t}\n\n"
                           for i, (a, b, t) in enumerate(cues, 1)), "utf-8")
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,BackColour,Bold,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV
Style: D,NanumGothic,76,&H00FFFFFF,&H00000000,&H80000000,1,1,6,2,2,80,80,90
[Events]
Format: Layer,Start,End,Style,Text
"""
    body = "".join(f"Dialogue: 0,{stamp(a, '.')[1:-1]},{stamp(b, '.')[1:-1]},D,{t.replace('{', '(').replace('}', ')')}\n"
                   for a, b, t in cues)
    ass.write_text(head + body, "utf-8")


def build(src, mock=False):
    src = Path(src)
    name = re.sub(r"[^0-9A-Za-z가-힣_-]", "-", src.stem)
    root = src.resolve().parent.parent / "projects" / name
    d = {f: root / f for f in FOLDERS}
    for p in d.values():
        p.mkdir(parents=True, exist_ok=True)
    text = src.read_text("utf-8")
    (d["04_script"] / "original.md").write_text(text, "utf-8")
    title, scenes = parse(text)
    errors, warns = check(title, scenes)
    report = [f"# {title or name} 점검 결과", ""] + [f"- 오류: {e}" for e in errors] + [f"- 알림: {w}" for w in warns]
    report_file = d["10_verify"] / "report.md"
    report_file.write_text("\n".join(report) + "\n", "utf-8")
    print("\n".join(report))
    if errors:
        sys.exit(1)

    lines = [ln for s in scenes for ln in s["lines"]]
    (d["05_narration"] / "narration.txt").write_text("\n".join(lines) + "\n", "utf-8")
    wavs = make_voice(lines, d["06_voice"], mock)

    overlays = load_overlays(name)
    cues, clips, sources, used, t, n = [], [], [], set(), 0.0, 0
    for i, s in enumerate(scenes):
        start = t
        for ln in s["lines"]:
            sec = duration(wavs[n])
            cues.append((t, t + sec, ln))
            t, n = t + sec, n + 1
        got = stock_clip(s["query"], d["08_scene"] / f"stock{i:02d}.mp4", used)
        sources.append({"scene": s["name"], "query": s["query"], "stock": got["page"] if got else "단색 배경"})
        out = d["08_scene"] / f"scene{i:02d}.mp4"
        # 장면 길이를 누적 프레임으로 계산해 음성과 어긋남이 쌓이지 않게 한다
        frames = round(t * FPS) - round(start * FPS)
        render_scene(got["file"] if got else None, frames / FPS, out, overlays.get(i + 1), None if (i + 1) in overlays else scene_bg(name, i + 1))
        clips.append(out)
    (d["08_scene"] / "sources.json").write_text(json.dumps(sources, ensure_ascii=False, indent=2), "utf-8")

    for folder, files, out in (("06_voice", wavs, "voice.wav"), ("09_video", clips, "silent.mp4")):
        lst = d[folder] / "list.txt"
        lst.write_text("".join(f"file '{f.resolve()}'\n" for f in files), "utf-8")
        run("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", d[folder] / out)
    srt, ass = d["06_voice"] / "subtitles.srt", d["06_voice"] / "subtitles.ass"
    write_subtitles(cues, srt, ass)

    final = d["09_video"] / "final.mp4"
    esc = str(ass.resolve()).replace("\\", "/").replace(":", "\\:")
    run("ffmpeg", "-v", "error", "-y", "-i", d["09_video"] / "silent.mp4", "-i", d["06_voice"] / "voice.wav",
        "-vf", f"ass='{esc}'", "-af", "loudnorm=I=-16:TP=-1.5", "-c:v", "libx264", "-preset", "veryfast",
        "-crf", "23", "-c:a", "aac", "-ar", "48000", "-b:a", "160k", "-shortest", final)
    total = duration(final)
    run("ffmpeg", "-v", "error", "-y", "-i", final, "-vf",
        f"fps=9/{total:.3f},scale=640:360,tile=3x3", "-frames:v", "1", d["10_verify"] / "frames.jpg")
    stock = sum(1 for x in sources if x["stock"] != "단색 배경")
    with report_file.open("a", encoding="utf-8") as f:
        f.write(f"\n- 완성 길이: {total:.1f}초\n- 스톡영상 장면: {stock}/{len(sources)}\n"
                f"- 음성: {'없음(시험)' if mock else 'MeloTTS-Korean'}\n"
                "- 확인 전: 발음, 영상과 대사의 어울림, 전체 재생 (사람이 직접 봐야 함)\n")
    print("완성:", final, f"{total:.1f}초")


if __name__ == "__main__":
    build(sys.argv[1], "--mock" in sys.argv)
