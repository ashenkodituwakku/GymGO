/**
 * What the welcome's story shows behind its words (components/WelcomeStory.tsx),
 * filling the page. In a browser it's one 3D picture that scrolling plays
 * (StoryStage.web.tsx); the phone apps, without WebGL, show each chapter's
 * thing flat (StoryFlat.tsx).
 */

import type { Ref } from 'react';
import { StoryFlat } from './StoryFlat';

export interface StoryStageProps {
  /** Which chapter it's in, for the flat one. */
  index: number;
  /** Beside the words, on a wide page, rather than over them. */
  wide: boolean;
  ref?: Ref<StoryHandle>;
}

export interface StoryHandle {
  /** How far through the story: 0 at the top, a whole number for each chapter. */
  scrub: (at: number) => void;
  /** How far a press and hold has got, 0 to 1. */
  charge: (share: number) => void;
}

export function StoryStage({ index, wide }: StoryStageProps) {
  return <StoryFlat index={index} wide={wide} />;
}
