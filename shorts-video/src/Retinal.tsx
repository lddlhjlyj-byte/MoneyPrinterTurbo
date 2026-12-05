// 레티놀 vs 레티날 2부작. 실사·사람 사진 없이 노랑이와 일러스트만 쓴다.
import { Audio } from "@remotion/media";
import { AbsoluteFill, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { Beat, BeatCaptions, BeatPunch, BeatSfx } from "./Beats";
import { CharacterSynthetic, CharacterTalking, Gesture, Mood } from "./Character";
import { MOVES, MoveName, naturalize } from "./choreo";
import { FONT_CAP, FONT_HEAD } from "./fonts";
import { MOTIONS, MotionName, isMotion } from "./motions";

export type RScene = { art: string; voice: string; caps: string[]; title: string[]; bubble: string; mood: Mood; move: MoveName | MotionName; gesture: Gesture; seconds?: number; audio?: string; capStarts?: number[] };
export type RProps = { part: number; scenes: RScene[] };
const secs = (s: RScene) => s.seconds ?? 3;
export const calcRetinal = ({ props }: { props: RProps }) => ({ durationInFrames: props.scenes.reduce((a, s) => a + Math.round(secs(s) * 30), 0) });
const INK = "#1B1416";
const W = 1080, H = 900;

const Pop: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, children, style }) => {
  const f = useCurrentFrame();
  const k = spring({ frame: f - at, fps: 30, config: { damping: 12, stiffness: 160 } });
  return <div style={{ position: "absolute", scale: k, opacity: f < at ? 0 : 1, ...style }}>{children}</div>;
};
const Chip: React.FC<{ t: string; bg: string; w?: number; size?: number }> = ({ t, bg, w = 340, size = 66 }) => (
  <div style={{ width: w, padding: "22px 0", textAlign: "center", borderRadius: 40, background: bg, border: `7px solid ${INK}`, fontFamily: FONT_HEAD, fontSize: size, color: INK }}>{t}</div>
);
const Bottle: React.FC<{ t: string; c: string }> = ({ t, c }) => (
  <svg width="250" height="420" viewBox="0 0 250 420">
    <rect x="95" y="8" width="60" height="80" rx="28" fill="#fff" stroke={INK} strokeWidth="8" />
    <rect x="75" y="80" width="100" height="55" rx="10" fill="#B9C0CC" stroke={INK} strokeWidth="8" />
    <rect x="18" y="128" width="214" height="280" rx="42" fill={c} stroke={INK} strokeWidth="9" />
    <rect x="32" y="215" width="186" height="100" rx="14" fill="#fff" />
    <text x="125" y="283" textAnchor="middle" fontFamily={FONT_HEAD} fontSize="56" fill={INK}>{t}</text>
  </svg>
);
const Mascot: React.FC<{ s: RScene; start: number; dur: number; box: React.CSSProperties }> = ({ s, start, dur, box }) => {
  const f = useCurrentFrame();
  const raw = (ff: number, D: number) => (isMotion(s.move) ? MOTIONS[s.move].fn(ff, D) : MOVES[s.move](ff, D));
  const p = naturalize(raw)(f, dur);
  const common = { gesture: s.gesture, offset: start, mood: s.mood, pose: { ...p, x: p.x * 0.2, y: p.y * 0.25, sink: 0 } };
  return <div style={{ position: "absolute", width: 560, height: 597, transformOrigin: "50% 100%", ...box }}>{s.audio ? <CharacterTalking src={s.audio} {...common} /> : <CharacterSynthetic totalFrames={dur} {...common} />}</div>;
};
const Pic: React.FC<{ n: string; dur: number }> = ({ n, dur }) => {
  const f = useCurrentFrame();
  return <Img src={staticFile(`retinal/${n}.jpg`)} style={{ width: W, height: H, objectFit: "cover", scale: interpolate(f, [0, dur], [1, 1.07]) }} />;
};

const Art: React.FC<{ s: RScene; c: number[]; start: number; dur: number }> = ({ s, c, start, dur }) => {
  const at = (i: number) => c[Math.min(i, c.length - 1)];
  const mid = (r: number) => Math.round(dur * r);
  const bg = (a: string, b: string) => ({ width: W, height: H, position: "relative" as const, overflow: "hidden", background: `linear-gradient(${a}, ${b})` });
  if (s.art === "bottles") return (
    <div style={bg("#FFF6C9", "#FFD84D")}>
      <Mascot s={s} start={start} dur={dur} box={{ left: 260, top: 260 }} />
      <Pop at={4} style={{ left: 40, top: 380 }}><Bottle t="레티놀" c="#FFC85C" /></Pop>
      <Pop at={at(1)} style={{ left: 790, top: 380 }}><Bottle t="레티날" c="#FF9F6B" /></Pop>
      <Pop at={12} style={{ left: 470, top: 20 }}><div style={{ fontFamily: FONT_HEAD, fontSize: 230, color: "#E5322D", WebkitTextStroke: "8px #fff" }}>?</div></Pop>
    </div>
  );
  if (s.art === "steps") return (
    <div style={bg("#EAF4FF", "#FFEFF4")}>
      <Pop at={0} style={{ left: 40, top: 40 }}><Chip t="레티놀" bg="#FFC85C" w={290} size={58} /></Pop>
      <Pop at={mid(0.16)} style={{ left: 40, top: 250 }}><Chip t="레티날" bg="#FF9F6B" w={290} size={58} /></Pop>
      <Pop at={mid(0.32)} style={{ left: 40, top: 460 }}><Chip t="레티노산" bg="#FFE14D" w={290} size={58} /></Pop>
      <Pop at={mid(0.16)} style={{ left: 145, top: 163 }}><div style={{ fontFamily: FONT_HEAD, fontSize: 64 }}>↓</div></Pop>
      <Pop at={mid(0.32)} style={{ left: 145, top: 373 }}><div style={{ fontFamily: FONT_HEAD, fontSize: 64 }}>↓</div></Pop>
      <Pop at={mid(0.52)} style={{ left: 400, top: 90 }}><Chip t="레티놀 2단계" bg="#fff" w={620} /></Pop>
      <Pop at={mid(0.68)} style={{ left: 400, top: 280 }}><Chip t="레티날 1단계" bg="#fff" w={620} /></Pop>
      <Mascot s={s} start={start} dur={dur} box={{ left: 420, top: 340, scale: 0.78 }} />
    </div>
  );
  if (s.art === "next") return (
    <div style={bg("#E4F8DF", "#AEE59F")}>
      <Mascot s={s} start={start} dur={dur} box={{ left: 260, top: 270 }} />
      <Pop at={4} style={{ left: 40, top: 420 }}><Bottle t="레티놀" c="#FFC85C" /></Pop>
      <Pop at={8} style={{ left: 790, top: 420 }}><Bottle t="레티날" c="#FF9F6B" /></Pop>
      <Pop at={at(1)} style={{ left: 200, top: 60 }}><Chip t={s.bubble} bg="#fff" w={660} /></Pop>
    </div>
  );
  if (s.art === "table") return (
    <div style={bg("#FFF3F8", "#E9ECFF")}>
      {[["", "레티놀", "레티날"], ["전환", "2단계", "1단계"], ["효능", "제품·농도 따라 차이", ""], ["자극", "피부 상태 따라 차이", ""]].map((r, i) => (
        <Pop key={i} at={i < 2 ? i * 8 : at(i - 1)} style={{ left: 40, top: 30 + i * 135, display: "flex", gap: 14 }}>
          <Chip t={r[0] || "구분"} bg="#fff" w={200} size={50} />
          {r[2] ? <><Chip t={r[1]} bg={i ? "#fff" : "#FFC85C"} w={372} size={54} /><Chip t={r[2]} bg={i ? "#fff" : "#FF9F6B"} w={372} size={54} /></> : <Chip t={r[1]} bg="#FFE14D" w={772} size={54} />}
        </Pop>
      ))}
      <Mascot s={s} start={start} dur={dur} box={{ left: 260, top: 300, scale: 0.55 }} />
    </div>
  );
  // skin: 효능과 자극
  return (
    <div style={bg("#fff", "#fff")}>
      <Pic n="skin" dur={dur} />
      <Pop at={at(1)} style={{ left: 40, top: 30 }}><Chip t="레티놀: 입문용" bg="#FFC85C" w={480} size={54} /></Pop>
      <Pop at={at(2)} style={{ left: 560, top: 30 }}><Chip t="레티날: 1단계" bg="#FF9F6B" w={480} size={54} /></Pop>
      <Mascot s={s} start={start} dur={dur} box={{ left: 540, top: 280, scale: 0.65 }} />
    </div>
  );
};

export const Retinal: React.FC<RProps> = ({ part, scenes }) => {
  const frame = useCurrentFrame();
  const total = calcRetinal({ props: { part, scenes } }).durationInFrames;
  let from = 0;
  return (
    <AbsoluteFill style={{ background: "linear-gradient(#3A3350, #1B1416)" }}>
      {scenes.map((s, i) => {
        const dur = Math.round(secs(s) * 30);
        const start = from; from += dur;
        const c = (s.capStarts ?? s.caps.map((_, k) => (k * secs(s)) / s.caps.length)).map((t) => Math.round(t * 30));
        const beats: Beat[] = s.caps.map((text, k) => ({ text, from: c[k], to: k + 1 < c.length ? c[k + 1] : dur }));
        return (
          <Sequence key={i} from={start} durationInFrames={dur} layout="none">
            <div style={{ position: "absolute", top: 130, width: W, textAlign: "center", fontFamily: FONT_HEAD, lineHeight: 1.2 }}>
              <div style={{ fontSize: 100, color: "#fff" }}>{s.title[0]}</div>
              <div style={{ fontSize: 112, color: "#FFE14D" }}>{s.title[1]}</div>
            </div>
            <BeatPunch beats={beats}>
              <div style={{ position: "absolute", top: 450, width: W, height: H, borderTop: "8px solid #fff", borderBottom: "8px solid #fff" }}><Art s={s} c={c} start={start} dur={dur} /></div>
            </BeatPunch>
            <BeatCaptions beats={beats} top={1430} size={70} box />
            <BeatSfx beats={beats} />

            {s.audio ? <Audio src={staticFile(s.audio)} /> : null}
          </Sequence>
        );
      })}
      <div style={{ position: "absolute", right: 36, top: 70, fontFamily: FONT_CAP, fontSize: 40, color: "#fff" }}>{part}편 / 2편</div>
      <div style={{ position: "absolute", right: 28, bottom: 28, fontFamily: FONT_CAP, fontSize: 26, color: "#fff", opacity: 0.8 }}>AI 이미지</div>
      <div style={{ position: "absolute", top: 36, left: 50, height: 16, borderRadius: 8, background: "#fff", width: (frame / total) * 980 }} />
    </AbsoluteFill>
  );
};
