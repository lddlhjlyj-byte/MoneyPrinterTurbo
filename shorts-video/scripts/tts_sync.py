# 단어 시각까지 받아 자막을 음성에 정확히 맞추는 TTS. 실행(shorts-video 폴더): python scripts/tts_sync.py src/makeup.json
#   --mock : 인터넷 없이 무음과 추정 시각으로 채운다(화면 미리보기 전용, 결과 영상에는 쓰지 않는다)
import asyncio, json, re, subprocess, sys
from pathlib import Path

VOICE = "ko-KR-SunHiNeural"
BASE_RATE = "+10%"   # 기존 영상 속도(비교용)
HEAD, TAIL, GAP, END = 0.05, 0.10, 0.12, 0.80  # 앞뒤 여유, 장면 사이 쉼, 마지막 여운(초)
norm = lambda s: re.sub(r"[^0-9A-Za-z가-힣]", "", s)


def probe(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)], text=True))


async def synth(text, rate, path):
    import edge_tts
    words = []
    for attempt in range(3):
        try:
            words.clear()
            with open(path, "wb") as f:
                async for c in edge_tts.Communicate(text, VOICE, rate=rate, boundary="WordBoundary").stream():
                    if c["type"] == "audio":
                        f.write(c["data"])
                    elif c["type"] == "WordBoundary":
                        words.append((c["offset"] / 1e7, c["duration"] / 1e7, c["text"]))
            if words:
                return words
        except Exception as ex:  # noqa: BLE001
            print("재시도", attempt + 1, ex)
        await asyncio.sleep(3)
    raise SystemExit(f"음성 생성 실패: {text}")


def mock(text, path):
    t, words = 0.1, []
    for w in text.split():
        d = len(norm(w)) / 6.0
        words.append((t, d, w))
        t += d + 0.04
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", f"{t + 0.4:.2f}", str(path)], check=True)
    return words


def caption_starts(caps, words):
    """자막 줄이 시작되는 글자 위치에 해당하는 단어의 시작 시각."""
    marks, acc = [], 0
    for off, _, w in words:
        marks.append((acc, off))
        acc += len(norm(w))
    total = sum(len(norm(c)) for c in caps)
    if acc != total:
        print(f"주의: 단어 글자 수 {acc} != 자막 {total}, 비율로 맞춤")
    out, pos = [], 0
    for c in caps:
        target = pos * acc / total
        out.append(min(marks, key=lambda m: abs(m[0] - target))[1])
        pos += len(norm(c))
    return out


async def main():
    path = Path(sys.argv[1])
    is_mock = "--mock" in sys.argv
    data = json.loads(path.read_text("utf-8"))
    out = Path("public/voice_" + path.stem)
    out.mkdir(parents=True, exist_ok=True)
    base_total, new_total = 0.0, 0.0
    for i, sc in enumerate(data["scenes"]):
        raw, wav = out / f"{i:02d}.raw.mp3", out / f"{i:02d}.wav"
        words = mock(sc["voice"], raw) if is_mock else await synth(sc["voice"], data["rate"], raw)
        start = max(words[0][0] - HEAD, 0)
        end = min(words[-1][0] + words[-1][1] + TAIL, probe(raw))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-ss", f"{start:.3f}", "-to", f"{end:.3f}", "-ar", "48000", "-ac", "1", str(wav)], check=True)
        dur = probe(wav)
        last = i == len(data["scenes"]) - 1
        frames = int((dur + (END if last else GAP)) * 30 + 0.999)
        sc["seconds"] = frames / 30
        sc["audio"] = f"{out.name}/{wav.name}"
        starts = [max(t - start, 0) for t in caption_starts(sc["caps"], words)]
        starts[0] = 0.0
        sc["capStarts"] = [round(t, 3) for t in starts]
        new_total += sc["seconds"]
        if not is_mock:  # 같은 문장을 기존 속도로도 만들어 길이를 비교한다(영상에는 쓰지 않음)
            await synth(sc["voice"], BASE_RATE, out / f"{i:02d}.base.mp3")
            base_total += probe(out / f"{i:02d}.base.mp3")
        raw.unlink()
        print(i, f"{dur:.2f}s", sc["capStarts"])
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), "utf-8")
    summary = f"음성 {VOICE} {data['rate']} | 영상 길이 {new_total:.1f}초"
    if not is_mock:
        summary += f" | 기존 {BASE_RATE} 원본 음성 합계 {base_total:.1f}초(앞뒤 무음 포함)"
    print(summary)
    (out / "summary.txt").write_text(summary + "\n", "utf-8")


asyncio.run(main())
