import { useState } from "react";
import { Download, FileUp } from "lucide-react";
import {
  examples,
  places,
  type Place,
  type Revision,
  type Side,
} from "./domain";
import { readLetters, writeLetter } from "./parser";
import { Dots } from "./Visitor";
const starter = (Object.keys(places) as Place[])
  .map((p) => writeLetter(examples(p).A))
  .join("\n");
/** Every letter a hospital sends, tested in one go. */
export default function Batch({
  closed,
  open,
}: {
  closed: Side[];
  open: (r: Revision) => void;
}) {
  const [text, set] = useState(starter);
  const letters = readLetters(text, closed),
    failing = letters.filter((x) => x.results?.some((y) => !y.arrived)),
    fixable = failing.filter((x) => x.fix),
    good = letters.filter((x) => x.results?.every((y) => y.arrived)).length;
  function fix() {
    let at = 0;
    const header = /^"?department/i.test(text.trimStart());
    set(
      text
        .split(/\r?\n/)
        .filter((l) => l.trim())
        .map((line, i) => {
          if (header && i === 0) return line;
          const x = letters[at++];
          return x?.fix && x.results!.some((y) => !y.arrived)
            ? writeLetter(x.fix)
            : line;
        })
        .join("\n"),
    );
  }
  function save() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(["\ufeffDepartment,Directions\n" + text], { type: "text/csv" }),
    );
    link.download = "directions.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <article className="batch">
      <p>One letter per line: department, then directions.</p>
      <textarea
        aria-label="Letters"
        spellCheck={false}
        wrap="off"
        value={text}
        onChange={(e) => set(e.target.value)}
      />
      <h3 role="status">
        {good} of {letters.length} work for everyone
      </h3>
      <ul>
        {letters.map((x, i) => (
          <li key={i}>
            <b>{x.name}</b>
            {x.results ? (
              <>
                <Dots results={x.results} />
                <button onClick={() => open(x.revision!)}>See why</button>
              </>
            ) : (
              <small>{x.problem}</small>
            )}
          </li>
        ))}
      </ul>
      {fixable.length > 0 && (
        <button className="primary" onClick={fix}>
          Fix {fixable.length === 1 ? "1 letter" : `${fixable.length} letters`}
        </button>
      )}
      <div className="pair">
        <label className="button">
          <FileUp /> Open a file
          <input
            className="sr"
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file)
                set(
                  (await file.slice(0, 200000).text()).replace(/^\ufeff/, ""),
                );
            }}
          />
        </label>
        <button onClick={save}>
          <Download /> Save
        </button>
      </div>
    </article>
  );
}
