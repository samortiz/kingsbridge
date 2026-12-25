import { useState } from "preact/hooks";
import type { PlayerId, VisibleEvent } from "@kingsbridge/shared";

// Short sounds made on the spot, so there are no files to load.

const KEY = "kingsbridge.sound";
let isOn = localStorage.getItem(KEY) !== "off";
let context: AudioContext | null = null;

/** iPhones only allow sound that a tap has started, and stop it again when the phone was locked. */
function wake(): void {
  if (!isOn) return;
  context ??= new AudioContext();
  if (context.state !== "running") void context.resume().catch(() => undefined);
}
window.addEventListener("click", wake, { capture: true });

interface Note {
  /** Hertz at the start and the end. */
  from: number;
  to?: number;
  /** Seconds. */
  at?: number;
  length: number;
  shape?: OscillatorType;
  volume?: number;
}

const card: Note[] = [{ from: 520, to: 340, length: 0.07, shape: "triangle" }];
const heal: Note[] = [{ from: 520, length: 0.12 }, { from: 780, at: 0.1, length: 0.18 }];
const tune = (...notes: number[]): Note[] => notes.map((from, i) => ({ from, at: i * 0.14, length: 0.22, shape: "triangle", volume: 1.2 }));

const SOUNDS: Partial<Record<VisibleEvent["type"], Note[]>> = {
  resourcePlayed: card,
  creaturePlayed: [...card, { from: 180, to: 240, at: 0.05, length: 0.12 }],
  enchantmentPlayed: [{ from: 440, to: 880, length: 0.25 }],
  effectPlayed: [{ from: 440, to: 880, length: 0.25 }],
  instantPlayed: [{ from: 700, to: 1100, length: 0.14, shape: "square", volume: 0.3 }],
  creatureMoved: [{ from: 260, to: 320, length: 0.08 }, { from: 260, to: 320, at: 0.12, length: 0.08 }],
  damaged: [{ from: 190, to: 60, length: 0.18, shape: "sawtooth", volume: 0.8 }],
  missed: [{ from: 500, to: 200, length: 0.25 }],
  healed: heal,
  kingHealed: heal,
  charged: [{ from: 300, to: 900, length: 0.2, shape: "square", volume: 0.3 }],
  creatureSummoned: [{ from: 300, to: 600, length: 0.1 }, { from: 450, to: 900, at: 0.09, length: 0.12 }],
  resourceMade: card,
  cardsDiscarded: [{ from: 400, to: 150, length: 0.25, shape: "triangle" }],
  creatureRaised: heal,
  creatureDied: [{ from: 260, to: 50, at: 0.12, length: 0.4, shape: "triangle" }],
  cardsDrawn: card,
  roundStarted: tune(392, 523),
};

function play(notes: Note[], start: number): void {
  const audio = context!;
  for (const { from, to = from, at = 0, length, shape = "sine", volume = 1 } of notes) {
    const time = audio.currentTime + start + at;
    const tone = audio.createOscillator();
    const level = audio.createGain();
    tone.type = shape;
    tone.frequency.setValueAtTime(from, time);
    tone.frequency.exponentialRampToValueAtTime(to, time + length);
    level.gain.setValueAtTime(0.09 * volume, time);
    level.gain.exponentialRampToValueAtTime(0.0001, time + length);
    tone.connect(level).connect(audio.destination);
    tone.start(time);
    tone.stop(time + length);
  }
}

/** Calls a player who was waiting: for a turn, or more urgently for an instant. */
export function playCall(call: "turn" | "instant"): void {
  if (!isOn || context?.state !== "running") return;
  // After the sounds of what the opponent did.
  play(call === "turn" ? tune(523, 659) : tune(784, 587, 784), 0.35);
}

/** Plays what happened. `you` decides whether the end of the game sounds happy. */
export function playSounds(events: readonly VisibleEvent[], you?: PlayerId): void {
  // While it isn't running, sounds would pile up and all play at once later.
  if (!isOn || context?.state !== "running") return;
  const heard = new Set<string>();
  let start = 0;
  for (const event of events) {
    // The same thing many times, such as an explosion, sounds once.
    if (heard.has(event.type)) continue;
    heard.add(event.type);
    const notes = event.type === "gameOver" ? (you && event.winner !== you ? tune(392, 330, 262) : tune(392, 523, 659, 784)) : SOUNDS[event.type];
    if (!notes) continue;
    play(notes, start);
    start += 0.12;
  }
}

export function SoundButton() {
  const [on, setOn] = useState(isOn);
  return (
    <button
      aria-pressed={on}
      onClick={() => {
        isOn = !on;
        localStorage.setItem(KEY, isOn ? "on" : "off");
        setOn(isOn);
      }}
    >
      Sound {on ? "on" : "off"}
    </button>
  );
}
