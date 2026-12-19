// 롱폼(가로 16:9): 사진 또는 인포그래픽 + 노랑이 + 제목 + 자막. 음성은 tts_sync.py가 만든 SunHi.
import { Audio } from "@remotion/media";
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Beat, BeatPunch, BeatSfx } from "./Beats";
import { CharacterSynthetic, CharacterTalking, Gesture, Mood } from "./Character";
import { MOVES, MoveName, naturalize } from "./choreo";
import { FONT_CAP, FONT_HEAD } from "./fonts";
import { MOTIONS, MotionName, isMotion } from "./motions";

export type LScene = { voice: string; caps: string[]; title: string; image: string; kind: "photo" | "info"; mood: Mood; move: MoveName | MotionName; gesture: Gesture; acts?: { mood: Mood; move: MoveName | MotionName; gesture: Gesture }[]; seconds?: number; audio?: string; capStarts?: number[] };
export type LProps = { part: number; series?: string; scenes: LScene[] };
const secs = (s: LScene) => s.seconds ?? 3;
export const calcLong = ({ props }: { props: LProps }) => ({ durationInFrames: props.scenes.reduce((a, s) => a + Math.round(secs(s) * 30), 0) });
const INK = "#1B1416";
const W = 1920, H = 1080;

const Mascot: React.FC<{ s: LScene; start: number; dur: number; left: number; top: number; scale: number; starts: number[] }> = ({ s, start, dur, left, top, scale, starts }) => {
  const f = useCurrentFrame();
  // 줄(비트)마다 표정·동작·손짓을 따로 지정한다. 줄이 바뀌면 동작을 처음부터 다시 시작한다.
  let k = 0;
  starts.forEach((t, i) => { if (f >= t) k = i; });
  const a = s.acts?.[k] ?? { mood: s.mood, move: s.move, gesture: s.gesture };
  const b0 = starts[k] ?? 0, b1 = starts[k + 1] ?? dur, bd = Math.max(12, b1 - b0);
  const raw = (ff: number, D: number) => (isMotion(a.move) ? MOTIONS[a.move].fn(ff, D) : MOVES[a.move](ff, D));
  const p = naturalize(raw)(Math.max(0, f - b0), bd);
  const common = { gesture: a.gesture, offset: start, mood: a.mood, pose: { ...p, x: p.x * 0.35, y: p.y * 0.5, sink: 0 } };
  return (
    <div style={{ position: "absolute", left, top, width: 560, height: 597, scale, transformOrigin: "50% 100%" }}>
      {s.audio ? <CharacterTalking src={s.audio} {...common} /> : <CharacterSynthetic totalFrames={dur} {...common} />}
    </div>
  );
};

const NUM = /(\d[\d,.]*\s?(?:%|퍼센트|배|명|건|개|년|분|ppm|nm|주|일)?)/g;
const Cap: React.FC<{ beats: Beat[]; left: number; top: number; width: number; size: number }> = ({ beats, left, top, width, size }) => {
  const f = useCurrentFrame();
  let idx = 0;
  beats.forEach((b, i) => { if (f >= b.from) idx = i; });
  const b = beats[idx];
  if (!b) return null;
  const local = f - b.from;
  const k = interpolate(local, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  const parts = b.text.split(NUM);
  return (
    <div style={{ position: "absolute", left, top, width, display: "flex", justifyContent: "center" }}>
      <div style={{ background: "#fff", border: `6px solid ${INK}`, borderRadius: 30, padding: "12px 40px", fontFamily: FONT_CAP, fontSize: size, lineHeight: 1.25, color: INK, textAlign: "center", wordBreak: "keep-all", opacity: k, transform: `translateY(${(1 - k) * 22}px) scale(${1 + (1 - k) * 0.08})` }}>
        {parts.map((p, i) => i % 2 === 1 ? <span key={i} style={{ color: "#E5322D", fontWeight: 900 }}>{p}</span> : <span key={i}>{p}</span>)}
      </div>
    </div>
  );
};

export const LongForm: React.FC<LProps> = ({ part, series, scenes }) => {
  const frame = useCurrentFrame();
  const total = calcLong({ props: { part, scenes } }).durationInFrames;
  let from = 0;
  return (
    <AbsoluteFill style={{ background: "linear-gradient(#3A3350, #1B1416)" }}>
      {scenes.map((s, i) => {
        const dur = Math.round(secs(s) * 30);
        const start = from; from += dur;
        const c = (s.capStarts ?? s.caps.map((_, k) => (k * secs(s)) / s.caps.length)).map((t) => Math.round(t * 30));
        const beats: Beat[] = s.caps.map((text, k) => ({ text, from: c[k], to: k + 1 < c.length ? c[k + 1] : dur }));
        const photo = s.kind === "photo";
        return (
          <Sequence key={i} from={start} durationInFrames={dur} layout="none">
            {photo ? (
              <>
                <Img src={staticFile(s.image)} style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover", filter: "blur(36px) brightness(0.75)", transform: "scale(1.2)" }} />
                <BeatPunch beats={beats}>
                  <Img src={staticFile(s.image)} style={{ position: "absolute", left: 70, top: 120, width: 1180, height: 664, objectFit: "cover", border: "8px solid #fff", borderRadius: 28 }} />
                </BeatPunch>
                <div style={{ position: "absolute", left: 70, top: 26, padding: "8px 36px", borderRadius: 40, background: "#FFE14D", border: `6px solid ${INK}`, fontFamily: FONT_HEAD, fontSize: 58, color: INK }}>{s.title}</div>
                <Mascot s={s} start={start} dur={dur} left={1330} top={470} scale={0.98} starts={c} />
                <Cap beats={beats} left={70} top={830} width={1180} size={56} />
              </>
            ) : (
              <>
                <AbsoluteFill style={{ background: "linear-gradient(#EAF4FF, #FFF6C9)" }} />
                <BeatPunch beats={beats}>
                  <Img src={staticFile(s.image)} style={{ position: "absolute", left: 0, top: 0, width: W, height: 840 }} />
                </BeatPunch>
                <Mascot s={s} start={start} dur={dur} left={1500} top={478} scale={0.4} starts={c} />
                <Cap beats={beats} left={60} top={878} width={1480} size={58} />
              </>
            )}
            <BeatSfx beats={beats} />
            {s.audio ? <Audio src={staticFile(s.audio)} /> : null}
          </Sequence>
        );
      })}
      <div style={{ position: "absolute", top: 0, left: 0, height: 10, background: "#E5322D", width: (frame / total) * W }} />
      <div style={{ position: "absolute", top: 26, right: 40, background: "#fff", color: INK, borderRadius: 36, padding: "8px 28px", fontFamily: FONT_HEAD, fontSize: 38 }}>{series ?? "노랑이 스킨랩"}</div>
    </AbsoluteFill>
  );
};
