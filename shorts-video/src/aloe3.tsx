// 알로에젤 3편: 그림 영상(base.mp4) 위에 노랑이를 얹는다. 장면마다 표정·동작이 다르다.
import { AbsoluteFill, Composition, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame } from "remotion";
import { CharacterTalking, Gesture, Mood } from "./Character";
import { Pose } from "./choreo";
import { MOTIONS, MotionName } from "./motions";

const SCENES: { dur: number; mood: Mood; move: MotionName; gesture: Gesture }[] = [
  { dur: 56, mood: "normal", move: "thinking", gesture: "idle" },
  { dur: 56, mood: "happy", move: "pointForward", gesture: "pointR" },
  { dur: 65, mood: "normal", move: "scratchHead", gesture: "up" },
  { dur: 140, mood: "teary", move: "worry", gesture: "both" },
  { dur: 63, mood: "sad", move: "confused", gesture: "idle" },
  { dur: 66, mood: "shine", move: "eureka", gesture: "pointL" },
  { dur: 141, mood: "shine", move: "love", gesture: "cheer" },
];

// 등장 동작은 건너뛰고(+20프레임), 위아래·좌우 이동을 줄여 장면이 이어져 보이게 한다
const calm = (p: Pose): Pose => ({ ...p, x: p.x * 0.2, y: p.y * 0.2, sink: 0, rot: p.rot * 0.4 });

const Noranglab: React.FC<{ i: number; start: number }> = ({ i, start }) => {
  const f = useCurrentFrame();
  const s = SCENES[i];
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 80 }}>
      <div style={{ transform: "scale(0.78)", transformOrigin: "bottom center" }}>
        <CharacterTalking src={`aloe3/0${i}.wav`} gesture={s.gesture} mood={s.mood} offset={start} pose={calm(MOTIONS[s.move].fn(f + 20, s.dur + 20))} />
      </div>
    </AbsoluteFill>
  );
};

const Aloe: React.FC = () => {
  let from = 0;
  return (
    <AbsoluteFill>
      <OffthreadVideo src={staticFile("aloe3/base.mp4")} />
      {SCENES.map((s, i) => {
        const start = from;
        from += s.dur;
        return (
          <Sequence key={i} from={start} durationInFrames={s.dur}>
            <Noranglab i={i} start={start} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <Composition id="Aloe" component={Aloe} durationInFrames={587} fps={30} width={1080} height={1920} />
));
