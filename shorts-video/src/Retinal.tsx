// 레티놀 vs 레티날 2부작. 실사·AI 그림 없이 노랑이와 코드로 그린 일러스트만 쓴다.
import { Audio } from "@remotion/media";
import { AbsoluteFill, Img, Sequence, spring, staticFile, useCurrentFrame } from "remotion";
import { Beat, BeatCaptions, BeatPunch, BeatSfx } from "./Beats";
import { CharacterSynthetic, CharacterTalking, Gesture, Mood } from "./Character";
import { MOVES, MoveName, naturalize } from "./choreo";
import { FONT_CAP, FONT_HEAD } from "./fonts";
import { MOTIONS, MotionName, isMotion } from "./motions";

export type RScene = { art: string; voice: string; caps: string[]; title: string[]; bubble: string; image?: string; chip?: string; num?: string; mood: Mood; move: MoveName | MotionName; gesture: Gesture; seconds?: number; audio?: string; capStarts?: number[] };
export type RProps = { part: number; series?: string; scenes: RScene[] };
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
const Big: React.FC<{ at: number; top: number; t: string; size?: number; color?: string; left?: number; w?: number }> = ({ at, top, t, size = 200, color = "#E5322D", left = 0, w = W }) => (
  <Pop at={at} style={{ left, top, width: w, textAlign: "center" }}><div style={{ fontFamily: FONT_HEAD, fontSize: size, lineHeight: 1.1, color, WebkitTextStroke: "14px #fff", paintOrder: "stroke fill" }}>{t}</div></Pop>
);
const Card: React.FC<{ at: number; left: number; top: number; w: number; num: string; label: string; bg?: string }> = ({ at, left, top, w, num, label, bg = "#fff" }) => {
  const f = useCurrentFrame();
  const k = spring({ frame: f - at, fps: 30, config: { damping: 9, stiffness: 170 } });
  const on = f >= at;
  return (
    <div style={{ position: "absolute", left, top, width: w, opacity: on ? 1 : 0.28, scale: on ? 0.85 + 0.15 * k : 0.85 }}>
      <div style={{ background: bg, border: `7px solid ${on ? "#E5322D" : INK}`, borderRadius: 40, padding: "14px 0 18px", textAlign: "center", color: INK }}>
        <div style={{ fontFamily: FONT_HEAD, fontSize: 112, lineHeight: 1.1 }}>{num}</div>
        <div style={{ fontFamily: FONT_CAP, fontSize: 44 }}>{label}</div>
      </div>
    </div>
  );
};
const Source: React.FC<{ t: string }> = ({ t }) => <div style={{ position: "absolute", left: 0, bottom: 0, width: W, padding: "6px 0", background: "#fff", textAlign: "center", fontFamily: FONT_CAP, fontSize: 32, color: INK, zIndex: 5 }}>{t}</div>;

const WarnTitle: React.FC<{ at: number }> = ({ at }) => (useCurrentFrame() < at ? <Big at={0} top={30} t="잠깐!" size={150} /> : <Big at={at} top={30} t="직접 비교 ✕" size={150} />);

const Art: React.FC<{ s: RScene; c: number[]; start: number; dur: number }> = ({ s, c, start, dur }) => {
  const at = (i: number) => c[Math.min(i, c.length - 1)];
  const bg = (a: string, b: string) => ({ width: W, height: H, position: "relative" as const, overflow: "hidden", background: `linear-gradient(${a}, ${b})` });
  const m = (left: number, top: number, scale: number) => <Mascot s={s} start={start} dur={dur} box={{ left, top, scale }} />;
  const bottles = (<>
    <Pop at={0} style={{ left: 35, top: 430 }}><Bottle t="레티놀" c="#FFC85C" /></Pop>
    <Pop at={4} style={{ left: 795, top: 430 }}><Bottle t="레티날" c="#FF9F6B" /></Pop>
  </>);
  if (s.art === "pic" && s.image) return (<div style={bg("#FFF6C9", "#FFD84D")}>
    <Img src={staticFile(s.image)} style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover", filter: "blur(28px) brightness(0.8)", transform: "scale(1.2)" }} />
    <Pop at={0} style={{ left: 0, top: 30 }}><Img src={staticFile(s.image)} style={{ width: W, borderTop: "6px solid #fff", borderBottom: "6px solid #fff", display: "block" }} /></Pop>
    {s.num ? <Pop at={0} style={{ left: 28, top: 52 }}><div style={{ width: 96, height: 96, borderRadius: 48, background: "#E5322D", border: "6px solid #fff", color: "#fff", fontFamily: FONT_HEAD, fontSize: 64, display: "flex", alignItems: "center", justifyContent: "center" }}>{s.num}</div></Pop> : null}
    {s.chip ? <Pop at={at(1)} style={{ left: 30, top: 730 }}><Chip t={s.chip} bg="#FFE14D" w={640} size={62} /></Pop> : null}
    {m(640, 300, 0.62)}</div>);
  if (s.art === "hook") return (<div style={bg("#FFF6C9", "#FFD84D")}>{m(260, 330, 0.8)}{bottles}
    <Big at={0} top={30} t="2번 vs 1번" size={180} />
    <Pop at={at(1)} style={{ left: 190, top: 230 }}><Chip t="놀 vs 날, 한 글자" bg="#fff" w={700} /></Pop>
    <Pop at={at(2)} style={{ left: 190, top: 230 }}><Chip t="피부에서 거치는 단계" bg="#FFE14D" w={700} /></Pop></div>);
  if (s.art === "steps") return (<div style={bg("#EAF4FF", "#FFEFF4")}>
    <div style={{ position: "absolute", left: 40, top: 50, opacity: 0.25 }}><Chip t="레티놀" bg="#FFC85C" w={380} /></div>
    <div style={{ position: "absolute", left: 40, top: 250, opacity: 0.25 }}><Chip t="레티날" bg="#FF9F6B" w={380} /></div>
    <div style={{ position: "absolute", left: 40, top: 450, opacity: 0.25 }}><Chip t="레티노산" bg="#FFE14D" w={380} /></div>
    <Pop at={at(2)} style={{ left: 40, top: 50 }}><Chip t="레티놀" bg="#FFC85C" w={380} /></Pop>
    <Pop at={at(3)} style={{ left: 40, top: 250 }}><Chip t="레티날" bg="#FF9F6B" w={380} /></Pop>
    <Pop at={at(1)} style={{ left: 40, top: 450 }}><Chip t="레티노산" bg="#FFE14D" w={380} /></Pop>
    <Pop at={at(2)} style={{ left: 190, top: 160 }}><div style={{ fontFamily: FONT_HEAD, fontSize: 64 }}>↓</div></Pop>
    <Pop at={at(3)} style={{ left: 190, top: 360 }}><div style={{ fontFamily: FONT_HEAD, fontSize: 64 }}>↓</div></Pop>
    <Big at={at(2)} left={470} w={570} top={50} t="2번" />
    <Big at={at(3)} left={470} w={570} top={270} t="1번" />
    {m(430, 340, 0.72)}</div>);
  if (s.art === "study1") return (<div style={bg("#FFF3E0", "#FFE0B2")}>
    <Card at={0} left={40} top={30} w={480} num="36명" label="평균 87세 참여" />
    <Card at={at(1)} left={560} top={30} w={480} num="23명" label="끝까지 완료" />
    <Card at={at(2)} left={40} top={265} w={480} num="0.4%" label="레티놀, 팔 안쪽" bg="#FFC85C" />
    <Card at={at(3)} left={560} top={265} w={480} num="24주" label="주 최대 3회" />
    <Pop at={at(5)} style={{ left: 40, top: 510 }}><Chip t="잔주름 감소 ↓" bg="#FFE14D" w={640} /></Pop>
    {m(590, 320, 0.55)}<Source t="출처: Kafi 외, 2007 (연구 소개 기사)" /></div>);
  if (s.art === "cliff") return (<div style={bg("#E4F8DF", "#AEE59F")}>{m(260, 330, 0.8)}{bottles}
    <Big at={at(3)} top={20} t="125명" />
    <Pop at={at(3)} style={{ left: 140, top: 270 }}><Chip t="2편에서 공개 ▶" bg="#FFE14D" w={800} /></Pop></div>);
  if (s.art === "hook2") return (<div style={bg("#FFF6C9", "#FFD84D")}>{m(260, 330, 0.8)}{bottles}
    <Big at={0} top={20} t="125명" />
    <Pop at={at(1)} style={{ left: 90, top: 270 }}><Chip t="주름 개선은 어땠을까?" bg="#FFE14D" w={900} /></Pop>
    <Pop at={at(2)} style={{ left: 90, top: 270 }}><Chip t="지난 1편: 2번 vs 1번" bg="#fff" w={900} /></Pop></div>);
  if (s.art === "study2") return (<div style={bg("#EAF4FF", "#E9ECFF")}>
    <Card at={at(1)} left={290} top={30} w={500} num="125명" label="리뷰 논문 인용 시험" />
    <Card at={at(2)} left={30} top={280} w={460} num="0.05%" label="레티날" bg="#FF9F6B" />
    <Big at={at(3)} left={480} w={120} top={320} t="vs" size={80} />
    <Card at={at(3)} left={590} top={280} w={460} num="0.05%" label="레티노산(처방 성분)" bg="#FFE14D" />
    {m(260, 270, 0.6)}<Source t="출처: Creidi 외, 1998 (2006 리뷰 논문 인용)" /></div>);
  if (s.art === "result") return (<div style={bg("#FFF3F8", "#FFE3EC")}>
    <Card at={0} left={40} top={50} w={1000} num="주름·거칠기" label="개선 정도: 레티날 ≒ 레티노산" />
    <Card at={at(2)} left={40} top={310} w={1000} num="자극 ↓" label="레티날이 레티노산보다 덜함" bg="#FFE14D" />
    {m(260, 300, 0.55)}<Source t="출처: Creidi 외, 1998 (2006 리뷰 논문 인용)" /></div>);
  if (s.art === "warn") return (<div style={bg("#F2F2F7", "#D9DCEB")}>{m(260, 330, 0.8)}{bottles}
    <WarnTitle at={at(1)} />
    <Pop at={at(2)} style={{ left: 140, top: 260 }}><Chip t="레티날 vs 레티놀" bg="#fff" w={800} /></Pop></div>);
  return (<div style={bg("#E4F8DF", "#AEE59F")}>{m(260, 330, 0.8)}{bottles}
    <Pop at={at(1)} style={{ left: 140, top: 50 }}><Chip t="✔ 성분 이름" bg="#fff" w={800} size={80} /></Pop>
    <Pop at={at(2)} style={{ left: 140, top: 220 }}><Chip t="✔ 함량(%)" bg="#FFE14D" w={800} size={80} /></Pop></div>);
};

export const Retinal: React.FC<RProps> = ({ part, series, scenes }) => {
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
            <div style={{ position: "absolute", top: 190, width: W, textAlign: "center", fontFamily: FONT_HEAD, lineHeight: 1.2 }}>
              <div style={{ fontSize: 100, color: "#fff" }}>{s.title[0]}</div>
              <div style={{ fontSize: 112, color: "#FFE14D" }}>{s.title[1]}</div>
            </div>
            <BeatPunch beats={beats}>
              <div style={{ position: "absolute", top: 470, width: W, height: H, borderTop: "8px solid #fff", borderBottom: "8px solid #fff" }}><Art s={s} c={c} start={start} dur={dur} /></div>
            </BeatPunch>
            <BeatCaptions beats={beats} top={1430} size={70} box />
            <BeatSfx beats={beats} />

            {s.audio ? <Audio src={staticFile(s.audio)} /> : null}
          </Sequence>
        );
      })}
      <div style={{ position: "absolute", top: 74, left: 40, right: 40, display: "flex", justifyContent: "center", alignItems: "center", gap: 18, fontFamily: FONT_HEAD }}>
        <div style={{ background: "#fff", color: INK, borderRadius: 40, padding: "10px 30px", fontSize: 46 }}>{series ?? "레티놀 vs 레티날 차이"}</div>
        <div style={{ background: "#E5322D", color: "#fff", border: "6px solid #fff", borderRadius: 40, padding: "6px 34px", fontSize: 54 }}>{part}편</div>
      </div>
      <div style={{ position: "absolute", top: 36, left: 50, height: 16, borderRadius: 8, background: "#fff", width: (frame / total) * 980 }} />
    </AbsoluteFill>
  );
};
