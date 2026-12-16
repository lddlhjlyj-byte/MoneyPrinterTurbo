import { useWindowedAudioData, visualizeAudio } from "@remotion/media-utils";
import {
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { BASE, Pose } from "./choreo";

/**
 * 오리지널 캐릭터: 머리만 큰 마스코트 (몸통 없음, 짧은 팔·다리, 눈썹·코 없음) + 흰 가운
 * 눈 2개의 면적 합 = 얼굴 면적의 약 1/3 (눈 rx100·ry115 ×2 ≈ 72,256 / 얼굴 rx270·ry250 ≈ 212,058)
 */
export type Gesture =
  | "idle"
  | "up"
  | "pointR"
  | "pointL"
  | "count"
  | "wave"
  | "both"
  | "cheer"
  | "shy";

const SKIN = "#FFD84D";
const SKIN_LIGHT = "#FFF1A8";
const LINE = "#111111";
const COAT = "#FFFFFF";
const HEAD_Y = -36; // 머리를 위로 올려 가운이 보이게 함

const armTarget = (g: Gesture, f: number): { l: number; r: number } => {
  const rest = 18;
  switch (g) {
    case "up":
      return {
        l: 125 + 10 * Math.sin(f * 0.4),
        r: 125 + 10 * Math.sin(f * 0.4 + 1),
      };
    case "pointR":
      return { l: rest, r: 105 + 8 * Math.sin(f * 0.25) };
    case "pointL":
      return { l: 105 + 8 * Math.sin(f * 0.25), r: rest };
    case "count":
      return { l: rest, r: 75 + 30 * Math.abs(Math.sin(f * 0.16)) };
    case "wave":
      return { l: rest, r: 120 + 24 * Math.sin(f * 0.5) };
    case "both": // 두 팔을 벌려 보여주기
      return {
        l: 62 + 8 * Math.sin(f * 0.18),
        r: 62 + 8 * Math.sin(f * 0.18 + 1.5),
      };
    case "cheer": // 두 팔 번쩍
      return {
        l: 150 + 14 * Math.sin(f * 0.5),
        r: 150 + 14 * Math.sin(f * 0.5 + 1.2),
      };
    case "shy": // 팔을 몸 쪽으로 오므림 (추울 때)
      return {
        l: 8 + 4 * Math.sin(f * 1.6),
        r: 8 + 4 * Math.sin(f * 1.6 + 1),
      };
    default:
      return {
        l: rest + 3 * Math.sin(f * 0.1),
        r: rest + 3 * Math.sin(f * 0.1 + 2),
      };
  }
};

import { EXPRS, ExprBrows, ExprEye, ExprFx, ExprMouth, ExprSweat, ExprTears, isExpr, ExprName } from "./Expr";
export type Mood = "normal" | "happy" | "sad" | "angry" | "shine" | "teary" | ExprName;

const SPARK = "M0,-28 Q4,-4 28,0 Q4,4 0,28 Q-4,4 -28,0 Q-4,-4 0,-28 Z";
const HEART =
  "M0 22 C-40 -6 -30 -34 -12 -34 C-4 -34 0 -28 0 -22 C0 -28 4 -34 12 -34 C30 -34 40 -6 0 22 Z";

/** 머리 주변 효과(잠, 물음표, 느낌표, 하트, 음표, 화남, 반짝, 어지러움) */
const Fx: React.FC<{ kind: NonNullable<Pose["fx"]>; f: number }> = ({
  kind,
  f,
}) => {
  const frac = (v: number) => v - Math.floor(v);
  switch (kind) {
    case "zzz":
      return (
        <g>
          {[0, 1, 2].map((i) => {
            const u = frac(f / 70 + i / 3);
            return (
              <text
                key={i}
                x={470 + u * 70}
                y={90 - u * 110}
                fontSize={46 + u * 34}
                fontWeight={900}
                fontFamily="sans-serif"
                fill={LINE}
                opacity={Math.min(1, u * 5) * (1 - u)}
              >
                Z
              </text>
            );
          })}
        </g>
      );
    case "q":
      return (
        <text
          x={455}
          y={40 + 8 * Math.sin(f * 0.2)}
          fontSize={130}
          fontWeight={900}
          fontFamily="sans-serif"
          fill={LINE}
          transform={`rotate(${10 * Math.sin(f * 0.15)} 490 0)`}
        >
          ?
        </text>
      );
    case "ex":
      return (
        <text
          x={470}
          y={30 + 5 * Math.sin(f * 0.9)}
          fontSize={130}
          fontWeight={900}
          fontFamily="sans-serif"
          fill="#E5383B"
        >
          !
        </text>
      );
    case "heart":
      return (
        <g>
          {[0, 1, 2].map((i) => {
            const u = frac(f / 60 + i / 3);
            return (
              <path
                key={i}
                d={HEART}
                transform={`translate(${470 + 40 * Math.sin(u * 6 + i)},${90 - u * 150}) scale(${0.7 + 0.5 * u})`}
                fill="#FF6B81"
                stroke={LINE}
                strokeWidth={5}
                strokeLinejoin="round"
                opacity={Math.min(1, u * 6) * (1 - u * u)}
              />
            );
          })}
        </g>
      );
    case "note":
      return (
        <g>
          {[0, 1].map((i) => {
            const u = frac(f / 50 + i / 2);
            return (
              <g
                key={i}
                transform={`translate(${i === 0 ? 70 : 500},${110 - u * 130}) rotate(${12 * Math.sin(f * 0.2 + i)})`}
                opacity={Math.min(1, u * 6) * (1 - u * u)}
              >
                <ellipse cx={0} cy={0} rx={20} ry={14} fill={LINE} />
                <line x1={17} y1={0} x2={17} y2={-70} stroke={LINE} strokeWidth={8} strokeLinecap="round" />
                <path d="M 17 -70 Q 52 -58 46 -28" fill="none" stroke={LINE} strokeWidth={8} strokeLinecap="round" />
              </g>
            );
          })}
        </g>
      );
    case "anger": {
      const k = 1 + 0.15 * Math.sin(f * 0.9);
      return (
        <g transform={`translate(500,90) scale(${k})`} stroke="#E5383B" strokeWidth={9} strokeLinecap="round" fill="none">
          <path d="M -34 -10 Q -10 -10 -10 -34" />
          <path d="M 34 -10 Q 10 -10 10 -34" />
          <path d="M -34 10 Q -10 10 -10 34" />
          <path d="M 34 10 Q 10 10 10 34" />
        </g>
      );
    }
    case "spark":
      return (
        <g>
          {[
            [70, 80, 0],
            [535, 70, 1],
            [40, 300, 2],
          ].map(([x, y, i]) => {
            const p = 0.5 + 0.5 * Math.sin(f * 0.3 + i * 2);
            return (
              <path
                key={i}
                d={SPARK}
                transform={`translate(${x},${y}) scale(${0.5 + 0.8 * p}) rotate(${i * 20})`}
                fill="#FFE066"
                stroke={LINE}
                strokeWidth={5}
                strokeLinejoin="round"
              />
            );
          })}
        </g>
      );
    case "dizzy":
      return (
        <g>
          {[0, 1, 2].map((i) => {
            const a = f * 0.18 + (i * Math.PI * 2) / 3;
            return (
              <path
                key={i}
                d={SPARK}
                transform={`translate(${300 + Math.cos(a) * 170},${20 + Math.sin(a) * 34}) scale(0.7)`}
                fill="#FFE066"
                stroke={LINE}
                strokeWidth={5}
                strokeLinejoin="round"
              />
            );
          })}
        </g>
      );
  }
};

type ViewProps = {
  mood?: Mood;
  mouth: number; // 0~1
  gesture: Gesture;
  localFrame: number; // 장면 안에서의 프레임 (제스처 진입용)
  globalFrame: number; // 전체 프레임 (통통 튀기·깜빡임 연속성)
  surprised?: boolean;
  pose: Pose;
};

const CharacterView: React.FC<ViewProps> = ({
  mouth,
  gesture,
  localFrame,
  globalFrame,
  surprised,
  pose,
  mood = "normal",
}) => {
  const f = globalFrame;
  const hop = Math.abs(Math.sin(f * 0.16));
  const bobY = -hop * 14;
  const squash = 1 + 0.02 * Math.sin(f * 0.32);
  const tilt = 2.5 * Math.sin(f * 0.09);

  const blinkPhase = (f + 40) % 96;
  const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  let eyeScaleY = interpolate(blinkPhase, [0, 2, 5], [1, 0.08, 1], CLAMP);
  // 표정이 바뀔 때: 눈을 살짝 찡그렸다가 새 표정으로(예비동작)
  if (mood !== "normal") {
    eyeScaleY *= interpolate(localFrame, [0, 3, 8], [0.2, 0.2, 1], CLAMP);
  }
  const eyeGrow = surprised ? 1.07 : 1;

  const t = armTarget(gesture, f);
  const enter = interpolate(localFrame, [0, 10], [0, 1], {
    extrapolateRight: "clamp",
  });
  const rest = 18;
  let angL = rest + (t.l - rest) * enter;
  let angR = rest + (t.r - rest) * enter;
  angL += (pose.armA - angL) * pose.armW;
  angR += (pose.armA - angR) * pose.armW;
  if (pose.aL !== undefined) angL += (pose.aL - angL) * (pose.aLW ?? 1);
  if (pose.aR !== undefined) angR += (pose.aR - angR) * (pose.aRW ?? 1);
  angL += pose.lag;
  angR += pose.lag;

  // 새 동작용 선택값(없으면 기존과 동일)
  const lidK = 1 - 0.93 * (pose.lid ?? 0);
  eyeScaleY *= lidK;
  const mo = Math.max(mouth, pose.mouthMin ?? 0);
  const ex = isExpr(mood) ? EXPRS[mood] : null;
  const blushK = Math.max(pose.blush ?? 0, ex?.blush ?? 0);
  const lookX = (pose.look ?? 0) + (ex?.look?.[0] ?? 0);
  const lookYY = (pose.lookY ?? 0) + (ex?.look?.[1] ?? 0);

  const w = 30 + 12 * mo;
  const h = 6 + 34 * mo;
  const topCurve = ex ? (ex.curve ?? 4) : mood === "happy" || mood === "shine" ? 16 : mood === "sad" || mood === "teary" ? -22 : mood === "angry" ? -14 : -5;
  const mouthPath = `M ${-w} 0 Q 0 ${topCurve} ${w} 0 C ${w} ${h * 1.35} ${-w} ${h * 1.35} ${-w} 0 Z`;

  const eye = (cx: number, key: string) => {
    const left = key === "l";
    if (ex) {
      const dirE = left ? 1 : -1;
      const sadE = ex.lid === "sad";
      const polyE = ex.lid
        ? [[cx - dirE * 110, 170], [cx + dirE * 110, 170], [cx + dirE * 110, sadE ? 215 : 285], [cx - dirE * 110, sadE ? 285 : 215]].map((q) => q.join(",")).join(" ")
        : "";
      return (
        <g key={key}>
          <g transform={`translate(${cx},300) scale(${eyeGrow},${eyeScaleY * eyeGrow}) translate(${-cx},-300)`}>
            <ExprEye kind={ex.eye} cx={cx} left={left} />
          </g>
          {ex.lid ? <polygon points={polyE} fill={SKIN} /> : null}
        </g>
      );
    }
    const arc = (
      <path
        key={key}
        d={`M ${cx - 85} 335 Q ${cx} 215 ${cx + 85} 335`}
        fill="none"
        stroke={LINE}
        strokeWidth="24"
        strokeLinecap="round"
      />
    );
    if (mood === "happy") return arc;
    // 눈꺼풀: 슬픔=바깥쪽을 덮음(팔자), 화남=안쪽을 덮음
    const sad = mood === "sad" || mood === "teary";
    const lid = sad || mood === "angry";
    const dir = left ? 1 : -1; // 안쪽 방향
    const outerY = sad ? 285 : 215;
    const innerY = sad ? 215 : 285;
    const pts = [
      [cx - dir * 110, 170],
      [cx + dir * 110, 170],
      [cx + dir * 110, innerY],
      [cx - dir * 110, outerY],
    ]
      .map((q) => q.join(","))
      .join(" ");
    return (
      <g key={key}>
        <g
          transform={`translate(${cx},300) scale(${eyeGrow},${eyeScaleY * eyeGrow}) translate(${-cx},-300)`}
        >
          <ellipse cx={cx} cy={300} rx={100} ry={115} fill={LINE} />
          <circle cx={cx - 30} cy={255} r={mood === "shine" ? 38 : 30} fill="#fff" />
          <circle cx={cx + 36} cy={345} r={mood === "shine" ? 20 : 14} fill="#fff" />
          {mood === "shine" ? (
            <circle cx={cx + 40} cy={250} r={11} fill="#fff" />
          ) : null}
        </g>
        {lid ? <polygon points={pts} fill={SKIN} /> : null}
        {mood === "teary" ? (
          <path
            d={`M ${cx} 400 C ${cx} 400 ${cx - 22} 432 ${cx - 22} 446 C ${cx - 22} 460 ${cx - 12} 468 ${cx} 468 C ${cx + 12} 468 ${cx + 22} 460 ${cx + 22} 446 C ${cx + 22} 432 ${cx} 400 ${cx} 400 Z`}
            fill="#BFE6FF"
            stroke={LINE}
            strokeWidth="4"
          />
        ) : null}
      </g>
    );
  };

  // 팔: 손(노랑) + 흰 가운 소매
  const arm = (side: "L" | "R", ang: number) => {
    const x = side === "L" ? 128 : 472;
    const rot = side === "L" ? ang : -ang;
    return (
      <g transform={`translate(${x},505) rotate(${rot})`}>
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="104"
          stroke={LINE}
          strokeWidth="56"
          strokeLinecap="round"
        />
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="104"
          stroke={SKIN}
          strokeWidth="42"
          strokeLinecap="round"
        />
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="60"
          stroke={LINE}
          strokeWidth="56"
        />
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="58"
          stroke={COAT}
          strokeWidth="42"
        />
        <line x1="-21" y1="60" x2="21" y2="60" stroke={LINE} strokeWidth="5" />
      </g>
    );
  };

  const leg = (x: number, shoeX: number, ang = 0) => (
    <g transform={`rotate(${ang} ${x} 560)`}>
      <line
        x1={x}
        y1="560"
        x2={x}
        y2="598"
        stroke={LINE}
        strokeWidth="56"
        strokeLinecap="round"
      />
      <line
        x1={x}
        y1="560"
        x2={x}
        y2="598"
        stroke={SKIN}
        strokeWidth="42"
        strokeLinecap="round"
      />
      <ellipse cx={shoeX} cy={614} rx={44} ry={16} fill={LINE} />
    </g>
  );

  return (
    <div style={{ translate: `${pose.x}px ${pose.y + pose.sink * 720}px` }}>
      <div style={{ rotate: `${pose.rot}deg` }}>
        <div
          style={{
            transformOrigin: "50% 100%",
            scale: `${pose.sx} ${pose.sy}`,
          }}
        >
          <svg
            viewBox="0 0 600 640"
            width="560"
            height="597"
            style={{ overflow: "visible", display: "block" }}
          >
            <ellipse
              cx="300"
              cy="626"
              rx={150 - hop * 25}
              ry="14"
              fill="#000"
              opacity={0.12 - hop * 0.04}
            />
            <g
              transform={`translate(0,${bobY}) translate(300,610) scale(1,${squash}) translate(-300,-610)`}
            >
              {leg(232, 222, pose.lgL ?? 0)}
              {leg(368, 378, pose.lgR ?? 0)}

              {/* 흰 가운 (짧은 가운이 머리 아래로 드리워진 형태) */}
              <path
                d="M 140 440 L 460 440 L 488 580 Q 490 592 476 592 L 124 592 Q 110 592 112 580 Z"
                fill={COAT}
                stroke={LINE}
                strokeWidth="8"
                strokeLinejoin="round"
              />
              <line
                x1="300"
                y1="520"
                x2="300"
                y2="592"
                stroke={LINE}
                strokeWidth="5"
              />
              <circle cx="322" cy="552" r="6" fill={LINE} />
              <circle cx="322" cy="576" r="6" fill={LINE} />
              <path
                d="M 166 536 H 226 V 576 H 166 Z"
                fill="none"
                stroke={LINE}
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <rect x="180" y="520" width="9" height="26" rx="3" fill={LINE} />

              {pose.front ? null : (
                <>
                  {arm("L", angL)}
                  {arm("R", angR)}
                </>
              )}

              <g transform={`rotate(${tilt + (pose.hr ?? 0)} 300 520)`}>
                <g transform={`translate(0,${HEAD_Y + (pose.hy ?? 0)})`}>
                  <ellipse
                    cx="300"
                    cy="300"
                    rx="270"
                    ry="250"
                    fill={SKIN}
                    stroke={LINE}
                    strokeWidth="8"
                  />
                  <ellipse
                    cx="170"
                    cy="150"
                    rx="78"
                    ry="34"
                    transform="rotate(-28 170 150)"
                    fill={SKIN_LIGHT}
                    opacity="0.75"
                  />
                  <ellipse
                    cx="108"
                    cy="452"
                    rx={34 * (1 + 0.5 * blushK)}
                    ry={20 * (1 + 0.5 * blushK)}
                    fill={blushK > 0 ? "#FF6F8A" : "#FF8FA3"}
                    opacity={0.65 + 0.3 * blushK}
                  />
                  <ellipse
                    cx="492"
                    cy="452"
                    rx={34 * (1 + 0.5 * blushK)}
                    ry={20 * (1 + 0.5 * blushK)}
                    fill={blushK > 0 ? "#FF6F8A" : "#FF8FA3"}
                    opacity={0.65 + 0.3 * blushK}
                  />
                  <g transform={`translate(${lookX},${lookYY})`}>
                    {eye(175, "l")}
                    {eye(425, "r")}
                  </g>
                  {ex?.brow ? <ExprBrows kind={ex.brow} /> : null}
                  {ex?.tear ? <ExprTears kind={ex.tear} /> : null}
                  {ex && ex.mouth !== "open" && mo <= 0.2 ? (
                    <g transform="translate(300,478)">
                      <ExprMouth kind={ex.mouth} />
                    </g>
                  ) : null}
                  <g transform="translate(300,478)" style={{ display: ex && ex.mouth !== "open" && mo <= 0.2 ? "none" : undefined }}>
                    <clipPath id="mouthClip">
                      <path d={mouthPath} />
                    </clipPath>
                    <path
                      d={mouthPath}
                      fill="#7A1F2B"
                      stroke={LINE}
                      strokeWidth="5"
                      strokeLinejoin="round"
                    />
                    {mo > 0.3 ? (
                      <ellipse
                        cx="0"
                        cy={h * 1.0}
                        rx={w * 0.6}
                        ry={h * 0.3}
                        fill="#FF7B8A"
                        clipPath="url(#mouthClip)"
                      />
                    ) : null}
                  </g>
                </g>
                {/* 가운 옷깃 */}
                <polygon
                  points="214,500 298,576 258,500"
                  fill={COAT}
                  stroke={LINE}
                  strokeWidth="5"
                  strokeLinejoin="round"
                />
                <polygon
                  points="386,500 302,576 342,500"
                  fill={COAT}
                  stroke={LINE}
                  strokeWidth="5"
                  strokeLinejoin="round"
                />
                {pose.star > 0
                  ? [0, 1, 2, 3, 4, 5].map((i) => {
                      const a = (-150 + i * 60) * (Math.PI / 180);
                      const r = 330 + 170 * pose.star;
                      const cx = 300 + Math.cos(a) * r * 1.05;
                      const cy = 270 + Math.sin(a) * r * 0.9;
                      const k = 1 - pose.star * 0.5;
                      return (
                        <polygon
                          key={i}
                          transform={`translate(${cx},${cy}) rotate(${pose.star * 120 + i * 20}) scale(${k})`}
                          points="0,-30 9,-10 30,-9 13,5 19,26 0,14 -19,26 -13,5 -30,-9 -9,-10"
                          fill={SKIN}
                          stroke={LINE}
                          strokeWidth="5"
                          strokeLinejoin="round"
                          opacity={1 - pose.star * 0.6}
                        />
                      );
                    })
                  : null}
                {pose.sweat > 0 ? (
                  <g transform={`translate(500,${70 + 12 * Math.abs(Math.sin(f * 0.2))})`}>
                    <path
                      d="M 0 -34 C 0 -34 -26 4 -26 20 C -26 36 -14 46 0 46 C 14 46 26 36 26 20 C 26 4 0 -34 0 -34 Z"
                      fill="#BFE6FF"
                      stroke={LINE}
                      strokeWidth="5"
                      strokeLinejoin="round"
                    />
                  </g>
                ) : null}
                {ex?.sweat ? <g transform={`translate(0,${HEAD_Y + 12 * Math.abs(Math.sin(f * 0.2))})`}><ExprSweat /></g> : null}
                {ex?.fx ? <g transform={`translate(0,${HEAD_Y})`}><ExprFx kind={ex.fx} f={f} /></g> : null}
                {pose.fx ? <Fx kind={pose.fx} f={f} /> : null}
              </g>
              {pose.front ? (
                <>
                  {arm("L", angL)}
                  {arm("R", angR)}
                </>
              ) : null}
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
};

// 음성 파일이 없을 때: 말하는 것처럼 보이는 가짜 입 모양
export const CharacterSynthetic: React.FC<{
  gesture: Gesture;
  offset: number;
  totalFrames: number;
  surprised?: boolean;
  pose?: Pose;
  mood?: Mood;
}> = ({ gesture, offset, totalFrames, surprised, pose = BASE, mood }) => {
  const frame = useCurrentFrame();
  const speaking = frame > 4 && frame < totalFrames - 14;
  const mouth = speaking
    ? Math.max(0, Math.sin(frame * 0.95)) *
      (0.55 + 0.45 * Math.sin(frame * 0.23 + 1))
    : 0;
  return (
    <CharacterView
      mouth={mouth}
      gesture={gesture}
      localFrame={frame}
      globalFrame={frame + offset}
      surprised={surprised}
      mood={mood}
      pose={pose}
    />
  );
};

// 음성 파일이 있을 때: 실제 소리 크기에 맞춰 입을 벌린다
export const CharacterTalking: React.FC<{
  src: string;
  gesture: Gesture;
  offset: number;
  surprised?: boolean;
  pose?: Pose;
  mood?: Mood;
}> = ({ src, gesture, offset, surprised, pose = BASE, mood }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { audioData, dataOffsetInSeconds } = useWindowedAudioData({
    src: staticFile(src),
    frame,
    fps,
    windowInSeconds: 30,
  });
  let mouth = 0;
  if (audioData) {
    const bins = visualizeAudio({
      fps,
      frame,
      audioData,
      numberOfSamples: 32,
      optimizeFor: "speed",
      dataOffsetInSeconds,
    });
    const energy = bins.slice(1, 12).reduce((a, b) => a + b, 0) / 11;
    mouth = Math.min(1, energy * 10);
  }
  return (
    <CharacterView
      mouth={mouth}
      gesture={gesture}
      localFrame={frame}
      globalFrame={frame + offset}
      surprised={surprised}
      mood={mood}
      pose={pose}
    />
  );
};

// 채널 프로필·배너용 정지 캐릭터
export const CharacterStill: React.FC<{ mouth?: number; mood?: Mood; gesture?: Gesture }> = ({
  mouth = 0.28,
  mood = "normal",
  gesture = "idle",
}) => (
  <CharacterView
    mouth={mouth}
    mood={mood}
    gesture={gesture}
    localFrame={30}
    globalFrame={gesture === "idle" ? 0 : 40}
    pose={BASE}
  />
);
