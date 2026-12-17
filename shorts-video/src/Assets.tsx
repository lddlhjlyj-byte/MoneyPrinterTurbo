import { AbsoluteFill } from "remotion";
import { CharacterStill } from "./Character";
import { FONT_HEAD, FONT_SUB } from "./fonts";

const FONT =
  '"Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

// 채널아트 공통: 햇살 무늬 배경
const Rays: React.FC<{ size: number; left: number; top: number; bg: string; ray: string }> = ({ size, left, top, ray }) => (
  <div
    style={{
      position: "absolute", left, top, width: size, height: size, borderRadius: size / 2,
      background: `repeating-conic-gradient(${ray} 0deg 8deg, transparent 8deg 16deg)`,
    }}
  />
);
const outl = (c: string, w: number) =>
  [[-w, 0], [w, 0], [0, -w], [0, w], [-w * 0.7, -w * 0.7], [w * 0.7, w * 0.7], [-w * 0.7, w * 0.7], [w * 0.7, -w * 0.7]].map(([x, y]) => `${x}px ${y}px 0 ${c}`).join(",");

// 프로필 800x800 (원형으로 잘리므로 얼굴을 중앙에)
export const Profile: React.FC = () => (
  <AbsoluteFill style={{ background: "#FFF3C4", fontFamily: FONT, overflow: "hidden" }}>
    <Rays size={1600} left={-400} top={-400} bg="#FFF3C4" ray="#FFE48A" />
    <div style={{ position: "absolute", left: 400 - 280 * 1.25, top: 400 - 246 * 1.25 - 10, scale: 1.25, transformOrigin: "0 0" }}>
      <CharacterStill mouth={0.55} mood="greet" gesture="wave" />
    </div>
  </AbsoluteFill>
);

// 배너 2560x1440: 모든 기기에서 보이는 안전 영역(가운데 1235x338) 안에 핵심 요소 배치. 양옆은 큰 화면에서만 보이는 장식
export const Banner: React.FC = () => (
  <AbsoluteFill style={{ background: "#FFF3C4", fontFamily: FONT, overflow: "hidden" }}>
    <Rays size={3400} left={-420} top={-1000} bg="#FFF3C4" ray="#FFE48A" />
    <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 50%, #ffffffcc 0%, #ffffff00 55%)" }} />
    {/* 양옆 장식 캐릭터: 표정이 서로 다름 */}
    <div style={{ position: "absolute", left: 60, top: 585, scale: 0.55, transformOrigin: "0 0" }}>
      <CharacterStill mouth={0.3} mood="wink" gesture="pointR" />
    </div>
    <div style={{ position: "absolute", left: 2560 - 60 - 560 * 0.55, top: 585, scale: 0.55, transformOrigin: "0 0" }}>
      <CharacterStill mouth={0.3} mood="aha" gesture="up" />
    </div>
    {/* 안전 영역 */}
    <div style={{ position: "absolute", left: 662, top: 551, width: 1235, height: 338, display: "flex", alignItems: "center", gap: 44 }}>
      <div style={{ width: 300, height: 300, position: "relative", flex: "none" }}>
        <div style={{ position: "absolute", left: 0, top: -10, scale: 0.5, transformOrigin: "0 0" }}>
          <CharacterStill mouth={0.4} mood="greet" gesture="wave" />
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontFamily: FONT_HEAD, fontSize: 132, color: "#2B1B00", lineHeight: 1.1, textShadow: outl("#fff", 8) }}>
          노랑이 스킨랩
        </div>
        <div style={{ fontFamily: FONT_SUB, fontSize: 52, color: "#fff", background: "#E8A100", padding: "6px 30px", borderRadius: 40, alignSelf: "flex-start" }}>
          피부과 시술 · 화장품 사용법, 1분 정리
        </div>
      </div>
    </div>
  </AbsoluteFill>
);

// 쇼츠 썸네일 1080x1920: cards.json의 후킹 장면·첫 항목을 사용 (영상마다 색·표정·그림이 달라짐)
import cardsData from "./cards.json";
import { ITEM_ICONS } from "./InfoCard";
import type { Gesture, Mood } from "./Character";

type Sc = { type: string; line1?: string; line2?: string; warn?: string; mood?: Mood; icon?: keyof typeof ITEM_ICONS };
const scenes = (cardsData as { scenes: Sc[] }).scenes;
const hook = (scenes.find((s) => s.type === "hook") ?? {}) as Sc;
const item1 = scenes.find((s) => s.type === "item");

import { palFor } from "./Bg";
const name = (cardsData as { name: string }).name;
const pal = palFor(((scenes.find((x) => x.type === "hook") as Sc | undefined)?.line1 ?? name), 0);
const THUMB_GESTURES: Gesture[] = ["pointR", "up", "both", "wave", "pointL"];
const gesture = THUMB_GESTURES[[...name].reduce((a, c) => a + c.charCodeAt(0) * 3, 0) % THUMB_GESTURES.length];

const outline = (c: string) =>
  [[-6, 0], [6, 0], [0, -6], [0, 6], [-4, -4], [4, 4], [-4, 4], [4, -4]].map(([x, y]) => `${x}px ${y}px 0 ${c}`).join(",");

export const Thumbnail: React.FC = () => {
  const fit = (t: string, max: number, k: number) => Math.min(max, 960 / ((t.length || 1) * k));
  return (
    <AbsoluteFill style={{ background: pal.bg, overflow: "hidden", textAlign: "center" }}>
      {/* 햇살 무늬 */}
      <div
        style={{
          position: "absolute", left: -600, top: 900, width: 2280, height: 2280, borderRadius: 1140,
          background: `repeating-conic-gradient(${pal.ray} 0deg 9deg, transparent 9deg 18deg)`, opacity: 1,
        }}
      />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 760, background: `linear-gradient(${pal.bg} 55%, transparent)` }} />
      {/* 큰 제목: 두꺼운 흰 외곽선 */}
      <div style={{ position: "absolute", top: 110, left: 0, right: 0, fontFamily: FONT_HEAD, fontSize: fit(hook.line1 ?? "", 190, 0.95), color: pal.ink, lineHeight: 1.1, whiteSpace: "nowrap", textShadow: outline("#fff") }}>
        {hook.line1}
      </div>
      <div style={{ position: "absolute", top: 330, left: 0, right: 0, fontFamily: FONT_HEAD, fontSize: fit(hook.line2 ?? "", 150, 0.9), color: pal.accent, lineHeight: 1.1, whiteSpace: "nowrap", textShadow: outline("#fff") }}>
        {hook.line2}
      </div>
      <div style={{ position: "absolute", top: 560, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ background: pal.accent, color: "#fff", fontFamily: FONT_SUB, fontSize: 78, padding: "16px 56px", borderRadius: 60, boxShadow: "0 8px 0 rgba(0,0,0,0.18)" }}>
          {hook.warn}
        </div>
      </div>
      {/* 주제 그림 */}
      {item1?.icon ? (
        <div style={{ position: "absolute", left: 700, top: 800, width: 300, height: 300, borderRadius: 150, background: "#fff", border: `12px solid ${pal.accent}`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 10px 0 rgba(0,0,0,0.12)" }}>
          <div style={{ scale: 1.5 }}>{ITEM_ICONS[item1.icon]}</div>
        </div>
      ) : null}
      {/* 캐릭터: 영상 훅과 같은 표정·영상마다 다른 손동작 */}
      <div style={{ position: "absolute", left: 470 - 280 * 1.5, top: 1340 - 246 * 1.5, scale: 1.5, transformOrigin: "0 0" }}>
        <CharacterStill mouth={0.6} mood={hook.mood ?? "normal"} gesture={gesture} />
      </div>
    </AbsoluteFill>
  );
};
