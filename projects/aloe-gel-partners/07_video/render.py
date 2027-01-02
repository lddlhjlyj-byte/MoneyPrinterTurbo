"""(글꼴: fonts-noto-cjk-extra 필요) 그림 8컷을 움직이고 음성·자막을 붙여 바탕 영상(base.mp4)을 만듭니다(노랑이는 aloe4.tsx가 얹음).
--silent 는 음성 없이 화면 시험용."""
import asyncio, json, math, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

P = Path(__file__).resolve().parents[1]
ROOT = P.parents[1]
W, H, FPS = 1080, 1920, 30
SILENT = "--silent" in sys.argv
S = json.loads((P / "04_script/script.json").read_text(encoding="utf-8"))
SRC = Image.open(P / "07_video/source.png").convert("RGB")
TMP = Path(tempfile.mkdtemp())
PUB = ROOT / "shorts-video/public/aloe4"
PUB.mkdir(parents=True, exist_ok=True)
FONT = "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"
F = lambda n: ImageFont.truetype(FONT, n, index=1)

# 그림 8컷 좌표 (원본 941x1672)
TOP = (0, 0, 941, 392)
BOX = {"hook": [TOP],
       "cream": [(0, 398, 466, 687), (473, 398, 941, 687)],
       "cica": [(0, 694, 466, 988), (473, 694, 941, 988)],
       "oil": [(0, 996, 466, 1302), (473, 996, 941, 1302)],
       "caution": [(0, 1309, 466, 1672), (473, 1309, 941, 1672)],
       "outro": [(473, 1309, 941, 1672)]}
BADGE = {"cica": "10분 올렸다 닦기", "oil": "손바닥에서 섞기"}
PW, PH = 1000, 780          # 그림 창 크기
PX, PY = 40, 440

def ease(x):
    x = min(max(x, 0), 1)
    return 1 - (1 - x) ** 3

def window(box, z, drift):
    """컷을 창 비율에 맞춰 자른 뒤 확대·이동"""
    x0, y0, x1, y1 = box
    cw, ch = x1 - x0, y1 - y0
    r = PW / PH
    if box == TOP:                      # 가로로 긴 첫 컷은 좌우로 훑기
        w = ch * r
        cx = x0 + w / 2 + (cw - w) * drift
        cy = y0 + ch / 2
        h = ch
    else:
        w, h = (ch * r, ch) if cw / ch > r else (cw, cw / r)
        cx, cy = x0 + cw / 2, y0 + ch / 2
        cx += (cw - w / z) * (drift - 0.5) * 0.6
    w, h = w / z, h / z
    return SRC.resize((PW, PH), Image.LANCZOS, box=(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2))

def wrap(text, n=19):
    """문구는 그대로. 문장을 넘지 않고, 한 화면 15~20자 안팎으로 비슷한 길이로 끊기"""
    out = []
    for sent in re.split(r"(?<=[.?!]) ", text):
        words, k = sent.split(), max(1, math.ceil(len(sent) / n))
        while True:
            goal, lines, cur = len(sent) / k, [], ""
            for w in words:
                if cur and (len(cur) + 1 + len(w) > n or len(cur) + len(w) / 2 > goal):
                    lines.append(cur); cur = w
                else:
                    cur = (cur + " " + w).strip()
            lines.append(cur)
            if len(lines) <= k + 1:
                break
            k += 1
        out += lines
    return out

MASK = Image.new("L", (PW, PH), 0)
ImageDraw.Draw(MASK).rounded_rectangle((0, 0, PW - 1, PH - 1), 48, fill=255)

def background(box):
    b = SRC.crop(box).resize((W, H)).filter(ImageFilter.GaussianBlur(50))
    return Image.blend(b, Image.new("RGB", (W, H), (255, 255, 255)), 0.72)

def frame(sc, bgs, t, dur, cap, cap_t):
    kind, boxes = sc["kind"], BOX[sc["kind"]]
    seg = dur / len(boxes)
    i = min(int(t / seg), len(boxes) - 1)
    lt = t - i * seg
    img = bgs[i].copy()
    pane = window(boxes[i], 1.02 + 0.12 * lt / seg, ease(lt / seg))
    if i and lt < 0.35:                  # 다음 컷이 옆에서 밀려 들어옴
        prev = window(boxes[i - 1], 1.14, 1)
        off = int(PW * ease(lt / 0.35))
        both = Image.new("RGB", (PW, PH))
        both.paste(prev, (-off, 0)); both.paste(pane, (PW - off, 0))
        pane = both
    # 반짝임이 한 번 지나감
    q = (lt - 0.5) / 0.8
    if 0 < q < 1:
        sh = Image.new("L", (PW, PH), 0)
        x = -300 + q * (PW + 600)
        ImageDraw.Draw(sh).polygon([(x, 0), (x + 130, 0), (x - 120, PH), (x - 250, PH)], fill=70)
        pane = Image.composite(Image.new("RGB", (PW, PH), "white"), pane, sh.filter(ImageFilter.GaussianBlur(30)))
    img.paste(pane, (PX, PY), MASK)
    d = ImageDraw.Draw(img, "RGBA")
    if kind == "caution" and i == 0:     # 금지 표시 깜빡임
        a = int(230 * abs(math.sin(t * 6)))
        d.rounded_rectangle((PX, PY, PX + PW, PY + PH), 48, outline=(225, 35, 35, a), width=18)
    # 위쪽 큰 제목 (대본의 '자막')
    lines = sc["head"].split("\n")
    size = 88
    while max(d.textlength(x, font=F(size)) for x in lines) > 1000:
        size -= 2
    y = 250 - (len(lines) - 1) * size * 0.62 + (1 - ease(t / 0.3)) * -60
    for n, line in enumerate(lines):
        d.text((W / 2, y + n * size * 1.24), line, font=F(size), anchor="mm",
               fill=(205, 30, 40) if kind == "caution" and n == 0 else (17, 17, 17),
               stroke_width=8, stroke_fill="white")
    if kind in BADGE:
        k = ease((t - 0.4) / 0.3)
        if k > 0:
            f = F(int(50 * (0.6 + 0.4 * k)))
            tw = d.textlength(BADGE[kind], font=f)
            d.rounded_rectangle((PX + 30, PY + 30, PX + 80 + tw, PY + 130), 50, fill=(255, 216, 77, 245))
            d.text((PX + 55, PY + 80), BADGE[kind], font=f, fill=(17, 17, 17), anchor="lm")
    # 말자막
    if cap:
        f = F(int(60 * (0.9 + 0.1 * ease(cap_t / 0.12))))
        tw = d.textlength(cap, font=f)
        d.rounded_rectangle((W / 2 - tw / 2 - 30, 1250, W / 2 + tw / 2 + 30, 1360), 28, fill=(17, 17, 17, 225))
        d.text((W / 2, 1305), cap, font=f, fill="white", anchor="mm")
    d.text((W - 24, H - 20), "AI 이미지", font=F(24), fill=(110, 110, 110, 220), anchor="rs")
    return img

async def tts(text, path):
    import edge_tts
    words = []
    with open(path, "wb") as fp:
        async for c in edge_tts.Communicate(text, S["voice"], rate=S["rate"], boundary="WordBoundary").stream():
            if c["type"] == "audio":
                fp.write(c["data"])
            elif c["type"] == "WordBoundary":
                words.append((c["offset"] / 1e7, c["text"]))
    return words

def length(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                          "-of", "csv=p=0", str(path)], text=True))

def cap_starts(caps, words, dur):
    """각 자막이 시작되는 시각: 음성의 단어 시각을 글자 수로 대응"""
    clean = lambda s: sum(ch.isalnum() for ch in s)
    marks, n = [], 0
    for t, w in words:
        marks.append((n, t)); n += clean(w)
    total = sum(map(clean, caps))
    starts, acc = [], 0
    for c in caps:
        if marks:
            pos = acc * n / total
            starts.append(min(marks, key=lambda m: abs(m[0] - pos))[1])
        else:
            starts.append(dur * acc / total)
        acc += clean(c)
    starts[0] = 0
    return starts

parts, LENGTHS = [], []
for i, sc in enumerate(S["scenes"]):
    a = TMP / f"{i}.mp3"
    if SILENT:
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono",
                        "-t", f"{len(sc['say']) / 8:.2f}", str(a)], check=True)
        words = []
    else:
        words = asyncio.run(tts(sc["say"], a))
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(a), "-af", "apad=pad_dur=0.15", str(PUB / f"{i:02d}.wav")], check=True)
    dur = length(PUB / f"{i:02d}.wav")
    n = math.ceil(dur * FPS)
    LENGTHS.append(n)
    caps = wrap(sc["say"])
    starts = cap_starts(caps, words, dur)
    bgs = [background(b) for b in BOX[sc["kind"]]]
    out = TMP / f"{i}.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-i", str(PUB / f"{i:02d}.wav"), "-af", "apad", "-t", f"{n/FPS:.3f}",
                          "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "48000", "-ac", "2", str(out)],
                         stdin=subprocess.PIPE)
    for j in range(n):
        t = j / FPS
        k = max(x for x, s in enumerate(starts) if s <= t)
        im = frame(sc, bgs, t, dur, caps[k], t - starts[k])
        p.stdin.write(im.tobytes())
        if j == int(n * 0.75):
            im.resize((360, 640)).save(TMP / f"check{i}.jpg")
    p.stdin.close()
    if p.wait():
        sys.exit("ffmpeg 실패")
    parts.append(out)

(TMP / "list.txt").write_text("".join(f"file '{x}'\n" for x in parts))
final = TMP / "silent.mp4" if SILENT else P / "07_video/base.mp4"
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(TMP / "list.txt"),
                "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5", "-ar", "48000", "-movflags", "+faststart", str(final)], check=True)
sheet = Image.new("RGB", (1080, 1280))
for i in range(len(parts)):
    sheet.paste(Image.open(TMP / f"check{i}.jpg"), (i % 3 * 360, i // 3 * 640))
sheet.save(TMP / "sheet.jpg")
(ROOT / "shorts-video/src/aloe4.frames.json").write_text(json.dumps(LENGTHS))
if not SILENT:
    shutil.copy(final, PUB / "base.mp4")
print(f"길이 {length(final):.1f}초", LENGTHS, TMP)
