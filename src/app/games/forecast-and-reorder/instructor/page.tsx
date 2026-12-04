import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/auth";
import { getForecastReorderInstructorSessions } from "@/lib/forecastReorderSessions";
import { CopyCode, CreateSessionForm, SessionStatusForm } from "../forms";
import { bodyClass, gamePath, headingClass, linkClass, pageClass, panelClass } from "../ui";

export const metadata: Metadata = { title: "Forecast and Reorder Instructor | Bruce" };

export default async function ForecastReorderInstructorPage() {
  const sessions = await getForecastReorderInstructorSessions();

  if (sessions === null) {
    const profile = await getCurrentProfile();
    return (
      <div className={pageClass}>
        <Link href={gamePath} className={linkClass}>Forecast and Reorder</Link>
        <h1 className="mt-6 text-2xl font-semibold">Instructor access required</h1>
        <p className={bodyClass + " mt-2"}>Session setup is available to signed-in Bruce instructors.</p>
        {!profile && <Link href="/login" className={linkClass + " mt-4 inline-block"}>Log in to Bruce</Link>}
      </div>
    );
  }

  return (
    <div className={pageClass}>
      <Link href={gamePath} className={linkClass}>Forecast and Reorder</Link>
      <h1 className="mt-6 text-2xl font-semibold sm:text-3xl">Instructor sessions</h1>
      <p className={bodyClass + " mt-2"}>
        Create a session and add its join code to the Week 12 Canvas checkpoint.
        Students play individually and submit their answers in Canvas.
      </p>
      <section className={panelClass + " mt-6 max-w-xl"} aria-labelledby="create-heading">
        <h2 id="create-heading" className={headingClass}>New session</h2>
        <CreateSessionForm key={sessions.length} />
      </section>
      <section className="mt-8" aria-labelledby="sessions-heading">
        <h2 id="sessions-heading" className={headingClass}>Your sessions</h2>
        {sessions.length === 0 ? (
          <p className={bodyClass + " mt-2"}>Create your first session to get a join code.</p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {sessions.map((session) => (
              <li key={session.id} className={panelClass + " min-w-0"}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="min-w-0 break-words font-semibold">{session.name}</h3>
                  <span className={bodyClass} role="status">{session.isOpen ? "Open" : "Closed"}</span>
                </div>
                <p className={bodyClass + " mt-1 break-words"}>Case version {session.caseVersion}</p>
                <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
                  <CopyCode code={session.code} />
                  <SessionStatusForm sessionId={session.id} isOpen={session.isOpen} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
