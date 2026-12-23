export type SoundCue = "click" | "action" | "error" | "question" | "success";
type Note = [from: number, to: number, delay: number, length: number, type: OscillatorType];
// The previous site's sounds, made in the browser so there is no audio file to load.
const cues: Record<SoundCue, Note[]> = {
  click: [[550, 550, 0, .08, "sine"]],
  action: [[320, 560, 0, .18, "triangle"]],
  error: [[160, 160, 0, .25, "sawtooth"]],
  question: [[400, 650, 0, .18, "sine"]],
  success: [523.25, 659.25, 783.99, 1046.5].map((pitch, index): Note => [pitch, pitch, index * .1, .25, "sine"]),
};

export function playCue(context: AudioContext, cue: SoundCue) {
  for (const [from, to, delay, length, type] of cues[cue]) {
    const start = context.currentTime + delay, tone = context.createOscillator(), volume = context.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(from, start); tone.frequency.linearRampToValueAtTime(to, start + length);
    volume.gain.setValueAtTime(.1, start); volume.gain.exponentialRampToValueAtTime(.01, start + length);
    tone.connect(volume).connect(context.destination);
    tone.start(start); tone.stop(start + length);
  }
}
