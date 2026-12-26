import { useRef, useState } from "react";
import { Pause, Volume2 } from "lucide-react";
import { goal, places, type Revision, type Rule } from "./domain";
const videos = import.meta.glob("../media/s17.mp4", {
  eager: true,
  query: "?url",
  import: "default",
});
const clip = Object.values(videos)[0] as string | undefined;
// Display personas for the engine's Returning, First-time and Step-free profiles.
export const people = [
  { name: "Sofia", about: "Has been here before", color: "#2b66c4" },
  { name: "Margaret", about: "First visit", color: "#d9501f" },
  { name: "Daniel", about: "Uses a wheelchair", color: "#87408f" },
];
const looks = [
  {
    skin: "#e0a780",
    hair: "M22 60Q18 14 48 14Q78 14 74 60L68 66V40Q52 38 44 27Q38 38 28 42V66Z",
    tone: "#3a2620",
  },
  {
    skin: "#b87352",
    hair: "M24 43Q18 15 46 15Q75 12 72 42Q58 33 55 24Q43 38 24 43",
    tone: "#f4efe2",
  },
  {
    skin: "#8b5a3c",
    hair: "M26 38Q24 15 48 15Q72 15 70 38Q60 27 48 28Q36 27 26 38",
    tone: "#1d1a1a",
  },
];
type Quote = { text?: string; voice?: string };
/** What this visitor would say, where a recording of it exists. */
export function quote(rule: Rule, who: number, r: Revision): Quote {
  const to = goal(r),
    named = r.sign.trim().toLowerCase() === places[to].name.toLowerCase();
  if (who === 1 && rule === "NAME" && named && to === "oncology")
    return {
      text: "My letter says Oncology. The sign says Cancer Centre. Am I in the right place?",
      voice: "margaret-oncology",
    };
  if (who === 1 && rule === "NAME" && named && to === "imaging")
    return {
      text: "My letter says Radiology. The sign says Imaging. Is that the same place?",
      voice: "margaret-radiology",
    };
  if (who === 2 && rule === "STEPS")
    return {
      text: "It says take the stairs. I use a wheelchair. How am I supposed to get up there?",
      voice: "daniel-stairs",
    };
  if (who === 2 && rule === "CLOSED")
    return {
      text: "The lift’s out of order, and the directions don’t say what to do next.",
      voice: "daniel-lift",
    };
  return {};
}
export function Portrait({ who }: { who: number }) {
  const { skin, hair, tone } = looks[who];
  return (
    <svg className="portrait" viewBox="0 0 96 96" aria-hidden="true">
      <circle cx="48" cy="48" r="48" fill={people[who].color} opacity=".2" />
      <path
        d="M12 88Q14 67 48 66Q82 67 84 88A48 48 0 0 1 12 88"
        fill={people[who].color}
      />
      {who === 1 && <circle cx="48" cy="13" r="9" fill={tone} />}
      <rect x="39" y="54" width="18" height="21" rx="8" fill={skin} />
      <rect x="27" y="22" width="42" height="43" rx="19" fill={skin} />
      <path fill={tone} d={hair} />
      <g fill="none" stroke="#2a1c17" strokeWidth="2.2" strokeLinecap="round">
        {who === 1 ? (
          <path d="M31 44a7 7 0 1 0 14 0a7 7 0 1 0-14 0M51 44a7 7 0 1 0 14 0a7 7 0 1 0-14 0M45 44h6" />
        ) : (
          <path d="M39 44v1M57 44v1" strokeWidth="4" />
        )}
        <path d="M43 56q5 3 10 0" />
      </g>
    </svg>
  );
}
export default function Visitor({ text, voice }: Quote) {
  const [failed, fail] = useState(false),
    [playing, play] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  if (!voice) return null;
  return (
    <div className="visitor" key={voice}>
      <blockquote>“{text}”</blockquote>
      {clip && voice === "margaret-oncology" && !failed ? (
        <video controls playsInline src={clip} onError={() => fail(true)}>
          <track default kind="captions" src="/s17.vtt" srcLang="en" />
        </video>
      ) : (
        <>
          <button
            className="quiet"
            onClick={() => {
              const a = audio.current!;
              if (playing) a.pause();
              else void a.play().catch(() => play(false));
            }}
          >
            {playing ? <Pause /> : <Volume2 />}
            {playing
              ? "Pause"
              : "Hear " + (voice.startsWith("daniel") ? "Daniel" : "Margaret")}
          </button>
          <audio
            ref={audio}
            preload="none"
            src={"/voice/" + voice + ".mp3"}
            onPlay={() => play(true)}
            onPause={() => play(false)}
            onEnded={() => play(false)}
          />
        </>
      )}
    </div>
  );
}
