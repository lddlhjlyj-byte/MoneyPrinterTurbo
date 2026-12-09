// 오후 수정 화장 쇼츠. 장면은 사용자가 준 실사 사진(public/photos_makeup)을 확대·이동해 만든다.
import { Audio } from "@remotion/media";
import { AbsoluteFill, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Beat, BeatCaptions, BeatPunch, BeatSfx } from "./Beats";
import { CharacterSynthetic, CharacterTalking, Gesture, Mood } from "./Character";
import { MOVES, MoveName, naturalize } from "./choreo";
import { FONT_CAP, FONT_HEAD } from "./fonts";
import { MOTIONS, MotionName, isMotion } from "./motions";
import { AiLabel, SubscribeArt } from "./Subscribe";

export type MScene = {
  type: string; voice: string; caps: string[]; title: string[]; bubble: string; art: string;
  mood: Mood; move: MoveName | MotionName; gesture: Gesture; step: number;
  seconds?: number; audio?: string; capStarts?: number[];
  // 자동 제작(PhotoShort)용: 장면 사진 경로(public 기준), 목록 장면의 줄
  image?: string; mark?: "ok" | "no"; rows?: { image: string; label: string }[];
};
// variant: 'youtube' = 실사 AI 사진 없이 노랑이 애니메이션만(만화 화면). 없으면 틱톡용 사진 화면
export type MProps = { scenes: MScene[]; variant?: "youtube" | "tiktok"; synthetic?: boolean };

const INK = "#1B1416";
const RED = "#E5322D";
const YELLOW = "#FFE14D";
const secs = (s: MScene) => s.seconds ?? 3;

export const calcMakeup = ({ props }: { props: MProps }) => ({
  durationInFrames: Math.max(1, props.scenes.reduce((a, s) => a + Math.round(secs(s) * 30), 0)),
});

const clamp = (f: number, a: number[], b: number[]) =>
  interpolate(f, a, b, { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
// 0→1→0 을 period 프레임마다 반복(두드리기)
const tap = (f: number, period: number) => Math.max(0, Math.sin(((f % period) / period) * Math.PI * 2));

/* ───────── 실사 사진(사용자 제공). 좌표는 사진 원본 픽셀 ───────── */
const BOX_W = 1080;
const BOX_H = 880;
const PHOTOS = {
  worry: { w: 2040, h: 884 }, tissue: { w: 2040, h: 884 }, cream: { w: 2040, h: 860 }, cushion: { w: 2040, h: 860 },
} as const;
type PName = keyof typeof PHOTOS;
type View = { x: number; y: number; z: number }; // 화면 가운데에 둘 점과 확대 배율
type Pt = (x: number, y: number) => [number, number];

const Photo: React.FC<{ name: PName; v: View; h?: number; children?: (pt: Pt) => React.ReactNode }> = ({ name, v, h = BOX_H, children }) => {
  const { w: iw, h: ih } = PHOTOS[name];
  const k = Math.max(h / ih, BOX_W / iw) * v.z;
  const left = Math.min(0, Math.max(BOX_W - iw * k, BOX_W / 2 - v.x * k));
  const top = Math.min(0, Math.max(h - ih * k, h / 2 - v.y * k));
  const pt: Pt = (x, y) => [left + x * k, top + y * k];
  return (
    <div style={{ position: "relative", width: BOX_W, height: h, overflow: "hidden" }}>
      <Img src={staticFile(`photos_makeup/${name}.jpg`)} style={{ position: "absolute", left, top, width: iw * k, height: ih * k, maxWidth: "none" }} />
      {children ? <svg width={BOX_W} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>{children(pt)}</svg> : null}
    </div>
  );
};

const mix = (a: View, b: View, t: number): View => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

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
const Spot: React.FC<{ p: [number, number]; r: number }> = ({ p, r }) => {
  const f = useCurrentFrame();
  const rr = r * (1 + 0.07 * Math.sin(f * 0.4));
  return (
    <g>
      <circle cx={p[0]} cy={p[1]} r={rr} fill="none" stroke="#fff" strokeWidth="18" />
      <circle cx={p[0]} cy={p[1]} r={rr} fill="none" stroke={RED} strokeWidth="9" strokeDasharray="34 18" strokeDashoffset={-f * 3} />
    </g>
  );
};
const Ripple: React.FC<{ p: [number, number] }> = ({ p }) => {
  const f = useCurrentFrame();
  const u = (f % 18) / 18;
  return <circle cx={p[0]} cy={p[1]} r={80 + u * 130} fill="none" stroke="#fff" strokeWidth={20 * (1 - u)} opacity={1 - u} />;
};
const Chip: React.FC<{ x: number; y: number; text: string; bg: string; w?: number; o?: number }> = ({ x, y, text, bg, w = 220, o = 1 }) => (
  <g transform={`translate(${x},${y})`} opacity={o}>
    <rect x={-w / 2} y="-55" width={w} height="110" rx="55" fill={bg} stroke={INK} strokeWidth="7" />
    <text textAnchor="middle" y="24" fontSize="66" fill={INK} fontFamily={FONT_CAP}>{text}</text>
  </g>
);

/* ───────── 장면 화면. c = 자막 줄이 시작되는 프레임 ───────── */
const Art: React.FC<{ kind: string; c: number[]; dur: number }> = ({ kind, c, dur }) => {
  const f = useCurrentFrame();
  const slow = clamp(f, [0, dur], [0, 0.07]); // 천천히 다가가기
  if (kind === "hook") {
    const t = clamp(f, [c[2] - 4, c[2] + 6], [0, 1]);
    const v = mix({ x: 1150, y: 442, z: 1 + slow }, { x: 1010, y: 540, z: 1.4 + slow }, t);
    return (
      <Photo name="worry" v={v}>
        {(pt) => (
          <>
            <Chip x={150} y={90} text={f >= c[1] ? "오후" : "아침"} bg={f >= c[1] ? "#FFB45C" : "#FFF3A6"} />
            {f >= c[2] ? <><Spot p={pt(975, 525)} r={125} /><Spot p={pt(1195, 620)} r={70} /></> : null}
          </>
        )}
      </Photo>
    );
  }
  if (kind === "stack") {
    return (
      <Photo name="cushion" v={{ x: 920, y: 450, z: 1.25 + slow }}>
        {(pt) => (<><Spot p={pt(835, 470)} r={140} /><Mark x={900} y={150} at={c[1]} /></>)}
      </Photo>
    );
  }
  if (kind === "tissue") {
    return (
      <Photo name="tissue" v={{ x: 1040, y: 470, z: 1 + slow * 2 }}>
        {() => <g transform={`translate(900,150) scale(${1 + 0.12 * tap(f, 30)})`}><Chip x={0} y={0} text="꾹!" bg="#fff" /></g>}
      </Photo>
    );
  }
  if (kind === "rub") {
    const dx = Math.sin(f * 0.55) * 60;
    return (
      <Photo name="worry" v={{ x: 990, y: 550, z: 1.6 + slow }}>
        {(pt) => {
          const [x, y] = pt(960, 530);
          return (
            <>
              <g transform={`translate(${x + dx},${y})`}>
                {["#fff", RED].map((col, i) => (
                  <path key={col} d="M -200 0 H 200 M -200 0 l 60 -50 M -200 0 l 60 50 M 200 0 l -60 -50 M 200 0 l -60 50" stroke={col} strokeWidth={i ? 20 : 38} fill="none" strokeLinecap="round" />
                ))}
              </g>
              <Mark x={900} y={150} at={8} />
            </>
          );
        }}
      </Photo>
    );
  }
  if (kind === "cream") {
    const t = clamp(f, [c[1] - 4, c[1] + 8], [0, 1]);
    const v = mix({ x: 1050, y: 430, z: 1 + slow }, { x: 960, y: 460, z: 1.4 + slow }, t);
    return (
      <Photo name="cream" v={v}>
        {(pt) => (f >= c[1] ? <><Spot p={pt(865, 462)} r={100} /><Spot p={pt(1025, 460)} r={62} /></> : null)}
      </Photo>
    );
  }
  if (kind === "cushion") {
    const t = clamp(f, [c[1] - 4, c[1] + 8], [0, 1]);
    const v = mix({ x: 1100, y: 430, z: 1 }, { x: 940, y: 450, z: 1.3 + slow }, t);
    const ring = clamp(f, [0, Math.max(1, c[1])], [0, 1]);
    return (
      <Photo name="cushion" v={v}>
        {(pt) => (
          <>
            {f < c[1] ? (
              <g transform="translate(900,170)">
                <circle r="115" fill="#fff" stroke={INK} strokeWidth="9" />
                <circle r="80" fill="none" stroke="#3AA6E8" strokeWidth="34" strokeDasharray={503} strokeDashoffset={503 * (1 - ring)} transform="rotate(-90)" />
                <text textAnchor="middle" y="20" fontSize="56" fill={INK} fontFamily={FONT_CAP}>잠깐</text>
              </g>
            ) : <Ripple p={pt(835, 470)} />}
            <Mark x={900} y={170} ok at={c[2] + 8} />
          </>
        )}
      </Photo>
    );
  }
  if (kind === "layers") {
    const second = c[1];
    return (
      <Photo name="cushion" v={{ x: 900, y: 470, z: 1.55 + slow }}>
        {(pt) => (
          <>
            {f >= second ? <Ripple p={pt(835, 470)} /> : null}
            <Chip x={285} y={780} w={470} text="한 번에 많이" bg="#fff" />
            <Mark x={285} y={630} at={10} s={0.8} />
            <Chip x={795} y={780} w={470} text="얇게 여러 번" bg={YELLOW} o={f >= second ? 1 : 0.35} />
            <Mark x={795} y={630} ok at={second + 8} s={0.8} />
          </>
        )}
      </Photo>
    );
  }
  if (kind === "summary") {
    const rows: [PName, View, string][] = [
      ["tissue", { x: 740, y: 425, z: 1.35 }, "티슈로 꾹"],
      ["cream", { x: 620, y: 440, z: 1.35 }, "크림 소량"],
      ["cushion", { x: 700, y: 430, z: 1.35 }, "쿠션 얇게"],
    ];
    return (
      <div style={{ width: BOX_W, height: BOX_H, display: "flex", flexDirection: "column", gap: 10, background: "#fff" }}>
        {rows.map(([name, v, label], k) => {
          const at = 4 + k * 12;
          return (
            <div key={name} style={{ translate: `${clamp(f, [at, at + 9], [BOX_W, 0])}px 0px` }}>
              <Photo name={name} v={v} h={(BOX_H - 20) / 3}>
                {() => (
                  <g transform="translate(40,143)">
                    <rect x="0" y="-70" width="500" height="140" rx="70" fill="#fff" stroke={INK} strokeWidth="7" />
                    <circle cx="72" r="52" fill={RED} />
                    <text x="72" y="27" textAnchor="middle" fontSize="80" fill="#fff" fontFamily={FONT_HEAD}>{k + 1}</text>
                    <text x="300" y="27" textAnchor="middle" fontSize="76" fill={INK} fontFamily={FONT_HEAD}>{label}</text>
                  </g>
                )}
              </Photo>
            </div>
          );
        })}
      </div>
    );
  }
  const bounce = Math.abs(Math.sin(f * 0.2)) * 28;
  return (
    <Photo name="cushion" v={{ x: 1120, y: 430, z: 1 + slow }}>
      {() => (
        <g transform={`translate(915,${50 - bounce + 28})`}>
          <path d="M -105 0 H 105 Q 125 0 125 20 V 290 L 0 205 L -125 290 V 20 Q -125 0 -105 0 Z" fill={YELLOW} stroke={INK} strokeWidth="10" strokeLinejoin="round" />
          <text x="0" y="130" textAnchor="middle" fontSize="90" fill={INK} fontFamily={FONT_HEAD}>저장</text>
        </g>
      )}
    </Photo>
  );
};

/* ───────── 자동 제작용 일반 장면: 장면마다 사진 1장 ───────── */
const Still: React.FC<{ src: string; scale?: number; shift?: number; h?: number }> = ({ src, scale = 1, shift = 0, h = BOX_H }) => (
  <div style={{ width: BOX_W, height: h, overflow: "hidden" }}>
    <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", scale, translate: `${shift}px 0px` }} />
  </div>
);

const GenericArt: React.FC<{ s: MScene; c: number[]; dur: number; n: number }> = ({ s, c, dur, n }) => {
  const f = useCurrentFrame();
  const zoomIn = n % 2 === 0;
  const t = clamp(f, [0, dur], [0, 1]);
  const punch = c[1] !== undefined && f >= c[1] ? 0.06 : 0;
  const scale = (zoomIn ? 1.04 + 0.1 * t : 1.14 - 0.1 * t) + punch;
  if (s.art === "list" && s.rows?.length) {
    const h = (BOX_H - 10 * (s.rows.length - 1)) / s.rows.length;
    return (
      <div style={{ width: BOX_W, height: BOX_H, display: "flex", flexDirection: "column", gap: 10, background: "#fff" }}>
        {s.rows.map((r, k) => {
          const at = 4 + k * 12;
          return (
            <div key={k} style={{ position: "relative", translate: `${clamp(f, [at, at + 9], [BOX_W, 0])}px 0px` }}>
              <Still src={r.image} h={h} />
              <div style={{ position: "absolute", left: 40, top: h / 2 - 65, display: "flex", alignItems: "center", gap: 24, background: "#fff", border: `7px solid ${INK}`, borderRadius: 70, padding: "8px 44px 8px 14px", fontFamily: FONT_HEAD, fontSize: 70, color: INK }}>
                <span style={{ width: 96, height: 96, borderRadius: 48, background: RED, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>{k + 1}</span>
                {r.label}
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  const bounce = Math.abs(Math.sin(f * 0.2)) * 28;
  return (
    <div style={{ position: "relative", width: BOX_W, height: BOX_H }}>
      <Still src={s.image!} scale={scale} shift={zoomIn ? 0 : 20 - 40 * t} />
      <svg width={BOX_W} height={BOX_H} style={{ position: "absolute", inset: 0 }}>
        {s.mark ? <Mark x={900} y={170} ok={s.mark === "ok"} at={c[1] ?? 12} /> : null}
        {s.art === "save" ? (
          <g transform={`translate(915,${78 - bounce})`}>
            <path d="M -105 0 H 105 Q 125 0 125 20 V 290 L 0 205 L -125 290 V 20 Q -125 0 -105 0 Z" fill={YELLOW} stroke={INK} strokeWidth="10" strokeLinejoin="round" />
            <text x="0" y="130" textAnchor="middle" fontSize="90" fill={INK} fontFamily={FONT_HEAD}>저장</text>
          </g>
        ) : null}
      </svg>
    </div>
  );
};

/* ───────── 유튜브용: 사진 없이 큰 노랑이가 연기하는 만화 화면 ───────── */
const TOONS = [["#FFF3B0", "#FFD84D"], ["#DDF3FF", "#9AD4F5"], ["#FFE3EC", "#FFB3C9"], ["#E4F8DF", "#AEE59F"]];
const ToonArt: React.FC<{ s: MScene; c: number[]; dur: number; start: number; n: number }> = ({ s, c, dur, start, n }) => {
  const f = useCurrentFrame();
  const raw = (ff: number, D: number) => (isMotion(s.move) ? MOTIONS[s.move].fn(ff, D) : MOVES[s.move](ff, D));
  const p = naturalize(raw)(f, dur);
  const common = { gesture: s.gesture, offset: start, mood: s.mood, pose: { ...p, x: p.x * 0.3, y: p.y * 0.35, sink: 0 } };
  const pop = spring({ frame: f - 6, fps: 30, config: { damping: 11 } });
  const [a, b] = TOONS[n % TOONS.length];
  return (
    <div style={{ position: "relative", width: BOX_W, height: BOX_H, overflow: "hidden", background: `linear-gradient(${a}, ${b})` }}>
      <div style={{ position: "absolute", left: 260, top: 230, width: 560, height: 597, scale: 1.02, transformOrigin: "50% 100%" }}>
        {s.audio ? <CharacterTalking src={s.audio} {...common} /> : <CharacterSynthetic totalFrames={dur} {...common} />}
      </div>
      <div style={{ position: "absolute", left: 50, top: 50, scale: pop, transformOrigin: "0 50%", background: "#fff", border: `7px solid ${INK}`, borderRadius: 50, padding: "20px 42px", fontFamily: FONT_CAP, fontSize: 64, color: INK }}>{s.bubble}</div>
      <svg width={BOX_W} height={BOX_H} style={{ position: "absolute", inset: 0 }}>
        {s.mark ? <Mark x={930} y={200} ok={s.mark === "ok"} at={c[1] ?? 12} s={0.85} /> : null}
      </svg>
    </div>
  );
};

// 흐린 배경에 쓸 사진
const BG: Record<string, PName> = {
  hook: "worry", stack: "cushion", tissue: "tissue", rub: "worry", cream: "cream", cushion: "cushion", layers: "cushion", summary: "tissue", save: "cushion",
};

const outline = (w: number): React.CSSProperties => ({ WebkitTextStroke: `${w}px ${INK}`, paintOrder: "stroke fill" });

// 긴 제목은 화면 폭(약 1000px)에 맞게 글자를 줄인다(한글 1칸, 영문·숫자·공백 0.55칸)
const fit = (text: string, base: number) => Math.min(base, Math.floor(1000 / text.split("").reduce((a, ch) => a + (/[가-힣]/.test(ch) ? 1 : 0.55), 0)));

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
      <div style={{ fontSize: fit(s.title[0], 124), color: "#fff", ...outline(22) }}>{s.title[0]}</div>
      <div style={{ display: "inline-block" }}>
        <div style={{ fontSize: fit(s.title[1], 156), color: YELLOW, ...outline(24) }}>{s.title[1]}</div>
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
      <div style={{ position: "absolute", left: 30, top: 1545, width: 560, height: 597, scale: 0.55, transformOrigin: "0 0" }}>
        {s.audio ? <CharacterTalking src={s.audio} {...common} /> : <CharacterSynthetic totalFrames={dur} {...common} />}
      </div>
      <div style={{ position: "absolute", left: 385, top: 1685, scale: pop, transformOrigin: "0 50%", background: "#fff", border: `7px solid ${INK}`, borderRadius: 50, padding: "20px 42px", fontFamily: FONT_CAP, fontSize: 60, color: INK }}>
        <div style={{ position: "absolute", left: -20, top: 40, width: 32, height: 32, background: "#fff", borderLeft: `7px solid ${INK}`, borderBottom: `7px solid ${INK}`, rotate: "45deg" }} />
        {s.bubble}
      </div>
    </>
  );
};

export const MakeupFix: React.FC<MProps> = ({ scenes, variant, synthetic }) => {
  const toon = variant === "youtube";
  const total = scenes.reduce((a, s) => a + Math.round(secs(s) * 30), 0);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  let from = 0;
  let lastPhoto: string | undefined;
  return (
    <AbsoluteFill style={{ backgroundColor: "#fff" }}>
      {scenes.map((s, i) => {
        const dur = Math.round(secs(s) * fps);
        const start = from;
        from += dur;
        const c = (s.capStarts ?? s.caps.map((_, k) => (k * secs(s)) / s.caps.length)).map((t) => Math.round(t * fps));
        const beats: Beat[] = s.caps.map((text, k) => ({ text, from: c[k], to: k + 1 < c.length ? c[k + 1] : dur }));
        // 사진이 없는 장면(구독)은 앞 장면 사진을 흐린 배경으로 쓴다
        const bgSrc = s.image ?? s.rows?.[0]?.image ?? (BG[s.art] ? `photos_makeup/${BG[s.art]}.jpg` : lastPhoto);
        lastPhoto = bgSrc;
        const isSub = s.art === "subscribe";
        return (
          <Sequence key={i} from={start} durationInFrames={dur} layout="none">
            <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#222" }}>
              {toon ? <AbsoluteFill style={{ background: "linear-gradient(#3A3350, #1B1416)" }} /> : bgSrc ? <Img src={staticFile(bgSrc)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "blur(34px) brightness(0.62)", scale: 1.15 }} /> : null}
            </AbsoluteFill>
            <BeatPunch beats={beats}>
              <div style={{ position: "absolute", top: 488, left: 0, width: BOX_W, height: BOX_H, borderTop: "8px solid #fff", borderBottom: "8px solid #fff" }}>
                {isSub ? <SubscribeArt c={c} dur={dur} start={start} mood={s.mood} move={s.move} gesture={s.gesture} audio={s.audio} />
                  : toon ? <ToonArt s={s} c={c} dur={dur} start={start} n={i} />
                  : s.image || s.rows ? <GenericArt s={s} c={c} dur={dur} n={i} />
                  : <Art kind={s.art} c={c} dur={dur} />}
              </div>
            </BeatPunch>
            <Title s={s} />
            <BeatCaptions beats={beats} top={1400} size={76} box />
            {isSub ? (
              <div style={{ position: "absolute", top: 1600, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
                <div style={{ background: "#fff", border: `7px solid ${INK}`, borderRadius: 60, padding: "16px 54px", fontFamily: FONT_HEAD, fontSize: 70, color: INK }}>노랑이 스킨랩</div>
              </div>
            ) : toon ? null : <Mascot s={s} start={start} dur={dur} />}
            <BeatSfx beats={beats} />
            {s.audio ? <Audio src={staticFile(s.audio)} /> : null}
          </Sequence>
        );
      })}
      {toon || synthetic === false ? null : <AiLabel />}
      <div style={{ position: "absolute", top: 36, left: 50, right: 50, height: 16, borderRadius: 8, background: "rgba(255,255,255,0.5)" }}>
        <div style={{ height: "100%", width: `${(frame / total) * 100}%`, borderRadius: 8, background: "#fff" }} />
      </div>
    </AbsoluteFill>
  );
};
