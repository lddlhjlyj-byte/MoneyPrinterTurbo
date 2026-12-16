// 노랑이 표정 47종 (기존 6종 normal·happy·sad·angry·shine·teary 외 추가)
// 눈·눈썹·입·볼·효과 부품 조합으로 정의한다. 새 표정은 EXPRS에 한 줄 추가하면 된다.
import React from "react";

export const LINE = "#111";
export const SKIN = "#FFD54A";
const RED = "#7A1F2B";
const TONGUE = "#FF7B8A";

export type EyeKind =
  | "o" | "arc" | "arcd" | "line" | "sq" | "star" | "heart" | "ring" | "dot" | "x" | "spiral" | "half" | "spark" | "wink" | "yu";
export type BrowKind = "up" | "worry" | "angry" | "flat" | "raiseL";
export type MouthKind =
  | "open" | "smile" | "grin" | "frown" | "flat" | "o" | "wavy" | "grit" | "cat" | "tongue" | "smirk" | "tri" | "kiss" | "dot" | "shout";
export type FxKind =
  | "spark" | "music" | "heart" | "excl" | "quest" | "anger" | "bulb" | "zzz" | "lines" | "check" | "cross" | "flame" | "bolt" | "flower" | "dots" | "speed" | "vapor";

export type ExprDef = {
  eye: EyeKind;
  lid?: "sad" | "angry";
  brow?: BrowKind;
  mouth: MouthKind;
  curve?: number; // 말할 때 입 윗선 곡률
  blush?: number; // 0~1
  tear?: "drop" | "pair" | "stream";
  sweat?: boolean;
  fx?: FxKind;
  look?: [number, number];
};

export const EXPRS = {
  greet: { eye: "arc", mouth: "open", curve: 16, blush: 0.4 },
  explain: { eye: "o", brow: "up", mouth: "open", curve: 8 },
  joy: { eye: "arc", mouth: "grin", blush: 0.4 },
  lol: { eye: "sq", mouth: "grin", fx: "spark" },
  excited: { eye: "spark", brow: "up", mouth: "grin", fx: "music" },
  wink: { eye: "wink", mouth: "tongue", blush: 0.3 },
  crush: { eye: "heart", mouth: "smile", fx: "heart", blush: 0.8 },
  kiss: { eye: "arcd", mouth: "kiss", fx: "heart", blush: 0.6 },
  moved: { eye: "star", mouth: "o", tear: "drop", fx: "spark" },
  bright: { eye: "spark", mouth: "smile", blush: 0.5 },
  bliss: { eye: "arcd", mouth: "smile", fx: "flower", blush: 0.6 },
  surprise: { eye: "ring", brow: "up", mouth: "o" },
  startle: { eye: "o", brow: "up", mouth: "o", fx: "excl" },
  shock: { eye: "ring", mouth: "tri", fx: "bolt" },
  curious: { eye: "o", brow: "raiseL", mouth: "kiss", fx: "quest", look: [30, -22] },
  think: { eye: "o", brow: "raiseL", mouth: "flat", fx: "dots", look: [-26, -26] },
  aha: { eye: "o", brow: "up", mouth: "grin", fx: "bulb" },
  correct: { eye: "arc", mouth: "grin", fx: "check" },
  wrong: { eye: "o", brow: "flat", mouth: "frown", fx: "cross" },
  caution: { eye: "o", brow: "worry", mouth: "wavy", fx: "excl" },
  worry: { eye: "o", brow: "worry", mouth: "frown", sweat: true },
  gloom: { eye: "o", lid: "sad", mouth: "flat" },
  depress: { eye: "half", brow: "worry", mouth: "frown", fx: "lines" },
  welling: { eye: "o", lid: "sad", mouth: "wavy", tear: "drop", blush: 0.4 },
  sob: { eye: "arcd", brow: "worry", mouth: "shout", tear: "stream" },
  cry: { eye: "yu", mouth: "wavy", tear: "stream" },
  miffed: { eye: "o", lid: "angry", mouth: "frown", fx: "anger" },
  yell: { eye: "o", lid: "angry", mouth: "shout", fx: "vapor" },
  firm: { eye: "half", brow: "angry", mouth: "flat" },
  passion: { eye: "spark", brow: "angry", mouth: "grin", fx: "flame" },
  confident: { eye: "half", brow: "up", mouth: "smirk", fx: "spark" },
  shrug: { eye: "arcd", brow: "raiseL", mouth: "smirk" },
  doubt: { eye: "half", brow: "raiseL", mouth: "flat" },
  glare: { eye: "half", lid: "angry", brow: "angry", mouth: "flat" },
  shy: { eye: "arc", mouth: "wavy", blush: 1 },
  awkward: { eye: "o", mouth: "flat", sweat: true, look: [-34, 0] },
  embarrassed: { eye: "sq", mouth: "wavy", sweat: true, blush: 0.8 },
  panic: { eye: "ring", brow: "worry", mouth: "wavy", sweat: true },
  trouble: { eye: "o", brow: "worry", mouth: "grit", sweat: true },
  hush: { eye: "o", brow: "flat", mouth: "dot" },
  yum: { eye: "arc", mouth: "tongue", fx: "spark", blush: 0.5 },
  sleepy: { eye: "half", mouth: "dot", fx: "zzz" },
  tired: { eye: "half", brow: "worry", mouth: "flat" },
  blank: { eye: "ring", mouth: "dot" },
  dizzy: { eye: "spiral", mouth: "wavy" },
  faint: { eye: "x", mouth: "dot" },
  rush: { eye: "o", mouth: "o", sweat: true, fx: "speed" },
} satisfies Record<string, ExprDef>;

export type ExprName = keyof typeof EXPRS;

// 표정 시트·문서용 한국어 이름
export const EXPR_LABELS: Record<ExprName, string> = {
  greet: "인사", explain: "설명", joy: "기쁨", lol: "빵터짐", excited: "신남", wink: "윙크", crush: "반함", kiss: "뽀뽀",
  moved: "감동", bright: "초롱초롱", bliss: "행복", surprise: "놀람", startle: "깜짝", shock: "충격", curious: "궁금",
  think: "생각중", aha: "아하!", correct: "정답", wrong: "땡", caution: "주의", worry: "걱정", gloom: "시무룩",
  depress: "우울", welling: "울먹", sob: "엉엉", cry: "ㅠㅠ", miffed: "발끈", yell: "버럭", firm: "단호", passion: "열정",
  confident: "자신감", shrug: "으쓱", doubt: "의심", glare: "째려봄", shy: "부끄", awkward: "어색", embarrassed: "민망",
  panic: "당황", trouble: "곤란", hush: "쉿", yum: "맛있다", sleepy: "졸림", tired: "피곤", blank: "멍", dizzy: "어질어질",
  faint: "기절", rush: "후다닥",
};

export const isExpr = (m: string | undefined): m is ExprName => !!m && m in EXPRS;

const sw = (w: number) => ({ stroke: LINE, strokeWidth: w, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" });

/* ───── 눈 ───── */
export const ExprEye: React.FC<{ kind: EyeKind; cx: number; left: boolean }> = ({ kind, cx, left }) => {
  const round = (r = 1) => (
    <>
      <ellipse cx={cx} cy={300} rx={100 * r} ry={115 * r} fill={LINE} />
      <circle cx={cx - 30} cy={255} r={30} fill="#fff" />
      <circle cx={cx + 36} cy={345} r={14} fill="#fff" />
    </>
  );
  switch (kind) {
    case "o": return round();
    case "arc": return <path d={`M ${cx - 85} 335 Q ${cx} 215 ${cx + 85} 335`} {...sw(24)} />;
    case "arcd": return <path d={`M ${cx - 85} 270 Q ${cx} 360 ${cx + 85} 270`} {...sw(24)} />;
    case "line": return <path d={`M ${cx - 85} 300 L ${cx + 85} 300`} {...sw(24)} />;
    case "sq": // > <
      return left
        ? <path d={`M ${cx - 70} 235 L ${cx + 70} 300 L ${cx - 70} 365`} {...sw(24)} />
        : <path d={`M ${cx + 70} 235 L ${cx - 70} 300 L ${cx + 70} 365`} {...sw(24)} />;
    case "star": {
      const pts = "0,-100 28,-34 98,-30 44,14 60,84 0,46 -60,84 -44,14 -98,-30 -28,-34";
      return <polygon transform={`translate(${cx},300) scale(0.95)`} points={pts} fill="#FFF3B0" stroke={LINE} strokeWidth="14" strokeLinejoin="round" />;
    }
    case "heart":
      return <path transform={`translate(${cx},300) scale(1.05)`} d="M 0 70 C -120 -10 -70 -90 0 -35 C 70 -90 120 -10 0 70 Z" fill="#FF4F7A" stroke={LINE} strokeWidth="12" strokeLinejoin="round" />;
    case "ring":
      return (
        <>
          <ellipse cx={cx} cy={300} rx={100} ry={115} fill="#fff" stroke={LINE} strokeWidth="14" />
          <circle cx={cx} cy={300} r={22} fill={LINE} />
        </>
      );
    case "dot": return <circle cx={cx} cy={300} r={20} fill={LINE} />;
    case "x":
      return <path d={`M ${cx - 60} 240 L ${cx + 60} 360 M ${cx + 60} 240 L ${cx - 60} 360`} {...sw(24)} />;
    case "spiral": {
      const pts = Array.from({ length: 61 }, (_, i) => {
        const t = i / 60, ang = t * Math.PI * 6, r = 8 + t * 78;
        return `${i ? "L" : "M"} ${(cx + Math.cos(ang) * r).toFixed(1)} ${(300 + Math.sin(ang) * r).toFixed(1)}`;
      }).join(" ");
      return <path d={pts} {...sw(12)} />;
    }
    case "half":
      return (
        <>
          {round()}
          <rect x={cx - 112} y={160} width={224} height={140} fill={SKIN} />
          <path d={`M ${cx - 104} 300 L ${cx + 104} 300`} {...sw(14)} />
        </>
      );
    case "spark":
      return (
        <>
          <ellipse cx={cx} cy={300} rx={100} ry={115} fill={LINE} />
          <circle cx={cx - 30} cy={255} r={38} fill="#fff" />
          <circle cx={cx + 36} cy={345} r={20} fill="#fff" />
          <circle cx={cx + 40} cy={250} r={11} fill="#fff" />
        </>
      );
    case "wink":
      return left ? round() : <path d={`M ${cx - 85} 335 Q ${cx} 215 ${cx + 85} 335`} {...sw(24)} />;
    case "yu": // ㅠ 모양 눈
      return <path d={`M ${cx - 70} 270 L ${cx + 70} 270 M ${cx - 38} 270 L ${cx - 38} 345 M ${cx + 38} 270 L ${cx + 38} 345`} {...sw(22)} />;
  }
};

/* ───── 눈썹 ───── */
export const ExprBrows: React.FC<{ kind: BrowKind }> = ({ kind }) => {
  const L = (d: string) => <path d={d} {...sw(16)} />;
  switch (kind) {
    case "up": return <>{L("M 105 160 Q 175 105 245 160")}{L("M 355 160 Q 425 105 495 160")}</>;
    case "worry": return <>{L("M 95 168 L 250 124")}{L("M 350 124 L 505 168")}</>;
    case "angry": return <>{L("M 95 118 L 250 170")}{L("M 350 170 L 505 118")}</>;
    case "flat": return <>{L("M 105 140 L 245 140")}{L("M 355 140 L 495 140")}</>;
    case "raiseL": return <>{L("M 105 160 Q 175 95 245 150")}{L("M 355 150 L 495 150")}</>;
  }
};

/* ───── 입 ───── */
export const ExprMouth: React.FC<{ kind: MouthKind }> = ({ kind }) => {
  switch (kind) {
    case "smile": return <path d="M -50 -2 Q 0 42 50 -2" {...sw(9)} />;
    case "grin":
      return (
        <>
          <path d="M -62 -6 Q 0 8 62 -6 Q 56 62 0 62 Q -56 62 -62 -6 Z" fill={RED} stroke={LINE} strokeWidth="6" strokeLinejoin="round" />
          <ellipse cx="0" cy="48" rx="30" ry="12" fill={TONGUE} />
        </>
      );
    case "frown": return <path d="M -46 24 Q 0 -14 46 24" {...sw(9)} />;
    case "flat": return <path d="M -34 8 L 34 8" {...sw(9)} />;
    case "o": return <ellipse cx="0" cy="14" rx="18" ry="24" fill={RED} stroke={LINE} strokeWidth="6" />;
    case "wavy": return <path d="M -52 12 Q -35 -8 -17 12 T 17 12 T 52 12" {...sw(9)} />;
    case "grit":
      return (
        <>
          <rect x="-54" y="-6" width="108" height="36" rx="12" fill="#fff" stroke={LINE} strokeWidth="6" />
          <path d="M -27 -6 V 30 M 0 -6 V 30 M 27 -6 V 30 M -54 12 H 54" {...sw(4)} />
        </>
      );
    case "cat": return <path d="M -44 0 Q -22 30 0 6 Q 22 30 44 0" {...sw(9)} />;
    case "tongue":
      return (
        <>
          <path d="M -50 -2 Q 0 6 50 -2 Q 44 46 0 46 Q -44 46 -50 -2 Z" fill={RED} stroke={LINE} strokeWidth="6" strokeLinejoin="round" />
          <ellipse cx="14" cy="34" rx="22" ry="12" fill={TONGUE} />
        </>
      );
    case "smirk": return <path d="M -42 16 Q 8 30 46 -8" {...sw(9)} />;
    case "tri": return <path d="M -34 0 L 34 0 L 0 44 Z" fill={RED} stroke={LINE} strokeWidth="6" strokeLinejoin="round" />;
    case "kiss": return <ellipse cx="0" cy="12" rx="12" ry="14" fill={RED} stroke={LINE} strokeWidth="6" />;
    case "dot": return <ellipse cx="0" cy="12" rx="9" ry="11" fill={LINE} />;
    case "shout":
      return (
        <>
          <path d="M -64 -4 Q 0 -22 64 -4 Q 58 70 0 70 Q -58 70 -64 -4 Z" fill={RED} stroke={LINE} strokeWidth="6" strokeLinejoin="round" />
          <ellipse cx="0" cy="56" rx="32" ry="13" fill={TONGUE} />
        </>
      );
    case "open": return null;
  }
};

/* ───── 눈물·땀·효과 ───── */
const Drop: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <path
    transform={`translate(${x},${y}) scale(${s})`}
    d="M 0 -34 C 0 -34 -26 4 -26 20 C -26 36 -14 46 0 46 C 14 46 26 36 26 20 C 26 4 0 -34 0 -34 Z"
    fill="#BFE6FF" stroke={LINE} strokeWidth="5" strokeLinejoin="round"
  />
);

export const ExprTears: React.FC<{ kind: "drop" | "pair" | "stream" }> = ({ kind }) => {
  if (kind === "stream")
    return (
      <>
        {[175, 425].map((cx) => (
          <path key={cx} d={`M ${cx - 26} 350 Q ${cx - 50} 440 ${cx - 30} 520 L ${cx + 8} 520 Q ${cx + 4} 430 ${cx + 24} 350 Z`} fill="#BFE6FF" stroke={LINE} strokeWidth="5" strokeLinejoin="round" />
        ))}
      </>
    );
  if (kind === "pair") return <><Drop x={175} y={420} /><Drop x={425} y={420} /></>;
  return <Drop x={425} y={420} />;
};

export const ExprSweat: React.FC = () => <Drop x={500} y={90} />;

const Star4: React.FC<{ x: number; y: number; s: number; fill?: string }> = ({ x, y, s, fill = "#FFD54A" }) => (
  <path transform={`translate(${x},${y}) scale(${s})`} d="M 0 -40 Q 6 -6 40 0 Q 6 6 0 40 Q -6 6 -40 0 Q -6 -6 0 -40 Z" fill={fill} stroke={LINE} strokeWidth="5" strokeLinejoin="round" />
);
const HeartP: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <path transform={`translate(${x},${y}) scale(${s})`} d="M 0 24 C -50 -8 -28 -40 0 -16 C 28 -40 50 -8 0 24 Z" fill="#FF4F7A" stroke={LINE} strokeWidth="5" strokeLinejoin="round" />
);

export const ExprFx: React.FC<{ kind: FxKind; f: number }> = ({ kind, f }) => {
  const bob = 8 * Math.sin(f * 0.25);
  switch (kind) {
    case "spark": return <><Star4 x={30} y={90 + bob} s={1.3} /><Star4 x={580} y={60 - bob} s={1.6} /></>;
    case "heart": return <><HeartP x={40} y={80 + bob} s={1.4} /><HeartP x={570} y={50 - bob} s={1.8} /></>;
    case "music":
      return (
        <g transform={`translate(545,${60 + bob})`}>
          <circle cx="0" cy="40" r="18" fill={LINE} />
          <circle cx="50" cy="28" r="18" fill={LINE} />
          <path d="M 16 40 V -30 L 66 -42 V 28" {...sw(10)} />
        </g>
      );
    case "excl":
      return (
        <g transform={`translate(545,${40 + bob})`}>
          <rect x="-12" y="-30" width="24" height="70" rx="12" fill="#FF3B3B" stroke={LINE} strokeWidth="5" />
          <circle cx="0" cy="68" r="14" fill="#FF3B3B" stroke={LINE} strokeWidth="5" />
        </g>
      );
    case "quest":
      return <text x="545" y={95 + bob} fontSize="130" fontWeight="900" fill="#7A7A7A" stroke={LINE} strokeWidth="5" textAnchor="middle" fontFamily="'Black Han Sans', sans-serif">?</text>;
    case "anger":
      return (
        <g transform={`translate(520,${70 + bob})`} stroke="#FF3B3B" strokeWidth="14" strokeLinecap="round" fill="none">
          <path d="M -30 -30 Q -4 -6 -30 20 M 30 -30 Q 4 -6 30 20" />
        </g>
      );
    case "bulb":
      return (
        <g transform={`translate(520,${60 + bob})`}>
          <circle cx="0" cy="0" r="40" fill="#FFE766" stroke={LINE} strokeWidth="6" />
          <rect x="-18" y="38" width="36" height="22" rx="6" fill="#ccc" stroke={LINE} strokeWidth="5" />
          <path d="M -62 -20 L -84 -30 M 62 -20 L 84 -30 M 0 -62 V -84" {...sw(7)} />
        </g>
      );
    case "zzz":
      return (
        <g fill="#6B7FD6" stroke={LINE} strokeWidth="3" fontFamily="'Black Han Sans', sans-serif" fontWeight="900">
          <text x="500" y={90 + bob} fontSize="70">Z</text>
          <text x="548" y={42 + bob} fontSize="48">z</text>
        </g>
      );
    case "lines":
      return <path d="M 150 40 V 120 M 220 30 V 130 M 290 30 V 130 M 360 30 V 130 M 430 40 V 120" {...sw(8)} opacity="0.55" />;
    case "check":
      return (
        <g transform="translate(535,70)">
          <circle r="48" fill="#37B26C" stroke={LINE} strokeWidth="6" />
          <path d="M -24 2 L -6 22 L 28 -18" {...sw(14)} stroke="#fff" />
        </g>
      );
    case "cross":
      return (
        <g transform="translate(535,70)">
          <circle r="48" fill="#E8454A" stroke={LINE} strokeWidth="6" />
          <path d="M -22 -22 L 22 22 M 22 -22 L -22 22" {...sw(14)} stroke="#fff" />
        </g>
      );
    case "flame":
      return <path transform={`translate(545,${70 + bob}) scale(1.5)`} d="M 0 -44 C 20 -18 34 -6 30 16 C 26 40 -26 40 -30 14 C -32 0 -14 -6 -12 -24 C -6 -14 0 -22 0 -44 Z" fill="#FF8A1F" stroke={LINE} strokeWidth="5" strokeLinejoin="round" />;
    case "bolt":
      return <polygon transform={`translate(540,${60 + bob})`} points="10,-50 -30,10 -2,10 -14,56 34,-8 6,-8" fill="#FFE02E" stroke={LINE} strokeWidth="6" strokeLinejoin="round" />;
    case "flower":
      return (
        <g transform={`translate(70,${70 + bob})`}>
          {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 26} cy={Math.sin((a * Math.PI) / 180) * 26} r="16" fill="#FFB3C7" stroke={LINE} strokeWidth="4" />)}
          <circle r="12" fill="#FFE766" stroke={LINE} strokeWidth="4" />
        </g>
      );
    case "dots":
      return <g fill={LINE}>{[0, 1, 2].map((i) => <circle key={i} cx={470 + i * 38} cy={70 - i * 8 + bob * (i % 2 ? -1 : 1) * 0.4} r={9 + i * 3} />)}</g>;
    case "speed":
      return <path d="M -60 180 H 10 M -80 260 H 0 M -60 340 H 10" {...sw(10)} opacity="0.6" />;
    case "vapor":
      return (
        <g {...sw(10)} stroke="#B0B0B0">
          <path d={`M 40 ${60 + bob} Q 10 30 40 0 Q 70 -30 40 -60`} />
          <path d={`M 560 ${60 + bob} Q 590 30 560 0 Q 530 -30 560 -60`} />
        </g>
      );
  }
};
