// 레티놀 vs 레티날 2부작 썸네일(1080x1920)
import { AbsoluteFill } from "remotion";
import { CharacterSynthetic, Mood } from "./Character";
import { FONT_HEAD } from "./fonts";

const INK = "#1B1416";
const line = (size: number, color: string): React.CSSProperties => ({ fontSize: size, color, lineHeight: 1.15, WebkitTextStroke: `22px ${INK}`, paintOrder: "stroke fill" });
const Bottle: React.FC<{ t: string; c: string; left: number }> = ({ t, c, left }) => (
  <svg width="290" height="487" viewBox="0 0 250 420" style={{ position: "absolute", left, top: 1090 }}>
    <rect x="95" y="8" width="60" height="80" rx="28" fill="#fff" stroke={INK} strokeWidth="8" />
    <rect x="75" y="80" width="100" height="55" rx="10" fill="#B9C0CC" stroke={INK} strokeWidth="8" />
    <rect x="18" y="128" width="214" height="280" rx="42" fill={c} stroke={INK} strokeWidth="9" />
    <rect x="30" y="215" width="190" height="100" rx="14" fill="#fff" />
    <text x="125" y="285" textAnchor="middle" fontFamily={FONT_HEAD} fontSize="62" fill={INK}>{t}</text>
  </svg>
);

export const RetinalThumb: React.FC<{ part: number }> = ({ part }) => {
  const one = part === 1;
  const mood: Mood = one ? "sad" : "shine";
  return (
    <AbsoluteFill style={{ background: one ? "linear-gradient(#FFF1A8, #FFC83D)" : "linear-gradient(#FFD9CC, #FF8A65)", fontFamily: FONT_HEAD, textAlign: "center" }}>
      <div style={{ position: "absolute", top: 250, left: 0, right: 0 }}>
        <div style={line(112, "#fff")}>레티놀 vs 레티날</div>
        <div style={line(one ? 190 : 170, "#FFE14D")}>{one ? "2번 vs 1번" : "자극은 어느 쪽?"}</div>
        <div style={line(96, "#fff")}>{one ? "글자 하나의 차이" : "125명 시험 결과"}</div>
      </div>
      <div style={{ position: "absolute", left: 260, top: 880, width: 560, height: 597, scale: 1.3, transformOrigin: "50% 100%" }}>
        <CharacterSynthetic totalFrames={90} gesture="both" offset={0} mood={mood} />
      </div>
      <Bottle t="레티놀" c="#FFC85C" left={30} />
      <Bottle t="레티날" c="#FF9F6B" left={760} />
      <div style={{ position: "absolute", top: 90, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ background: "#E5322D", color: "#fff", border: "9px solid #fff", borderRadius: 70, padding: "6px 70px", fontSize: 90 }}>{part}편</div>
      </div>
    </AbsoluteFill>
  );
};
