/**
 * The story ads, registered as compositions (1080 x 1920, 30 fps): each one's
 * length is its voice track's (voice.py writes the timeline). A story's scenes
 * are code, so each composition takes no props and renders its own story.
 */

import { Composition } from 'remotion';
import './fonts';
import { collect } from './flat/Collect';
import { Flat, FlatProps } from './flat/engine';
import { lastTime } from './flat/LastTime';
import { newGym } from './flat/NewGym';
import { Story, StoryProps } from './Story';
import { chestDayLive } from './stories/ChestDayLive';
import { hotelGym } from './stories/HotelGym';
import { howMuch } from './stories/HowMuch';
import { oneMoreSet } from './stories/OneMoreSet';

const STORIES: StoryProps[] = [oneMoreSet, howMuch, chestDayLive, hotelGym];
const components = new Map(STORIES.map((story) => [story.timeline.id, () => <Story {...story} />]));

const FLATS: FlatProps[] = [newGym, lastTime, collect];
const flats = new Map(FLATS.map((reel) => [reel.timeline.id, () => <Flat {...reel} />]));

export const Root: React.FC = () => (
  <>
    {FLATS.map(({ timeline }) => (
      <Composition key={timeline.id} id={timeline.id} component={flats.get(timeline.id)!} fps={timeline.fps} width={1080} height={1920} durationInFrames={timeline.frames} />
    ))}
    {STORIES.map((story) => {
      for (const shot of story.timeline.shots) if (!story.scenes[shot.id]) throw new Error(`${story.timeline.id}: no scene for shot "${shot.id}"`);
      return (
        <Composition
          key={story.timeline.id}
          id={story.timeline.id}
          component={components.get(story.timeline.id)!}
          fps={story.timeline.fps}
          width={1080}
          height={1920}
          durationInFrames={story.timeline.frames}
        />
      );
    })}
  </>
);
