import type { Metadata } from "next";
import Link from "next/link";
import { TrendChartIcon } from "@/components/GameIcons";
import { getCurrentProfile } from "@/lib/auth";
import { getForecastReorderPlay } from "@/lib/forecastReorderSessions";
import { JoinForm } from "./forms";
import { bodyClass, gamePath, headingClass, linkClass, pageClass, panelClass } from "./ui";

export const metadata: Metadata = { title: "Forecast and Reorder | Bruce" };

export default async function ForecastReorderPage() {
  const [profile, play] = await Promise.all([getCurrentProfile(), getForecastReorderPlay()]);

  return (
    <div className={pageClass}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/games" className={linkClass}>Games</Link>
        {profile?.role === "INSTRUCTOR" && (
          <Link href={gamePath + "/instructor"} className={linkClass}>Instructor</Link>
        )}
      </div>
      <header className="mt-6 flex items-start gap-4">
        <TrendChartIcon />
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Forecast and Reorder</h1>
          <p className={bodyClass + " mt-2"}>OM 521 · Week 12 checkpoint</p>
        </div>
      </header>
      <div className="mt-7 grid max-w-4xl gap-5 md:grid-cols-2">
        <section className={panelClass} aria-labelledby="join-heading">
          <h2 id="join-heading" className={headingClass}>Join your class session</h2>
          <p className={bodyClass + " mt-2"}>You can play as a guest.</p>
          <JoinForm />
          {play && (
            <Link href={gamePath + "/play"} className={linkClass + " mt-4 inline-block"}>
              Return to your game or report
            </Link>
          )}
        </section>
        <section className={panelClass} aria-labelledby="brief-heading">
          <h2 id="brief-heading" className={headingClass}>Your task</h2>
          <p className={bodyClass + " mt-2"}>
            Your supplier now takes three days to deliver. Decide how the longer wait
            affects the reorder point, then see how two policies perform.
          </p>
          <ol className={bodyClass + " mt-4 list-decimal space-y-2 pl-5"}>
            <li>Calculate a three-day moving average and two reorder points.</li>
            <li>Play five days under each policy and compare the results.</li>
            <li>Use your Bruce report to answer the Week 12 quiz in Canvas.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}
