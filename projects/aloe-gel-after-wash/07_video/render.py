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
# 장면마다 위아래로 쌓아 보여줄 그림 구역 (글자가 크게 보이도록 좌우를 나눔)
TITLE, ALOE = (503, 40, 937, 420), (0, 0, 503, 450)
DROP, SKIN, BANNER = (30, 525, 425, 815), (505, 470, 941, 815), (145, 810, 800, 900)
BOX = {"hook": [TITLE, ALOE], "water": [ALOE, DROP], "vapor": [SKIN], "lack": [SKIN, BANNER],
       "step1": [(20, 923, 284, 1362)], "step2": [(338, 923, 598, 1362)], "step3": [(649, 923, 922, 1362)]}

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
    x, y, pw, ph = placed[-1] if kind != "lack" else placed[0]
    if kind == "hook":  # 젤 방울이 떨어집니다
        for i in range(3):
            q = (t * 0.9 + i / 3) % 1
            px, py = x + pw * 0.78, y + ph * 0.90 + q * q * 200
            r = 26 - 8 * q
            d.ellipse((px - r, py - r, px + r, py + r * 1.5), fill=(225, 250, 235, int(235 * (1 - q))),
                      outline=(255, 255, 255, int(255 * (1 - q))), width=4)
    if kind in ("vapor", "lack"):  # 피부에서 수분이 올라갑니다
        for i in range(18):
            q = (t * 0.7 + rnd.random()) % 1
            px = x + pw * (0.08 + rnd.random() * 0.84)
            py = y + ph * (0.62 - q * 0.6)
            r = 10 + rnd.random() * 16
            d.ellipse((px - r, py - r, px + r, py + r), fill=(120, 195, 255, int(190 * (1 - q))),
                      outline=(255, 255, 255, int(230 * (1 - q))), width=3)
    if kind == "water":
        r = pw * (0.40 + 0.04 * math.sin(t * 7))
        cx, cy = x + pw * 0.47, y + ph * 0.47
        d.ellipse((cx - r, cy - r * 0.8, cx + r, cy + r * 0.8), outline=(30, 140, 255, 150), width=8)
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
REUSE = "--reuse" in sys.argv
FRAMES = [86, 111, 66, 73, 83, 83, 86, 166]  # 2026-12-30 첫 렌더의 장면 길이
VOICE_DIR = P.parents[1] / "shorts-video/public/aloe"
OLD = P / "07_video/aloe-gel-after-wash.mp4"
for i, (kind, text) in enumerate(S["scenes"]):
    a = TMP / f"{i}.mp3"
    if REUSE:
        VOICE_DIR.mkdir(parents=True, exist_ok=True)
        a = VOICE_DIR / f"{i:02d}.wav"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(OLD), "-vn", "-ss", str(sum(FRAMES[:i]) / FPS),
                        "-t", str(FRAMES[i] / FPS), str(a)], check=True)
    elif SILENT:
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono",
                        "-t", str(max(1.6, len(text) / 8)), str(a)], check=True)
    else:
        asyncio.run(tts(text, a))
    dur = FRAMES[i] / FPS if REUSE else length(a) + 0.15
    n = FRAMES[i] if REUSE else math.ceil(dur * FPS)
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
final = P.parents[1] / "shorts-video/public/aloe/base.mp4" if REUSE else TMP / "silent_test.mp4" if SILENT else P / "07_video/aloe-gel-after-wash.mp4"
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
