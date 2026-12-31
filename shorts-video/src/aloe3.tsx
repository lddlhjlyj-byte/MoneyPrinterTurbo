// 알로에젤 3편: 그림 영상(base.mp4) 위에 노랑이를 얹는다. 장면마다 표정·동작이 다르다.
import { AbsoluteFill, Composition, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame } from "remotion";
import { CharacterTalking, Gesture, Mood } from "./Character";
import { MOTIONS, MotionName } from "./motions";

const SCENES: { dur: number; mood: Mood; move: MotionName; gesture: Gesture }[] = [
  { dur: 81, mood: "normal", move: "thinking", gesture: "idle" },
  { dur: 135, mood: "happy", move: "pointForward", gesture: "pointR" },
  { dur: 83, mood: "normal", move: "scratchHead", gesture: "up" },
  { dur: 72, mood: "teary", move: "worry", gesture: "both" },
  { dur: 71, mood: "sad", move: "confused", gesture: "idle" },
  { dur: 87, mood: "shine", move: "eureka", gesture: "pointL" },
  { dur: 166, mood: "shine", move: "love", gesture: "cheer" },
];

const Noranglab: React.FC<{ i: number; start: number }> = ({ i, start }) => {
  const f = useCurrentFrame();
  const s = SCENES[i];
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 80 }}>
      <div style={{ transform: "scale(0.78)", transformOrigin: "bottom center" }}>
        <CharacterTalking src={`aloe3/0${i}.wav`} gesture={s.gesture} mood={s.mood} offset={start} pose={MOTIONS[s.move].fn(f, s.dur)} />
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
  <Composition id="Aloe" component={Aloe} durationInFrames={695} fps={30} width={1080} height={1920} />
));
