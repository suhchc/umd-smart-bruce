
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShippingComparison } from "@/app/games/[slug]/ShippingComparison";
import { updateShippingLabSettings } from "@/app/games/[slug]/shippingActions";
import { getCurrentProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { shippingLogin } from "@/lib/shippingEntry";
import { classShippingInsights } from "@/lib/shippingInsights";
import { compactAppendix } from "@/lib/shippingLearning";
import { ROUNDS } from "@/lib/shippingModel";
import { getShippingView, type StoredShippingProgress } from "@/lib/shippingProgress";
import { SHIPPING_SLUG } from "@/lib/shippingProtocol";
import { CopyInstructorText, LabSettingsForm } from "./InstructorControls";
import { ShippingClassInsights } from "./ShippingClassInsights";

const panel = "min-w-0 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900";
const muted = "text-sm text-zinc-600 dark:text-zinc-300";
const link = "rounded-sm text-sm font-medium text-[#00274c] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-200";
const field = "min-w-0 rounded-md border border-zinc-400 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-blue-600 dark:bg-zinc-950";
const button = "self-end rounded-md bg-[#00274c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#174775] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-200 dark:text-[#00274c]";
const workload = [
  { key: "not-started", label: "Not started" },
  { key: "in-progress", label: "In progress" },
  { key: "completed", label: "Completed" },
] as const;
type RosterStatus = typeof workload[number]["key"];
type SearchValue = string | string[] | undefined;

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York",
});
function easternTime(time: Date) {
  return dateFormatter.format(time) + " ET";
}

function textParam(value: SearchValue, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

type FirstDecision = StoredShippingProgress["first"]["decisions"][number];
type RosterEntry = {
  id: string;
  name: string;
  email: string;
  status: RosterStatus;
  completedAt: Date | null;
  runCode: string | null;
  decisions: FirstDecision[];
};

function RosterRow({ student, path }: { student: RosterEntry; path: string }) {
  const { name, email, status, completedAt, runCode, decisions } = student;
  const latest = decisions.at(-1);
  const progressLabel = latest
    ? `Round ${decisions.length} ${latest.revealedAt ? "revealed" : "committed"}`
    : "First run opened";
  return <tr className="align-top max-sm:block max-sm:py-2 max-sm:[&>td]:block max-sm:[&>th]:block max-sm:[&>td]:py-1 max-sm:[&>th]:py-1 max-sm:wrap-anywhere">
    <th scope="row" className="px-3 py-3 font-medium">{name}<span className={`block font-normal ${muted}`}>{email}</span></th>
    <td className="px-3 py-3">
      {status === "completed" ? <span className="inline-block rounded bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-950 dark:bg-teal-950 dark:text-teal-100">Complete</span>
        : status === "in-progress" ? <>
          <span className="font-medium">{progressLabel}</span>
          <details className="mt-1 text-xs">
            <summary className={`cursor-pointer ${link}`}>View progress</summary>
            <ol aria-label="First-run progress by round" className="mt-1 space-y-1 text-zinc-600 dark:text-zinc-300">
              {ROUNDS.map((round) => {
                const decision = decisions[round - 1];
                return <li key={round}>Round {round} · {decision?.revealedAt ? "Revealed" : decision ? "Committed" : "Waiting"}</li>;
              })}
            </ol>
          </details>
        </> : "Not started"}
    </td>
    <td className="px-3 py-3 max-sm:empty:hidden">{completedAt ? <time dateTime={completedAt.toISOString()}><span className="sm:hidden">Completed </span>{easternTime(completedAt)}</time> : <span className="max-sm:hidden">—</span>}</td>
    <td className="px-3 py-3">{runCode ? <Link className={`${link} font-mono`} href={`${path}?code=${runCode}#shipping-record`} prefetch={false}>{runCode}<span className="sm:sr-only"> — Review evidence</span></Link> : <span className="max-sm:hidden">—</span>}</td>
  </tr>;
}

export default async function ShippingInstructorPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ code?: SearchValue; q?: SearchValue; status?: SearchValue; view?: SearchValue }>;
}) {
  const [{ id }, query, profile] = await Promise.all([params, searchParams, getCurrentProfile()]);
  if (!profile) redirect(shippingLogin(id, true));
  if (profile.role !== "INSTRUCTOR" && profile.role !== "ADMIN") notFound();
  const code = textParam(query.code, 120).toUpperCase();
  const match = /^S-([0-9A-F]{8})-F$/.exec(code);
  const search = textParam(query.q, 120);
  const status = workload.find(({ key }) => key === query.status)?.key;
  const showInsights = query.view === "insights";

  const page = await prisma.$transaction(async (db) => {
    const [owned] = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Course" WHERE "id" = ${id} AND "instructorId" = ${profile.id} FOR SHARE`;
    if (!owned) return null;
    const course = await db.course.findUniqueOrThrow({
      where: { id },
      select: {
        name: true,
        term: true,
        enrollments: {
          orderBy: { user: { email: "asc" } },
          select: { userId: true, user: { select: { name: true, email: true } } },
        },
        shippingLab: { select: { paused: true } },
      },
    });
    const lab = course.shippingLab;
    const enrolledIds = new Set(course.enrollments.map(({ userId }) => userId));
    const currentRuns = lab && enrolledIds.size ? await db.shippingLabRun.findMany({
      where: { courseId: id, userId: { in: [...enrolledIds] } },
    }) : [];
    const roster = new Map(currentRuns.map((run) => [run.userId, run]));
    const students: RosterEntry[] = course.enrollments.map(({ userId, user }) => {
      const run = roster.get(userId);
      const decisionState = run?.state as StoredShippingProgress | undefined;
      return {
        id: userId,
        name: run?.displayName || user.name || "Name pending",
        email: user.email,
        status: run ? run.completedAt ? "completed" : "in-progress" : "not-started",
        completedAt: run?.completedAt ?? null,
        runCode: run?.completedAt ? `${run.sessionCode}-F` : null,
        decisions: decisionState?.first?.decisions ?? [],
      };
    });
    // Owners may open a retained record by exact code even after enrollment ends.
    const evidence = match && lab && !showInsights ? await db.shippingLabRun.findFirst({
      where: { courseId: id, sessionCode: `S-${match[1]}`, completedAt: { not: null } },
    }) : null;
    const record = evidence && lab ? getShippingView(evidence, lab.paused).play : null;
    const insights = showInsights && lab ? classShippingInsights(enrolledIds, currentRuns
      .filter((run) => run.completedAt)
      .map((run) => ({ userId: run.userId, completedAt: run.completedAt, original: getShippingView(run, lab.paused).play?.first ?? null }))) : null;
    return {
      name: course.name, term: course.term, lab, students, insights,
      evidence: evidence && record?.first && evidence.completedAt ? {
        original: record.first,
        fullText: record.appendices.first,
        completedAt: evidence.completedAt,
        enrolled: enrolledIds.has(evidence.userId),
      } : null,
    };
  });
  if (!page) notFound();

  const { lab, students, evidence, insights } = page;
  const appendix = evidence ? compactAppendix(evidence.original) : null;
  const counts = workload.map(({ key, label }) => ({
    label, count: students.filter((student) => student.status === key).length,
  }));
  const searchLower = search.toLocaleLowerCase("en-US");
  const filtered = students.filter((student) => (!status || student.status === status) &&
    (!searchLower || student.name.toLocaleLowerCase("en-US").includes(searchLower) ||
      student.runCode?.toLowerCase().includes(searchLower)));
  const coursePath = `/courses/${encodeURIComponent(id)}`;
  const studentPath = `${coursePath}/${SHIPPING_SLUG}`;
  const path = `${studentPath}/instructor`;
  const statusLabel = lab ? lab.paused ? "Paused for this section" : "Open for this section" : "Lab setup required";
  const actionLabel = lab ? lab.paused ? "Resume lab" : "Pause lab" : "Enable lab";

  return <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8 sm:px-8">
    <header className="rounded-xl border-b-4 border-[#ffcb05] bg-[#00274c] px-5 py-5 text-white sm:px-7">
      <Link href={coursePath} className="rounded-sm text-sm font-medium text-blue-100 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{page.name}</Link>
      {page.term && <span className="ml-2 text-sm text-blue-100">· {page.term}</span>}
      <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Manage Shipping Lab</h1>
    </header>

    <section className={panel} aria-labelledby="shipping-settings">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="shipping-settings" className="text-xl font-semibold">Section settings</h2>
          <p className={`mt-1 ${muted}`}>{statusLabel}</p>
          {lab?.paused && <p className={`mt-1 ${muted}`}>Students can still review saved work.</p>}
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <LabSettingsForm saveAction={updateShippingLabSettings.bind(null, id)} mode={lab && !lab.paused ? "pause" : "open"} label={actionLabel} />
          {lab && <CopyInstructorText label="Copy student link" value={studentPath} relativeLink />}
        </div>
      </div>
      <dl aria-label="First-run progress totals" className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[{ label: "Enrolled", count: students.length }, ...counts].map(({ label, count }) => <div key={label} className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950">
          <dt className={muted}>{label}</dt>
          <dd className="text-2xl font-semibold tabular-nums">{count}</dd>
        </div>)}
      </dl>
    </section>

    {lab && <>
      <nav aria-label="Shipping Lab management" className="flex flex-wrap gap-5 px-1">
        <Link href={path} aria-current={showInsights ? undefined : "page"} className={link}>Student records</Link>
        <Link href={`${path}?view=insights`} aria-current={showInsights ? "page" : undefined} className={link} prefetch={false}>Class insights</Link>
      </nav>
      {insights ? <ShippingClassInsights insights={insights} /> : <>
        <section className={panel} aria-labelledby="shipping-lookup">
          <h2 id="shipping-lookup" className="text-xl font-semibold">First-run records</h2>
          <p className={`mt-2 ${muted}`}>Match the Canvas checkpoint code to the saved first run. Grade the memo in Canvas.</p>
          <form action={`${path}#shipping-record`} className="mt-4 flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-sm font-medium">Find a first-run code
              <input className={`${field} font-mono`} name="code" maxLength={12} placeholder="S-XXXXXXXX-F" defaultValue={code} required />
            </label>
            <button className={button} type="submit">Find record</button>
          </form>
          {query.code !== undefined && !evidence && <p id="shipping-record" className={`mt-4 ${muted}`} role="status">No completed first run in this section matches that code.</p>}
        </section>

        {evidence && <section id="shipping-record" className={`${panel} scroll-mt-4`} aria-labelledby="shipping-record-heading">
          <h2 id="shipping-record-heading" className="text-xl font-semibold">Saved first-run evidence</h2>
          <p className="mt-2 wrap-anywhere font-medium">{evidence.original.studentName} · <code>{evidence.original.attempts[0].runCode}</code></p>
          <p className={`mt-1 ${muted}`}>Completed <time dateTime={evidence.completedAt.toISOString()}>{easternTime(evidence.completedAt)}</time>
            {!evidence.enrolled && " · Retained record from a former enrollment"}
          </p>
          <div className="mt-4 space-y-2">
            {evidence.original.attempts[0].rounds.map((row) => <details key={`${evidence.original.sessionCode}/${row.round}`} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-700" open={row.round === 3}>
              <summary className="cursor-pointer font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Round {row.round} comparison</summary>
              <ShippingComparison row={row} instructor />
            </details>)}
          </div>
          <div className="mt-4">
            <CopyInstructorText key={evidence.original.sessionCode} label="Copy Appendix A" value={appendix ?? ""} />
          </div>
          <details className="mt-4">
            <summary className={`cursor-pointer ${link}`}>Show compact Appendix A</summary>
            <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap wrap-anywhere rounded bg-zinc-50 p-3 text-sm dark:bg-zinc-950">{appendix}</pre>
          </details>
          <details className="mt-3">
            <summary className={`cursor-pointer ${link}`}>Full first-run text summary</summary>
            <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap wrap-anywhere rounded bg-zinc-50 p-3 text-sm dark:bg-zinc-950">{evidence.fullText}</pre>
          </details>
        </section>}

        <section className={panel} aria-labelledby="shipping-roster-heading">
          <h2 id="shipping-roster-heading" className="text-xl font-semibold">Student progress</h2>
          <form action={path} className="mt-4 flex flex-wrap items-end gap-2">
            <label className="grid min-w-0 gap-1 text-sm font-medium">Search by student name or first-run code
              <input className={field} name="q" maxLength={120} defaultValue={search} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Completion status
              <select name="status" className={field} defaultValue={status ?? ""}>
                <option value="">All students</option>
                {workload.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <button type="submit" className={button}>Filter roster</button>
            {(status || search) && <Link href={path} className={`self-end px-2 py-2 ${link}`}>Clear filters</Link>}
          </form>
          <p className={`mt-3 ${muted}`}>Showing {filtered.length} of {students.length} enrolled.</p>
          {filtered.length > 0 && <div className="relative mt-3 overflow-x-auto rounded-md border border-zinc-200 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-zinc-700" tabIndex={0} role="region" aria-label="Shipping Lab roster">
            <table className="w-full text-left text-sm max-sm:block sm:min-w-140">
              <caption className="sr-only">Current enrollment and first-run completion</caption>
              <thead className="max-sm:sr-only bg-zinc-100 dark:bg-zinc-800"><tr>
                {["Student", "First run", "Completed", "First-run code"].map((label) => <th key={label} className="px-3 py-2" scope="col">{label}</th>)}
              </tr></thead>
              <tbody className="max-sm:block divide-y divide-zinc-200 dark:divide-zinc-700">
                {filtered.map((student) => <RosterRow key={student.id} student={student} path={path} />)}
              </tbody>
            </table>
          </div>}
          {filtered.length === 0 && <p className={`mt-2 ${muted}`}>{students.length ? "No students match these filters." : "No students are enrolled in this section."}</p>}
        </section>
      </>}
    </>}
  </div>;
}
