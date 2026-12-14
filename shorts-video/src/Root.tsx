import { Composition, Still } from "remotion";
import { Banner, Profile, Thumbnail } from "./Assets";
import { Retinal, calcRetinal } from "./Retinal";
import { LongForm, calcLong } from "./LongForm";
import retinal1 from "./retinal1.json";
import { RetinalThumb } from "./RetinalThumb";
import script from "./script.json";
import cards from "./cards.json";
import makeup from "./makeup.json";
import { MakeupFix, calcMakeup } from "./MakeupFix";
import { InfoCard, calculateInfoCardMetadata } from "./InfoCard";
import { Captioned, calculateCaptionedMetadata } from "./Captioned";
import { MotionSheet } from "./MotionSheet";
import { calculateShortsMetadata, FPS, Shorts } from "./Shorts";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="LongForm" component={LongForm} durationInFrames={90} fps={30} width={1920} height={1080} defaultProps={{ part: 1, scenes: [] } as never} calculateMetadata={calcLong} />
      <Composition id="Retinal" component={Retinal} durationInFrames={90} fps={30} width={1080} height={1920} defaultProps={retinal1 as never} calculateMetadata={calcRetinal} />
      <Composition
        id="Shorts"
        component={Shorts}
        durationInFrames={90}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={script}
        calculateMetadata={calculateShortsMetadata}
      />
      <Composition
        id="Captioned"
        component={Captioned}
        durationInFrames={90}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ video: "input.mp4", captions: "captions.json" }}
        calculateMetadata={calculateCaptionedMetadata}
      />
      <Composition
        id="InfoCard"
        component={InfoCard}
        durationInFrames={90}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={cards as never}
        calculateMetadata={calculateInfoCardMetadata}
      />
      <Composition
        id="MakeupFix"
        component={MakeupFix}
        durationInFrames={90}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={makeup as never}
        calculateMetadata={calcMakeup}
      />
      {/* 자동 제작 사진 쇼츠: --props=<projects/이름/07_video/render.json> 으로 렌더링 */}
      <Composition
        id="PhotoShort"
        component={MakeupFix}
        durationInFrames={90}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={makeup as never}
        calculateMetadata={calcMakeup}
      />
      <Still
        id="MotionSheet"
        component={MotionSheet}
        width={1800}
        height={2004}
        defaultProps={{ from: 0, count: 12, frames: [32, 50, 70] }}
      />
      <Still id="Profile" component={Profile} width={800} height={800} />
      <Still id="Banner" component={Banner} width={2560} height={1440} />
      <Composition id="RetinalThumb" component={RetinalThumb} durationInFrames={90} fps={30} width={1080} height={1920} defaultProps={{ part: 1 }} />
      <Still id="Thumbnail" component={Thumbnail} width={1080} height={1920} />
    </>
  );
};
