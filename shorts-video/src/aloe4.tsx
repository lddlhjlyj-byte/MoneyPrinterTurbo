// 알로에젤 짝꿍 화장품: 그림 영상(base.mp4) 위에 노랑이를 얹는다. 장면마다 표정·동작이 다르다.
import { AbsoluteFill, Composition, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame } from "remotion";
import { CharacterTalking, Gesture, Mood } from "./Character";
import { Pose } from "./choreo";
import { MOTIONS, MotionName } from "./motions";
import frames from "./aloe4.frames.json";

const SCENES: { mood: Mood; move: MotionName; gesture: Gesture }[] = [
  { mood: "normal", move: "shrug", gesture: "both" },
  { mood: "happy", move: "applyCream", gesture: "pointR" },
  { mood: "normal", move: "patFace", gesture: "pointL" },
  { mood: "shine", move: "present", gesture: "up" },
  { mood: "sad", move: "shakeNo", gesture: "idle" },
  { mood: "shine", move: "blowKiss", gesture: "cheer" },
];

const calm = (p: Pose): Pose => ({ ...p, x: p.x * 0.2, y: p.y * 0.2, sink: 0, rot: p.rot * 0.4 });

const Noranglab: React.FC<{ i: number; start: number }> = ({ i, start }) => {
  const f = useCurrentFrame();
  const s = SCENES[i];
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 60 }}>
      <div style={{ transform: "scale(0.78)", transformOrigin: "bottom center" }}>
        <CharacterTalking src={`aloe4/0${i}.wav`} gesture={s.gesture} mood={s.mood} offset={start} pose={calm(MOTIONS[s.move].fn(f + 20, frames[i] + 20))} />
      </div>
    </AbsoluteFill>
  );
};

const Aloe: React.FC = () => {
  let from = 0;
  return (
    <AbsoluteFill>
      <OffthreadVideo src={staticFile("aloe4/base.mp4")} />
      {SCENES.map((s, i) => {
        const start = from;
        from += frames[i];
        return (
          <Sequence key={i} from={start} durationInFrames={frames[i]}>
            <Noranglab i={i} start={start} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <Composition id="Aloe" component={Aloe} durationInFrames={frames.reduce((a, b) => a + b, 0)} fps={30} width={1080} height={1920} />
));
