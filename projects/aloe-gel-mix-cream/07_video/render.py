"""그림 1장을 구역별로 움직이고 음성·자막을 붙여 9:16 영상을 만듭니다. --silent 는 음성 없이 시험."""
import asyncio, json, math, random, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

P = Path(__file__).resolve().parents[1]
W, H, FPS = 1080, 1920, 30
SILENT = "--silent" in sys.argv
S = json.loads((P / "04_script/script.json").read_text(encoding="utf-8"))
SRC = Image.open(P / "07_video/source.png").convert("RGB")
TMP = Path(tempfile.mkdtemp())
FONT = next(p for p in ["/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc",
                        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"] if Path(p).exists())
BG = ImageEnhance.Brightness(SRC.resize((W, H)).filter(ImageFilter.GaussianBlur(40))).enhance(0.8)
TITLE, ALOE = (448, 55, 938, 385), (0, 0, 448, 460)
BOX = {"hook": [TITLE, ALOE], "warn": [(20, 470, 700, 630), (710, 440, 935, 655)],
       "step1": [(19, 673, 283, 1128)], "step2": [(340, 673, 597, 1128)], "step3": [(649, 673, 924, 1128)],
       "night": [(22, 1163, 920, 1337)]}

def ease(x):
    x = min(max(x, 0), 1)
    return 1 - (1 - x) ** 3

def frame(kind, t, dur, text):
    img = BG.copy()
    if kind == "outro":
        z = 0.70 - 0.02 * (1 - ease(t / 1.0))
        full = SRC.resize((int(W * z), int(H * z)), Image.LANCZOS)
        img.paste(full, ((W - full.width) // 2, 20))
        # 구독 버튼이 주기적으로 커집니다
        k = 1 + 0.08 * max(0, math.sin(t * 6))
        b = (660, 1455, 915, 1570)
        btn = SRC.crop(b).resize((int((b[2]-b[0]) * W / 941 * k), int((b[3]-b[1]) * H / 1672 * k)), Image.LANCZOS)
        btn = btn.resize((int(btn.width * z), int(btn.height * z)), Image.LANCZOS)
        cx = (W - full.width) // 2 + (b[0]+b[2]) / 2 * W / 941 * z
        cy = 20 + (b[1]+b[3]) / 2 * H / 1672 * z
        img.paste(btn, (int(cx - btn.width / 2), int(cy - btn.height / 2)))
        return img
    crops = [SRC.crop(b) for b in BOX[kind]]
    cw = max(c.width for c in crops)
    if len(crops) > 1:  # 폭을 맞춰 쌓기
        crops = [c.resize((cw, int(c.height * cw / c.width)), Image.LANCZOS) for c in crops]
    total_h = sum(c.height for c in crops) + 16 * (len(crops) - 1)
    base = min((W - 80) / cw, 1080 / total_h)
    y = 600 - int(total_h * base / 2)
    d = ImageDraw.Draw(img, "RGBA")
    rnd = random.Random(7)
    placed = []
    for n, c in enumerate(crops):
        k = base * (0.82 + 0.18 * ease((t - n * 0.2) / 0.35) + 0.04 * t / dur)
        pane = c.resize((int(c.width * k), int(c.height * k)), Image.LANCZOS)
        x = (W - pane.width) // 2
        if kind.startswith("step"):
            x += int((1 - ease(t / 0.35)) * 500)
        top = y + int((c.height * base - pane.height) / 2)
        img.paste(pane, (x, top))
        placed.append((x, top, pane.width, pane.height))
        y += int(c.height * base) + 16
    x, y, pw, ph = placed[-1]
    if kind == "hook":  # 젤 방울이 떨어집니다
        for i in range(3):
            q = (t * 0.9 + i / 3) % 1
            px, py = x + pw * 0.72, y + ph * 0.88 + q * q * 180
            r = 24 - 8 * q
            d.ellipse((px - r, py - r, px + r, py + r * 1.5), fill=(225, 250, 235, int(235 * (1 - q))),
                      outline=(255, 255, 255, int(255 * (1 - q))), width=4)
    if kind == "warn":  # 경고 테두리가 깜빡입니다
        x0, y0, pw0, ph0 = placed[0]
        a = int(220 * abs(math.sin(t * 5)))
        d.rounded_rectangle((x0, y0, x0 + pw0, y0 + ph0), radius=30, outline=(235, 40, 40, a), width=12)
    if kind == "step2":  # 30초 시계 바늘이 돕니다
        cx, cy = x + pw * 0.59, y + ph * 0.41
        ang = t / dur * 2 * math.pi - math.pi / 2
        r = pw * 0.16
        d.line((cx, cy, cx + r * math.cos(ang), cy + r * math.sin(ang)), fill=(230, 50, 50, 255), width=10)
    if kind == "night":  # 별이 반짝입니다
        for i in range(14):
            px, py = 80 + rnd.random() * 920, y - 260 + rnd.random() * 220
            r = 6 + 12 * abs(math.sin(t * 4 + i))
            d.polygon([(px, py - r), (px + r / 4, py - r / 4), (px + r, py), (px + r / 4, py + r / 4),
                       (px, py + r), (px - r / 4, py + r / 4), (px - r, py), (px - r / 4, py - r / 4)],
                      fill=(255, 224, 90, 235))
    # 자막: 말하는 순서대로 2~3어절씩
    words = text.split()
    chunks, cur = [], ""
    for w in words:
        if cur and len(cur) + len(w) > 11:
            chunks.append(cur); cur = w
        else:
            cur = (cur + " " + w).strip()
    chunks.append(cur)
    total, acc, show = sum(map(len, chunks)), 0, chunks[-1]
    for c in chunks:
        acc += len(c)
        if t / dur <= acc / total:
            show = c; break
    if kind == "outro":
        return img
    f = ImageFont.truetype(FONT, 84, index=1)
    d.text((W / 2, 1240), show, font=f, fill="white", anchor="mm", stroke_width=9, stroke_fill=(20, 40, 30))
    return img

async def tts(text, path):
    import edge_tts
    await edge_tts.Communicate(text, S["voice"], rate=S["rate"]).save(str(path))

def length(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                          "-of", "csv=p=0", str(path)], text=True))

parts = []
LENGTHS = []
for i, (kind, text) in enumerate(S["scenes"]):
    a = TMP / f"{i}.mp3"
    if SILENT:
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono",
                        "-t", str(max(1.6, len(text) / 8)), str(a)], check=True)
    else:
        asyncio.run(tts(text, a))
    dur = length(a) + 0.15
    n = math.ceil(dur * FPS)
    LENGTHS.append(n)
    out = TMP / f"{i}.mp4"
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                          "-r", str(FPS), "-i", "-", "-i", str(a), "-af", "apad", "-t", f"{n/FPS:.3f}",
                          "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-ar", "48000", "-ac", "2", str(out)],
                         stdin=subprocess.PIPE)
    for j in range(n):
        im = frame(kind, j / FPS, dur, text)
        p.stdin.write(im.tobytes())
        if j == n // 2:
            im.resize((360, 640)).save(TMP / f"check{i}.jpg")
    p.stdin.close()
    if p.wait():
        sys.exit("ffmpeg 실패")
    parts.append(out)

(TMP / "list.txt").write_text("".join(f"file '{x}'\n" for x in parts))
final = TMP / "silent_test.mp4" if SILENT else P / "07_video/base.mp4"
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(TMP / "list.txt"),
                "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5", "-ar", "48000", "-movflags", "+faststart", str(final)], check=True)
sheet = Image.new("RGB", (1440, 1280))
for i in range(len(parts)):
    sheet.paste(Image.open(TMP / f"check{i}.jpg"), (i % 4 * 360, i // 4 * 640))
(P / "08_verify").mkdir(exist_ok=True)
sheet.save(TMP / "sheet.jpg" if SILENT else P / "08_verify/sheet.jpg")
(P / "08_verify").mkdir(exist_ok=True)
report = f"길이 {length(final):.1f}초, 장면 {len(parts)}개"
print(report, TMP)
if not SILENT:
    (P / "08_verify/report.txt").write_text(report + "\n음성 청취·발음·싱크: 확인 전\n", encoding="utf-8")
if not SILENT:
    (P / "07_video/frames.json").write_text(json.dumps(LENGTHS))
