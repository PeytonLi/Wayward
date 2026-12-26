import { useState, useRef, useEffect } from "react";
import { goal, script, type Revision } from "./domain";
import { parse } from "./parser";
import { loadAudio } from "./audio";
import { report } from "./diagnostics";
import sample from "./sample.json";
import type { ConvexClient } from "convex/browser";
import { api } from "../convex/_generated/api";
export default function Speech({
  apply,
  client,
  current,
}: {
  current: Revision;
  client?: ConvexClient;
  apply: (d: Partial<Revision>) => void;
}) {
  const [text, set] = useState(script(current).join(" ")),
    [state, status] = useState(""),
    [audio, url] = useState(""),
    [words, times] = useState<{ text: string; start: number }[]>([]);
  const rec = useRef<MediaRecorder | null>(null),
    player = useRef<HTMLAudioElement>(null),
    abort = useRef(new AbortController());
  useEffect(
    () => () => {
      abort.current.abort();
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(
    () => () => {
      if (audio) URL.revokeObjectURL(audio);
    },
    [audio],
  );
  async function record() {
    if (rec.current?.state === "recording") {
      rec.current.stop();
      return;
    }
    status("Requesting microphone");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (abort.current.signal.aborted) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const m = (rec.current = new MediaRecorder(stream, {
        audioBitsPerSecond: 64000,
      }));
      m.onerror = () => {
        m.stream.getTracks().forEach((t) => t.stop());
        status("Recording failed. Type below.");
      };
      m.ondataavailable = async (e) => {
        m.stream.getTracks().forEach((t) => t.stop());
        if (abort.current.signal.aborted) return;
        url(URL.createObjectURL(e.data));
        times([]);
        set("");
        status("Transcribing");
        try {
          if (client) {
            const data = await client.action(api.speech.record, {
              audio: await e.data.arrayBuffer(),
            });
            set(data.text);
            times(data.words);
            status("Review transcript");
            return;
          }
          const response = await fetch("/speech", {
            method: "POST",
            headers: { "X-Wayward": "speech" },
            body: e.data,
            signal: abort.current.signal,
          });
          const data = await response.json();
          if (!response.ok) {
            report("speech-failure");
            return status(String(data));
          }
          set(data.text || "");
          times(data.words || []);
          status("Review transcript");
        } catch {
          report("speech-failure");
          status("Unavailable. Type directions below.");
        }
      };
      m.start();
      status("Recording");
      setTimeout(() => {
        if (m.state === "recording") m.stop();
      }, 45000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      status("Microphone unavailable. Type below.");
    }
  }
  const { patch, problem } = parse(text, current);
  return (
    <div className="speech">
      {!client && goal(current) === "oncology" && (
        <button
          onClick={async () => {
            set(sample.text);
            try {
              url(await loadAudio("/reception.wav"));
              times(sample.words);
              status("Transcribed by AssemblyAI. Tap a word to hear it.");
            } catch {
              status("Audio unavailable. The transcript is still available.");
            }
          }}
          disabled={state === "Transcribing"}
        >
          Try a sample recording
        </button>
      )}
      {(client || ["localhost", "127.0.0.1"].includes(location.hostname)) && (
        <>
          <p>
            Recording sends up to 45 seconds to AssemblyAI. Use fictional
            directions only.
          </p>
          <button
            disabled={["Transcribing", "Requesting microphone"].includes(state)}
            onClick={record}
          >
            {state === "Recording" ? "Stop & transcribe" : "Record your own"}
          </button>
        </>
      )}
      {state && <p role="status">{state}</p>}
      {audio && (
        <audio
          controls
          aria-label="Recorded directions"
          ref={player}
          src={audio}
        />
      )}
      {words.length > 0 && (
        <p className="words">
          {words.map((w, i) => (
            <button
              className="word"
              key={i}
              onClick={() => {
                const a = player.current!;
                a.currentTime = w.start / 1000;
                void a.play().catch((error) => {
                  if (error.name !== "AbortError")
                    status(
                      "Audio unavailable. The transcript is still available.",
                    );
                });
              }}
            >
              {w.text}
            </button>
          ))}
        </p>
      )}
      <textarea
        disabled={state === "Transcribing"}
        aria-label="Directions transcript"
        value={text}
        onChange={(e) => {
          set(e.target.value);
          times([]);
        }}
      />
      {patch ? (
        <button className="primary" onClick={() => apply(patch)}>
          Use these directions
        </button>
      ) : (
        <p className="note" role="status">
          {problem}
        </p>
      )}
      <button
        disabled={state === "Transcribing"}
        onClick={() => {
          set(script(current).join(" "));
          times([]);
        }}
      >
        Reset text
      </button>
    </div>
  );
}
