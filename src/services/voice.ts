/**
 * Spoken cues with expo-speech (F-tech-research §13). Uses the phone's own voices.
 * - `useApplicationAudioSession: false` lets iOS mix and duck the user's music itself.
 * - On iOS, speech is silent in silent mode; the player always shows the same words on screen.
 * - Offline behaviour is not documented; check on a phone in airplane mode.
 */
import * as Speech from 'expo-speech';

/** Say a line now, replacing anything still being said. Never throws. */
export function say(text: string): void {
  try {
    Speech.stop().catch(() => {});
    Speech.speak(text, { language: 'en', rate: 1.0, useApplicationAudioSession: false });
  } catch {
    // Speech is a nice-to-have; the words are on screen anyway.
  }
}

export function stopVoice(): void {
  Speech.stop().catch(() => {});
}
