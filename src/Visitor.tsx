import { useState } from "react";
import { Headphones } from "lucide-react";
import { loadAudio } from "./audio";
const videos = import.meta.glob("../media/s17.mp4", {
  eager: true,
  query: "?url",
  import: "default",
});
const clip = Object.values(videos)[0] as string | undefined;
export default function Visitor() {
  const [failed, fail] = useState(false),
    [audio, setAudio] = useState("");
  return (
    <div className="visitor">
      <div className="portrait">
        <svg viewBox="0 0 96 96" aria-hidden="true">
          <circle cx="48" cy="48" r="47" fill="#f2ce91" />
          <path d="M8 96Q11 66 48 65Q85 66 88 96" fill="#245d56" />
          <path d="M26 56Q11 24 40 17Q48 1 62 15Q86 28 69 61" fill="#e2edea" />
          <rect x="39" y="53" width="18" height="21" rx="8" fill="#995442" />
          <rect x="27" y="22" width="42" height="43" rx="19" fill="#b87352" />
          <path
            fill="#f9f2dc"
            d="M24 43Q18 15 46 15Q75 12 72 42Q58 33 55 24Q43 38 24 43"
          />
          <g fill="none" stroke="#203c3a" strokeWidth="2">
            <circle cx="38" cy="44" r="7" />
            <circle cx="58" cy="44" r="7" />
            <path d="M45 44h6M43 56q5-3 10 0" />
          </g>
        </svg>
      </div>
      <div>
        <small>FICTIONAL VISITOR · JUNCTION S17</small>
        <blockquote>
          “My letter says Oncology. The sign says Cancer Centre. Am I in the
          right place?”
        </blockquote>
        {clip && !failed ? (
          <video controls playsInline src={clip} onError={() => fail(true)}>
            <track default kind="captions" src="/s17.vtt" srcLang="en" />
          </video>
        ) : (
          <details
            onToggle={(e) => {
              if (e.currentTarget.open && !audio)
                // Fall back to the plain file, which plays but cannot seek.
                loadAudio("/visitor.wav").then(setAudio, () =>
                  setAudio("/visitor.wav"),
                );
            }}
          >
            <summary>
              <Headphones size={16} /> Hear the visitor
            </summary>
            {audio && <audio controls src={audio} />}
          </details>
        )}
      </div>
    </div>
  );
}
