// 장면 배경: 색 바뀌는 햇살 무늬 + 떠오르는 방울 + 바닥 물결 (참고: 쇼츠01 영상의 배경 연출)
import { AbsoluteFill, useCurrentFrame } from "remotion";

export const PALETTES = [
  { bg: "#FFF3C4", ray: "#FFE48A", accent: "#E8A100", ink: "#2B1B00" },
  { bg: "#DDF1FF", ray: "#BFE3FF", accent: "#1E88D8", ink: "#06263F" },
  { bg: "#FFE0EA", ray: "#FFC4D6", accent: "#E0457B", ink: "#3F0B22" },
  { bg: "#E6E0FF", ray: "#D2C7FF", accent: "#7456E0", ink: "#1E1245" },
  { bg: "#DDF6E4", ray: "#BDEBCB", accent: "#2FA25A", ink: "#0B2F1A" },
];

export const hashStr = (t: string) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export const palFor = (seed: string, k = 0) => PALETTES[(hashStr(seed) + k) % PALETTES.length];

const DOTS = [
  [120, 0.0, 46], [330, 0.35, 28], [560, 0.7, 60], [780, 0.15, 34], [940, 0.55, 50], [450, 0.9, 24], [680, 0.45, 38],
];

export const SceneBg: React.FC<{ seed: string; k: number }> = ({ seed, k }) => {
  const f = useCurrentFrame();
  const p = palFor(seed, k);
  return (
    <AbsoluteFill style={{ background: p.bg, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute", left: -600, top: 650, width: 2280, height: 2280, borderRadius: 1140,
          background: `repeating-conic-gradient(${p.ray} 0deg 8deg, transparent 8deg 16deg)`,
          transform: `rotate(${f * 0.18}deg)`, opacity: 0.85,
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 50% 30%, #ffffffcc 0%, #ffffff00 60%)` }} />
      {DOTS.map(([x, ph, r], i) => {
        const t = ((f * 0.004 + ph) % 1);
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: x - r, top: 1800 - t * 1700, width: r * 2, height: r * 2, borderRadius: r,
              background: "#ffffff", opacity: 0.55 * Math.sin(Math.PI * t),
            }}
          />
        );
      })}
      {[0, 1, 2].map((i) => {
        const t = ((f * 0.012 + i / 3) % 1);
        return (
          <div
            key={i}
            style={{
              position: "absolute", left: 540 - 120 - t * 420, top: 1735 - 22 - t * 70, width: 240 + t * 840, height: 44 + t * 140,
              borderRadius: "50%", border: `8px solid ${p.accent}`, opacity: 0.5 * (1 - t),
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
