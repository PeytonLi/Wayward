import { useState } from "react";
import { ArrowRight, ArrowUpRight, Check, X } from "lucide-react";
import { A, B, run, script, type Revision } from "./domain";
import { people, Portrait } from "./Visitor";
const nhs =
  "https://assets.publishing.service.gov.uk/media/5a75803740f0b6397f35eeb1/Wayfinding.pdf";
const review = "https://pmc.ncbi.nlm.nih.gov/articles/PMC4287692/";
/** One line of directions and what it did to three people, from the real engine. */
function Outcome({ r, label }: { r: Revision; label: string }) {
  const results = run(r),
    good = results.every((x) => x.arrived);
  return (
    <figure className={good ? "outcome yes" : "outcome"}>
      <figcaption>{label}</figcaption>
      <ol>
        {script(r).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <div className="trio">
        {results.map((x, i) => (
          <span key={i}>
            <Portrait who={i} />
            <em className={x.arrived ? "good" : "bad"}>
              {x.arrived ? <Check /> : <X />}
              {people[i].name} {x.arrived ? "arrives" : "doesn’t"}
            </em>
          </span>
        ))}
      </div>
    </figure>
  );
}
const inputs = [
  ["asks", "People who ask staff the way, each day", 5, 300, 5],
  ["minutes", "Minutes each one takes", 1, 15, 1],
  ["wage", "Staff cost per hour, in dollars", 15, 100, 5],
] as const;
/** Plain arithmetic on the reader's own numbers. */
function Cost() {
  const [n, set] = useState({ asks: 60, minutes: 3, wage: 30 });
  const hours = Math.round((n.asks * n.minutes * 365) / 60);
  return (
    <div className="cost">
      <div>
        {inputs.map(([key, label, min, max, step]) => (
          <label key={key}>
            <span>
              {label} <b>{n[key]}</b>
            </span>
            <input
              type="range"
              {...{ min, max, step }}
              value={n[key]}
              onChange={(e) => set({ ...n, [key]: Number(e.target.value) })}
            />
          </label>
        ))}
      </div>
      <p aria-live="polite">
        <strong>${(hours * n.wage).toLocaleString("en-US")}</strong>a year, or{" "}
        {hours.toLocaleString("en-US")} staff hours spent pointing the way
      </p>
    </div>
  );
}
export default function Why() {
  const start = (
    <a className="button go" href="/">
      Watch three people try <ArrowRight />
    </a>
  );
  return (
    <div className="why-page">
      <header>
        <a className="brand" href="/">
          <span>
            <ArrowUpRight />
          </span>
          Wayward
        </a>
        <a className="button" href="/">
          Try it
        </a>
      </header>
      <main>
        <section className="names">
          <h1>Three names. One room. Someone gets lost.</h1>
          <div className="trail">
            <figure className="said">
              <figcaption>The doctor says</figcaption>
              <p>“Go for an X-ray.”</p>
            </figure>
            <figure className="letter">
              <figcaption>The letter says</figcaption>
              <p>
                Please attend <b>Radiology</b>
              </p>
            </figure>
            <figure className="hung">
              <figcaption>The sign says</figcaption>
              <p>← Diagnostic Imaging</p>
            </figure>
          </div>
          <p className="lead">
            Wayward tests your directions on people who have never been there,
            before you send them to someone who hasn’t.
          </p>
          {start}
          <small>
            Example from <a href={nhs + "#page=42"}>NHS wayfinding guidance</a>.
          </small>
        </section>
        <section>
          <h2>Everyone who checks the directions already knows the way</h2>
          <p>
            So nobody notices the word that isn’t on any sign, or the stairs a
            wheelchair can’t use. Wayward follows them word for word, as three
            different people.
          </p>
          <div className="pair-up">
            <Outcome r={A} label="As written" />
            <Outcome r={B} label="After one click" />
          </div>
        </section>
        <section className="dark">
          <h2>Getting lost is expensive</h2>
          <p>
            A researcher put the cost at one US hospital at{" "}
            <b>$220,000 a year</b>, in a{" "}
            <a href={review}>1990 estimate that is still cited</a>. The{" "}
            <a href={nhs + "#page=23"}>NHS</a> says why: patients arrive late,
            and staff stop work to give directions.
          </p>
          <h3>Try your own numbers</h3>
          <Cost />
        </section>
        <section>
          <h2>Where it fits in your week</h2>
          <dl>
            <div>
              <dt>Before letters go out</dt>
              <dd>
                Test every template at once and fix the ones that fail. Print
                them in four languages.
              </dd>
            </div>
            <div>
              <dt>When a lift breaks</dt>
              <dd>
                Switch it off and see which directions stop working. Get a route
                that avoids it.
              </dd>
            </div>
            <div>
              <dt>When someone still gets lost</dt>
              <dd>
                They scan a code on the wall. You see where it happened, live.
              </dd>
            </div>
            <div>
              <dt>In your own building</dt>
              <dd>
                <a href="/plan">Draw it over your floor plan</a> and test that.
              </dd>
            </div>
          </dl>
        </section>
        <section className="last">
          <h2>Find the wrong turn before a patient does</h2>
          {start}
          <small>
            Wayward is a simulation. It finds problems in directions and signs.
            It doesn’t certify a building as accessible or replace asking real
            visitors.
          </small>
        </section>
      </main>
    </div>
  );
}
