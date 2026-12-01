// 구독 유도 장면과 'AI 이미지' 표시. 모든 사진 쇼츠(MakeupFix·PhotoShort)가 함께 쓴다.
import { interpolate, spring, useCurrentFrame } from "remotion";
import { CharacterSynthetic, CharacterTalking, Gesture, Mood } from "./Character";
import { MOVES, MoveName, naturalize } from "./choreo";
import { FONT_CAP, FONT_HEAD } from "./fonts";
import { MOTIONS, MotionName, isMotion } from "./motions";

const INK = "#1B1416";
const RED = "#E5322D";

// 우측 하단의 작은 표시(노랑이 말풍선 글자 60px의 절반 이하)
export const AiLabel: React.FC = () => (
  <div style={{ position: "absolute", right: 28, bottom: 28, background: "rgba(0,0,0,0.55)", color: "#fff", borderRadius: 10, padding: "5px 12px", fontFamily: FONT_CAP, fontSize: 26, lineHeight: 1.2 }}>
    AI 이미지
  </div>
);

type Props = {
  c: number[]; dur: number; start: number;
  mood: Mood; move: MoveName | MotionName; gesture: Gesture; audio?: string;
};

// c = 자막 줄 시작 프레임. 두 번째 줄(구독을 눌러)에서 버튼이 눌리고, 세 번째·네 번째 줄에서 노랑이가 두 번 자란다.
export const SubscribeArt: React.FC<Props> = ({ c, dur, start, mood, move, gesture, audio }) => {
  const f = useCurrentFrame();
  const press = (c[1] ?? Math.round(dur * 0.3)) + 8;
  const grow1 = spring({ frame: f - (c[2] ?? press + 10), fps: 30, config: { damping: 9, stiffness: 140 } });
  const grow2 = spring({ frame: f - (c[3] ?? press + 30), fps: 30, config: { damping: 9, stiffness: 140 } });
  const size = 0.62 + 0.26 * grow1 + 0.26 * grow2;
  const pressed = f >= press + 6;
  const dip = interpolate(f, [press, press + 6, press + 12], [1, 0.9, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const finger = interpolate(f, [press - 14, press + 4], [150, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const raw = (ff: number, D: number) => (isMotion(move) ? MOTIONS[move].fn(ff, D) : MOVES[move](ff, D));
  const p = naturalize(raw)(f, dur);
  const pose = { ...p, x: p.x * 0.2, y: p.y * 0.25, sink: 0 };
  const common = { gesture, offset: start, mood, pose };
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "linear-gradient(#FFF8D6, #FFD84D)" }}>
      <svg width="1080" height="880" style={{ position: "absolute", inset: 0 }}>
        {pressed ? [0, 1, 2, 3, 4, 5].map((i) => {
          const u = (((f - press) + i * 11) % 60) / 60;
          const x = [130, 260, 190, 880, 800, 950][i];
          return (
            <path key={i} transform={`translate(${x},${700 - u * 600}) scale(${0.9 + (i % 3) * 0.3})`} opacity={1 - u}
              d="M 0 20 C -50 -15 -30 -55 0 -28 C 30 -55 50 -15 0 20 Z" fill="#FF6B81" stroke="#fff" strokeWidth="6" />
          );
        }) : null}
      </svg>
      <div style={{ position: "absolute", left: 260, top: 125, width: 560, height: 597, scale: size, transformOrigin: "50% 100%" }}>
        {audio ? <CharacterTalking src={audio} {...common} /> : <CharacterSynthetic totalFrames={dur} {...common} />}
      </div>
      <div style={{ position: "absolute", left: 290, top: 742, width: 500, height: 112, borderRadius: 56, scale: dip, background: pressed ? "#fff" : RED, border: `7px solid ${pressed ? INK : "#fff"}`, color: pressed ? INK : "#fff", fontFamily: FONT_HEAD, fontSize: 72, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {pressed ? "구독중 ✓" : "노랑이 구독"}
      </div>
      {f >= press - 14 && f < press + 24 ? (
        <svg width="150" height="170" style={{ position: "absolute", left: 700, top: 790 + finger * 0.6, translate: `${finger}px 0px`, overflow: "visible" }}>
          <path d="M 10 10 L 105 80 L 62 86 L 88 140 L 62 152 L 38 98 L 10 128 Z" fill="#fff" stroke={INK} strokeWidth="9" strokeLinejoin="round" />
        </svg>
      ) : null}
    </div>
  );
};
