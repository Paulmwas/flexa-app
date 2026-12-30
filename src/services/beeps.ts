/**
 * Countdown beeps with expo-audio (F-tech-research §5).
 * - Default audio mode 'mixWithOthers': the user's music keeps playing.
 * - Players are made once and reused; a failed beep is ignored (the timer is on screen).
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

export type Beep = 'tick' | 'go';

const sources: Record<Beep, number> = {
  tick: require('../../assets/sounds/tick.wav'),
  go: require('../../assets/sounds/go.wav'),
};

const players: Partial<Record<Beep, AudioPlayer>> = {};

function playerFor(kind: Beep): AudioPlayer {
  let p = players[kind];
  if (!p) {
    p = createAudioPlayer(sources[kind]);
    p.volume = 0.8;
    players[kind] = p;
  }
  return p;
}

/** Load both sounds ahead of time so the first beep isn't late. */
export function preloadBeeps(): void {
  try {
    playerFor('tick');
    playerFor('go');
  } catch {
    // Sound is a nice-to-have.
  }
}

export function beep(kind: Beep): void {
  try {
    const p = playerFor(kind);
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // Ignore: the countdown is on screen.
  }
}
