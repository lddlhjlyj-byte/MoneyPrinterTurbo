// 오후 수정 화장 쇼츠. 장면 그림은 이 파일에서 직접 그린 SVG(외부 사진 없음).
import { Audio } from "@remotion/media";
import { AbsoluteFill, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Beat, BeatCaptions, BeatPunch, BeatSfx } from "./Beats";
import { CharacterSynthetic, CharacterTalking, Gesture, Mood } from "./Character";
import { MOVES, MoveName, naturalize } from "./choreo";
import { FONT_CAP, FONT_HEAD } from "./fonts";
import { MOTIONS, MotionName, isMotion } from "./motions";

export type MScene = {
  type: string; voice: string; caps: string[]; title: string[]; bubble: string; art: string;
  mood: Mood; move: MoveName | MotionName; gesture: Gesture; step: number;
  seconds?: number; audio?: string; capStarts?: number[];
};
export type MProps = { scenes: MScene[] };

const INK = "#1B1416";
const RED = "#E5322D";
const YELLOW = "#FFE14D";
const SKIN = "#F6CBAE";
const LIP = "#D9626B";
const HAIR = "#4A2E2A";
const secs = (s: MScene) => s.seconds ?? 3;

export const calcMakeup = ({ props }: { props: MProps }) => ({
  durationInFrames: Math.max(1, props.scenes.reduce((a, s) => a + Math.round(secs(s) * 30), 0)),
});

const clamp = (f: number, a: number[], b: number[]) =>
  interpolate(f, a, b, { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
// 0→1→0 을 period 프레임마다 반복(두드리기)
const tap = (f: number, period: number) => Math.max(0, Math.sin(((f % period) / period) * Math.PI * 2));

/* ───────── 얼굴 ───────── */
const Flakes: React.FC<{ x: number; y: number; k: number }> = ({ x, y, k }) => (
  <g transform={`translate(${x},${y}) scale(${k})`} opacity={Math.min(1, k)}>
    <ellipse rx="78" ry="58" fill="#E99C8E" opacity="0.45" />
    <path d="M -52 -8 L -28 6 L -12 -14 L 8 4 L 30 -6 L 52 12 M -12 -14 L -18 -34 M 8 4 L 2 30 M -28 6 L -40 28 M 30 -6 L 42 -28"
      fill="none" stroke="#9A5546" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    {[[-44, -34], [22, 30], [48, -14], [-8, 38], [18, -36]].map(([a, b], i) => (
      <path key={i} d={`M ${a} ${b} l 18 -7 l -4 17 z`} fill="#FFF3EA" stroke="#B57563" strokeWidth="3" />
    ))}
  </g>
);

const Shine: React.FC<{ o: number }> = ({ o }) => (
  <g opacity={o} fill="#FFFFFF">
    <ellipse cx="400" cy="238" rx="92" ry="34" opacity="0.85" />
    <ellipse cx="400" cy="452" rx="17" ry="46" opacity="0.9" />
    <path d="M 488 190 q 6 34 40 40 q -34 6 -40 40 q -6 -34 -40 -40 q 34 -6 40 -40 z" />
    <path d="M 330 395 q 4 22 26 26 q -22 4 -26 26 q -4 -22 -26 -26 q 22 -4 26 -26 z" />
  </g>
);

const Face: React.FC<{ flake?: number; shine?: number; worry?: boolean; children?: React.ReactNode }> = ({
  flake = 0, shine = 0, worry = false, children,
}) => {
  const f = useCurrentFrame();
  const blink = f % 75 > 70;
  return (
    <svg viewBox="0 0 800 840" width="840" height="882" style={{ overflow: "visible" }}>
      <path d="M 400 30 C 130 30 90 280 100 500 C 106 660 70 740 120 790 C 190 850 290 790 300 740 L 500 740 C 510 790 610 850 680 790 C 730 740 694 660 700 500 C 710 280 670 30 400 30 Z" fill={HAIR} stroke={INK} strokeWidth="8" />
      <path d="M 400 120 C 235 120 165 250 165 420 C 165 620 290 790 400 790 C 510 790 635 620 635 420 C 635 250 565 120 400 120 Z" fill={SKIN} stroke={INK} strokeWidth="8" />
      <path d="M 165 360 C 175 170 290 105 440 112 C 400 190 300 270 165 360 Z M 440 112 C 560 120 630 220 636 360 C 560 300 480 220 440 112 Z" fill={HAIR} />
      {[290, 510].map((x, i) => (
        <g key={x}>
          <path d={`M ${x - 52} ${worry ? (i ? 306 : 330) : 316} Q ${x} 292 ${x + 52} ${worry ? (i ? 330 : 306) : 316}`} fill="none" stroke={HAIR} strokeWidth="13" strokeLinecap="round" />
          {blink ? (
            <path d={`M ${x - 36} 375 Q ${x} 392 ${x + 36} 375`} fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          ) : (
            <g>
              <ellipse cx={x} cy="375" rx="30" ry="36" fill={INK} />
              <circle cx={x + 10} cy="362" r="10" fill="#fff" />
            </g>
          )}
          <ellipse cx={x + (i ? 36 : -36)} cy="488" rx="48" ry="28" fill="#FF8D8D" opacity="0.35" />
        </g>
      ))}
      <path d="M 398 400 Q 382 480 392 500 Q 404 512 424 502" fill="none" stroke="#C98F75" strokeWidth="8" strokeLinecap="round" />
      {worry ? (
        <path d="M 340 628 Q 370 592 400 604 Q 430 592 460 628 Q 400 610 340 628 Z" fill={LIP} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      ) : (
        <path d="M 336 598 Q 370 574 400 590 Q 430 574 464 598 Q 400 662 336 598 Z" fill={LIP} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      )}
      {flake > 0 ? (
        <g>
          <Flakes x={258} y={500} k={flake} />
          <Flakes x={545} y={500} k={flake} />
          <Flakes x={306} y={644} k={flake * 0.72} />
          <Flakes x={496} y={644} k={flake * 0.72} />
        </g>
      ) : null}
      {shine > 0 ? <Shine o={shine} /> : null}
      {children}
    </svg>
  );
};

/* ───────── 도구 ───────── */
const Cushion: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s}) rotate(-14)`}>
    <circle r="112" fill="#F3B79C" stroke={INK} strokeWidth="9" />
    <circle r="86" fill="#FFD6C2" />
    <path d="M -76 -6 Q 0 -66 76 -6 L 76 26 Q 0 -30 -76 26 Z" fill="#fff" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
  </g>
);
const Tissue: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x},${y}) rotate(-8)`}>
    <path d="M -150 -105 Q -75 -128 0 -105 Q 75 -82 150 -108 L 140 100 Q 70 124 0 100 Q -70 78 -142 104 Z" fill="#fff" stroke={INK} strokeWidth="8" strokeLinejoin="round" />
    <path d="M -10 -100 Q 6 0 -8 96 M -140 -4 Q 0 18 142 -6" fill="none" stroke="#D7DCE3" strokeWidth="6" />
  </g>
);
const Finger: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x},${y}) rotate(-38)`}>
    <rect x="-42" y="-12" width="84" height="270" rx="42" fill="#EDB898" stroke={INK} strokeWidth="8" />
    <rect x="-22" y="0" width="44" height="56" rx="22" fill="#FFE1D6" stroke="#C98F75" strokeWidth="4" />
  </g>
);
const Ripple: React.FC<{ x: number; y: number; f: number }> = ({ x, y, f }) => {
  const u = (f % 18) / 18;
  return <circle cx={x} cy={y} r={50 + u * 90} fill="none" stroke="#fff" strokeWidth={14 * (1 - u)} opacity={1 - u} />;
};
const Mark: React.FC<{ x: number; y: number; ok?: boolean; at: number; s?: number }> = ({ x, y, ok, at, s = 1 }) => {
  const f = useCurrentFrame();
  const k = spring({ frame: f - at, fps: 30, config: { damping: 10, stiffness: 180 } });
  if (f < at) return null;
  return (
    <g transform={`translate(${x},${y}) scale(${k * s})`}>
      <circle r="96" fill={ok ? "#1FAA59" : RED} stroke="#fff" strokeWidth="14" />
      <path d={ok ? "M -46 2 L -12 36 L 50 -30" : "M -38 -38 L 38 38 M 38 -38 L -38 38"} fill="none" stroke="#fff" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
};
const Chip: React.FC<{ x: number; y: number; text: string; bg: string }> = ({ x, y, text, bg }) => (
  <g transform={`translate(${x},${y})`}>
    <rect x="-105" y="-48" width="210" height="96" rx="48" fill={bg} stroke={INK} strokeWidth="7" />
    <text textAnchor="middle" y="22" fontSize="62" fill={INK} fontFamily={FONT_CAP}>{text}</text>
  </g>
);

/* ───────── 장면 그림. c = 자막 줄이 시작되는 프레임 ───────── */
const Art: React.FC<{ kind: string; c: number[] }> = ({ kind, c }) => {
  const f = useCurrentFrame();
  if (kind === "hook") {
    const pm = f >= c[1];
    return (
      <Face worry={pm} flake={pm ? clamp(f, [c[1], c[1] + 10, c[2], c[2] + 8], [0, 0.85, 0.85, 1.12]) : 0}>
        <Chip x={110} y={90} text={pm ? "오후" : "아침"} bg={pm ? "#FFB45C" : "#FFF3A6"} />
      </Face>
    );
  }
  if (kind === "stack") {
    const d = tap(f, 20);
    return (
      <Face worry flake={clamp(f, [0, c[2] || 40], [0.9, 1.3])}>
        <Cushion x={610 - d * 60} y={520 + d * 6} />
        <Mark x={660} y={170} at={c[1]} />
      </Face>
    );
  }
  if (kind === "tissue") {
    const d = tap(f, 30);
    return (
      <Face flake={0.7} shine={clamp(f, [c[2], c[2] + 36], [1, 0.1])}>
        <Tissue x={400 + 18} y={clamp(f, [0, 14], [-200, 150]) + d * 90} />
        <Chip x={660} y={720} text="꾹!" bg="#fff" />
      </Face>
    );
  }
  if (kind === "rub") {
    const x = Math.sin(f * 0.55) * 80;
    return (
      <Face worry flake={clamp(f, [0, 50], [0.8, 1.35])}>
        <Tissue x={560 + x} y={520} />
        <path d="M 430 700 H 700 M 430 700 l 36 -28 M 430 700 l 36 28 M 700 700 l -36 -28 M 700 700 l -36 28" stroke={RED} strokeWidth="18" fill="none" strokeLinecap="round" />
        <Mark x={150} y={170} at={8} />
      </Face>
    );
  }
  if (kind === "cream") {
    const dots = [[248, 490], [552, 490], [305, 646], [500, 646]];
    const i = Math.min(3, Math.floor(Math.max(0, f - c[1]) / 16));
    const d = tap(f, 16);
    return (
      <Face flake={0.8}>
        {dots.map(([a, b], k) => (f >= c[1] + k * 16 + 6 ? (
          <g key={k}><circle cx={a} cy={b} r="24" fill="#fff" stroke="#9FC9E8" strokeWidth="6" /><circle cx={a - 7} cy={b - 7} r="6" fill="#DDF0FF" /></g>
        ) : null))}
        <Finger x={dots[i][0] + 34 + d * 30} y={dots[i][1] + 30 + d * 30} />
        <g transform="translate(105,725)">
          <rect x="-90" y="-30" width="180" height="100" rx="26" fill="#BFE6FF" stroke={INK} strokeWidth="8" />
          <rect x="-98" y="-76" width="196" height="52" rx="18" fill="#fff" stroke={INK} strokeWidth="8" />
        </g>
      </Face>
    );
  }
  if (kind === "cushion") {
    const go = f >= c[1];
    const d = tap(f, 18);
    const side = Math.floor(f / 36) % 2;
    const x = side ? 545 : 258;
    const ring = clamp(f, [0, Math.max(1, c[1])], [0, 1]);
    return (
      <Face flake={clamp(f, [c[1], c[2] + 20], [0.75, 0])}>
        {go ? (
          <>
            <Ripple x={x} y={510} f={f} />
            <Cushion x={x + (side ? 1 : -1) * d * 80} y={520 + d * 20} s={0.9} />
          </>
        ) : (
          <g transform="translate(660,170)">
            <circle r="105" fill="#fff" stroke={INK} strokeWidth="9" />
            <circle r="72" fill="none" stroke="#3AA6E8" strokeWidth="34" strokeDasharray={452} strokeDashoffset={452 * (1 - ring)} transform="rotate(-90)" />
            <text textAnchor="middle" y="18" fontSize="52" fill={INK} fontFamily={FONT_CAP}>잠깐</text>
          </g>
        )}
        {f >= c[2] + 14 ? <Mark x={660} y={170} ok at={c[2] + 14} /> : null}
      </Face>
    );
  }
  if (kind === "layers") {
    const second = c[1];
    return (
      <svg viewBox="0 0 800 840" width="900" height="945">
        <g transform={`translate(205,420) scale(${clamp(f, [0, 8], [0.7, 1])})`}>
          <rect x="-180" y="-330" width="360" height="660" rx="48" fill="#fff" stroke={INK} strokeWidth="8" />
          <path d="M -140 120 Q -150 -60 -60 -80 Q -40 -190 50 -140 Q 150 -120 130 -10 Q 175 90 100 130 Z" fill="#E7A688" stroke={INK} strokeWidth="7" />
          <text textAnchor="middle" y="250" fontSize="62" fill={INK} fontFamily={FONT_CAP}>한 번에 많이</text>
        </g>
        <g transform="translate(595,420)" opacity={clamp(f, [second - 4, second + 6], [0.25, 1])}>
          <rect x="-180" y="-330" width="360" height="660" rx="48" fill="#fff" stroke={INK} strokeWidth="8" />
          {[0, 1, 2].map((k) => (
            <rect key={k} x="-140" y={80 - k * 80} width={280 * clamp(f, [second + k * 12, second + k * 12 + 10], [0, 1])} height="48" rx="24" fill="#F6C3A6" stroke={INK} strokeWidth="6" />
          ))}
          <text textAnchor="middle" y="250" fontSize="62" fill={INK} fontFamily={FONT_CAP}>얇게 여러 번</text>
        </g>
        <Mark x={205} y={130} at={14} s={0.9} />
        <Mark x={595} y={130} ok at={second + 14} s={0.9} />
      </svg>
    );
  }
  if (kind === "summary") {
    const rows = ["티슈로 꾹", "크림 소량", "쿠션 얇게"];
    return (
      <svg viewBox="0 0 800 840" width="900" height="945">
        {rows.map((r, k) => {
          const at = 6 + k * 14;
          const x = clamp(f, [at, at + 10], [900, 0]);
          return (
            <g key={r} transform={`translate(${x},${150 + k * 250})`}>
              <rect x="40" y="-95" width="720" height="190" rx="95" fill="#fff" stroke={INK} strokeWidth="9" />
              <circle cx="150" r="68" fill={RED} />
              <text x="150" y="33" textAnchor="middle" fontSize="100" fill="#fff" fontFamily={FONT_HEAD}>{k + 1}</text>
              <text x="465" y="34" textAnchor="middle" fontSize="96" fill={INK} fontFamily={FONT_HEAD}>{r}</text>
            </g>
          );
        })}
      </svg>
    );
  }
  const bounce = Math.abs(Math.sin(f * 0.2)) * 36;
  return (
    <svg viewBox="0 0 800 840" width="900" height="945">
      <circle cx="400" cy="400" r={300 + Math.sin(f * 0.15) * 14} fill="#fff" opacity="0.55" />
      <path d={`M 260 ${170 - bounce} H 540 Q 568 ${170 - bounce} 568 ${200 - bounce} V ${660 - bounce} L 400 ${535 - bounce} L 232 ${660 - bounce} V ${200 - bounce} Q 232 ${170 - bounce} 260 ${170 - bounce} Z`} fill={YELLOW} stroke={INK} strokeWidth="14" strokeLinejoin="round" />
      <text x="400" y={400 - bounce} textAnchor="middle" fontSize="130" fill={INK} fontFamily={FONT_HEAD}>저장</text>
      <text x="400" y="780" textAnchor="middle" fontSize="76" fill={INK} fontFamily={FONT_CAP}>티슈 → 크림 → 쿠션</text>
    </svg>
  );
};

const BG: Record<string, [string, string]> = {
  hook: ["#FF8F7A", "#FFD3C2"], stack: ["#F2706F", "#FFC4BC"], tissue: ["#6FBDE8", "#D5F0FF"],
  rub: ["#F2706F", "#FFC4BC"], cream: ["#5FCBB0", "#D3F6EC"], cushion: ["#A58BEA", "#E7DCFF"],
  layers: ["#FFA24F", "#FFE1BF"], summary: ["#FF7FA2", "#FFD6E1"], save: ["#6FBDE8", "#D5F0FF"],
};

const outline = (w: number): React.CSSProperties => ({ WebkitTextStroke: `${w}px ${INK}`, paintOrder: "stroke fill" });

const Title: React.FC<{ s: MScene }> = ({ s }) => {
  const f = useCurrentFrame();
  // 첫 장면은 첫 프레임(썸네일처럼 보이는 화면)부터 제목이 보이게 한다
  const k = s.type === "hook" ? 1 + 0.12 * Math.exp(-f / 5) : spring({ frame: f, fps: 30, config: { damping: 11, stiffness: 190 } });
  const line = clamp(f, [4, 16], [0, 100]);
  return (
    <div style={{ position: "absolute", top: 120, left: 0, right: 0, textAlign: "center", fontFamily: FONT_HEAD, lineHeight: 1.12, scale: k }}>
      {s.step ? (
        <div style={{ position: "absolute", left: 52, top: 30, width: 150, height: 150, borderRadius: 75, background: RED, border: "10px solid #fff", color: "#fff", fontSize: 104, display: "flex", alignItems: "center", justifyContent: "center" }}>{s.step}</div>
      ) : null}
      <div style={{ fontSize: 124, color: "#fff", ...outline(22) }}>{s.title[0]}</div>
      <div style={{ display: "inline-block" }}>
        <div style={{ fontSize: 156, color: YELLOW, ...outline(24) }}>{s.title[1]}</div>
        <div style={{ height: 22, width: `${line}%`, margin: "0 auto", background: RED, borderRadius: 11, border: "5px solid #fff" }} />
      </div>
    </div>
  );
};

const Mascot: React.FC<{ s: MScene; start: number; dur: number }> = ({ s, start, dur }) => {
  const f = useCurrentFrame();
  const raw = (ff: number, D: number) => (isMotion(s.move) ? MOTIONS[s.move].fn(ff, D) : MOVES[s.move](ff, D));
  const p = naturalize(raw)(f, dur);
  const pose = { ...p, x: p.x * 0.25, y: p.y * 0.4, sink: 0 };
  const common = { gesture: s.gesture, offset: start, mood: s.mood, pose };
  const pop = spring({ frame: f - 6, fps: 30, config: { damping: 11 } });
  return (
    <>
      <div style={{ position: "absolute", left: 30, top: 1475, width: 560, height: 597, scale: 0.55, transformOrigin: "0 0" }}>
        {s.audio ? <CharacterTalking src={s.audio} {...common} /> : <CharacterSynthetic totalFrames={dur} {...common} />}
      </div>
      <div style={{ position: "absolute", left: 385, top: 1615, scale: pop, transformOrigin: "0 50%", background: "#fff", border: `7px solid ${INK}`, borderRadius: 50, padding: "20px 42px", fontFamily: FONT_CAP, fontSize: 60, color: INK }}>
        <div style={{ position: "absolute", left: -20, top: 40, width: 32, height: 32, background: "#fff", borderLeft: `7px solid ${INK}`, borderBottom: `7px solid ${INK}`, rotate: "45deg" }} />
        {s.bubble}
      </div>
    </>
  );
};

export const MakeupFix: React.FC<MProps> = ({ scenes }) => {
  const total = scenes.reduce((a, s) => a + Math.round(secs(s) * 30), 0);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  let from = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#fff" }}>
      {scenes.map((s, i) => {
        const dur = Math.round(secs(s) * fps);
        const start = from;
        from += dur;
        const c = (s.capStarts ?? s.caps.map((_, k) => (k * secs(s)) / s.caps.length)).map((t) => Math.round(t * fps));
        const beats: Beat[] = s.caps.map((text, k) => ({ text, from: c[k], to: k + 1 < c.length ? c[k + 1] : dur }));
        const [a, b] = BG[s.art];
        return (
          <Sequence key={i} from={start} durationInFrames={dur} layout="none">
            <AbsoluteFill style={{ background: `linear-gradient(180deg, ${a} 0%, ${b} 70%, ${b} 100%)` }} />
            <BeatPunch beats={beats}>
              <div style={{ position: "absolute", top: 505, left: 0, right: 0, height: 820, display: "flex", justifyContent: "center", alignItems: "center", scale: 0.86 }}>
                <Art kind={s.art} c={c} />
              </div>
            </BeatPunch>
            <Title s={s} />
            <BeatCaptions beats={beats} top={1338} size={78} />
            <Mascot s={s} start={start} dur={dur} />
            <BeatSfx beats={beats} />
            {s.audio ? <Audio src={staticFile(s.audio)} /> : null}
          </Sequence>
        );
      })}
      <div style={{ position: "absolute", top: 36, left: 50, right: 50, height: 16, borderRadius: 8, background: "rgba(255,255,255,0.5)" }}>
        <div style={{ height: "100%", width: `${(frame / total) * 100}%`, borderRadius: 8, background: "#fff" }} />
      </div>
    </AbsoluteFill>
  );
};
