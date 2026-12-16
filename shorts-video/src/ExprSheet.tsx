import { AbsoluteFill } from "remotion";
import { CharacterStill } from "./Character";
import { EXPRS, EXPR_LABELS, ExprName } from "./Expr";
import { FONT_SUB } from "./fonts";

// 표정 시트: 기본 + 47종 (노랑이)
const KEYS = ["normal", ...(Object.keys(EXPRS) as ExprName[])] as const;
export const ExprSheet: React.FC = () => (
  <AbsoluteFill style={{ background: "#FFF8E1", fontFamily: FONT_SUB }}>
    <div style={{ textAlign: "center", fontSize: 58, paddingTop: 26 }}>노랑이 표정 {KEYS.length}종</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 14, padding: "20px 26px" }}>
      {KEYS.map((k) => (
        <div key={k} style={{ background: "#FFF1B8", borderRadius: 26, height: 330, position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 120 - 280 * 0.3, top: 40, scale: 0.3, transformOrigin: "0 0" }}>
            <CharacterStill mouth={0.05} mood={k} />
          </div>
          <div style={{ position: "absolute", bottom: 14, left: 0, right: 0, textAlign: "center", fontSize: 30 }}>
            {k === "normal" ? "기본" : EXPR_LABELS[k as ExprName]}
          </div>
        </div>
      ))}
    </div>
  </AbsoluteFill>
);
