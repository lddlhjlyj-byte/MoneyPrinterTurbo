// 알로에젤 1편: 그림 영상(base.mp4) 위에 노랑이를 얹는다. 장면마다 표정·동작이 다르다.
import { AbsoluteFill, Composition, OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame } from "remotion";
import { CharacterTalking, Gesture, Mood } from "./Character";
import { MOTIONS, MotionName } from "./motions";

const SCENES: { dur: number; mood: Mood; move: MotionName; gesture: Gesture }[] = [
  { dur: 86, mood: "sad", move: "worry", gesture: "idle" },
  { dur: 111, mood: "normal", move: "present", gesture: "up" },
  { dur: 66, mood: "teary", move: "shrug", gesture: "shy" },
  { dur: 73, mood: "sad", move: "shakeNo", gesture: "both" },
  { dur: 83, mood: "happy", move: "wipe", gesture: "pointR" },
  { dur: 83, mood: "happy", move: "applyCream", gesture: "pointL" },
  { dur: 86, mood: "shine", move: "patFace", gesture: "count" },
  { dur: 166, mood: "shine", move: "love", gesture: "cheer" },
];

const Noranglab: React.FC<{ i: number; start: number }> = ({ i, start }) => {
  const f = useCurrentFrame();
  const s = SCENES[i];
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 80 }}>
      <div style={{ transform: "scale(0.78)", transformOrigin: "bottom center" }}>
        <CharacterTalking src={`aloe/0${i}.wav`} gesture={s.gesture} mood={s.mood} offset={start} pose={MOTIONS[s.move].fn(f, s.dur)} />
      </div>
    </AbsoluteFill>
  );
};

const Aloe: React.FC = () => {
  let from = 0;
  return (
    <AbsoluteFill>
      <OffthreadVideo src={staticFile("aloe/base.mp4")} />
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
  <Composition id="Aloe" component={Aloe} durationInFrames={754} fps={30} width={1080} height={1920} />
));
