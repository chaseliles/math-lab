import Link from "next/link";
import { PublicShell } from "@/components/layout/Shell";
import { LandContestCarousel } from "@/components/landing/LandContestCarousel";
import "@/app/landing.css";

const STEPS = [
  {
    n: "01",
    t: "Join the course",
    d: "Log in with the account your coach created. Add a join code under Account if you still need the class.",
  },
  {
    n: "02",
    t: "Train the contest",
    d: "Learn, drill, or sit a full mock with official timing and scoring — math first, then the rest of the academic forms.",
  },
  {
    n: "03",
    t: "See where you stand",
    d: "Accuracy by topic, missed items, shortcuts, and the class board your coach watches.",
  },
] as const;

export default function HomePage() {
  return (
    <PublicShell>
      <section className="land-hero">
        <div>
          <p className="land-kicker">Contest math practice</p>
          <h1>
            Math Lab
            <br />
            for the room.
          </h1>
          <p className="land-lede">
            Topic work, timed mocks, and a class board. Number Sense,
            Calculator, and Mathematics — plus Science, Accounting, CS written,
            Current Issues, Lit Crit, Social Studies, and Spelling. Coaches
            add their own problems; no question bank is bundled.
          </p>
          <div className="land-hero-actions">
            <Link href="/login" className="land-cta land-cta-lg">
              Log in
            </Link>
            <Link href="/forgot-password" className="land-cta land-cta-ghost land-cta-lg">
              Forgot password
            </Link>
          </div>
          <p className="land-note">
            Accounts come from your coach. Ask them to add you to the roster
            if you do not have a login yet.
          </p>
        </div>

        <LandContestCarousel />
      </section>

      <section className="land-band">
        <h2>From join code to meet day</h2>
        <div className="land-steps">
          {STEPS.map((s) => (
            <div key={s.n} className="land-step">
              <span>{s.n}</span>
              <div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="land-band">
        <div className="land-split">
          <div>
            <p className="land-kicker">Athletes</p>
            <h2>Practice that feels like the contest</h2>
            <ul className="land-list">
              <li>
                <strong>Learn / Drill / Speed / Mock</strong>
                Wiki on in Learn. Clock and scoring on in Mock. Same bank.
              </li>
              <li>
                <strong>Shortcuts</strong>
                Mental-math techniques, searchable, coach-approved before they
                go live.
              </li>
              <li>
                <strong>Progress</strong>
                Accuracy by topic and one-tap train links from weak spots.
              </li>
            </ul>
            <div className="land-modes">
              <span className="land-mode">Learn</span>
              <span className="land-mode">Drill</span>
              <span className="land-mode">Speed</span>
              <span className="land-mode">Mock</span>
            </div>
          </div>
          <div>
            <p className="land-kicker">Coaches</p>
            <h2>Run the room, not a worksheet pile</h2>
            <ul className="land-list">
              <li>
                <strong>Class board</strong>
                Mastery map and ranking for the period — who is hot, who needs
                help.
              </li>
              <li>
                <strong>Your packets, your class</strong>
                Import your own practice packets into your course. No shared
                public bank.
              </li>
              <li>
                <strong>Roster and grades</strong>
                Sessions, overrides, join codes, and student view.
              </li>
            </ul>
            <p style={{ marginTop: "1.25rem" }}>
              <Link href="/login" className="land-cta land-cta-ghost">
                Coach login
              </Link>
            </p>
          </div>
        </div>
      </section>

      <footer className="land-foot">
        <p>
          Independent practice tool for classroom use. Not affiliated with or
          endorsed by any contest organizer.
        </p>
      </footer>
    </PublicShell>
  );
}
