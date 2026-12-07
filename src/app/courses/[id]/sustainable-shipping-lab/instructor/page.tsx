import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getShippingView } from "@/lib/shippingProgress";
import { SHIPPING_SLUG } from "@/lib/shippingProtocol";
import { updateShippingLabSettings } from "@/app/games/[slug]/shippingActions";

function completionTime(time: Date) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" }).format(time) + " ET";
}

export default async function ShippingInstructorPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const [{ id }, { code }, profile] = await Promise.all([params, searchParams, getCurrentProfile()]);
  if (!profile) redirect("/login");
  if (profile.role !== "INSTRUCTOR" && profile.role !== "ADMIN") notFound();
  const match = typeof code === "string" ? /^S-([0-9A-F]{8})-F$/.exec(code.trim().toUpperCase()) : null;
  const page = await prisma.$transaction(async (db) => {
    const [owned] = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Course" WHERE "id" = ${id} AND "instructorId" = ${profile.id} FOR SHARE`;
    if (!owned) return null;
    const course = await db.course.findUniqueOrThrow({ where: { id }, select: { name: true,
      enrollments: { orderBy: { user: { email: "asc" } }, select: { userId: true, user: { select: { name: true, email: true } } } },
      shippingLab: { select: { paused: true, runs: { select: { userId: true, displayName: true, sessionCode: true, completedAt: true } } } },
    } });
    const evidence = match && course.shippingLab ? await db.shippingLabRun.findFirst({
      where: { courseId: id, sessionCode: `S-${match[1]}`, completedAt: { not: null } },
    }) : null;
    return { course, record: evidence && getShippingView(evidence, course.shippingLab!.paused).play?.appendices.first };
  });
  if (!page) notFound();
  const { course, record } = page;
  const lab = course.shippingLab;
  const roster = new Map(lab?.runs.map((run) => [run.userId, run]));
  const path = `/courses/${id}/${SHIPPING_SLUG}/instructor`;
  const changeSettings = updateShippingLabSettings.bind(null, id);
  return <div className="mx-auto w-full max-w-4xl px-6 py-12">
    <Link href={`/courses/${id}`} className="text-sm underline">{course.name}</Link>
    <h1 className="mt-3 text-3xl font-semibold">Manage Shipping Lab</h1>
    <p className="mt-2">{lab ? lab.paused ? "Paused for this section." : "Open for this section." : "The lab has not been enabled for this section."}</p>
    <form action={changeSettings} className="mt-3">
      <button className="rounded-lg border border-zinc-400 px-4 py-2 font-medium" name="mode" value={lab && !lab.paused ? "pause" : "open"}>
        {lab ? lab.paused ? "Resume lab" : "Pause lab" : "Enable lab"}
      </button>
    </form>
    {lab && <>
      <h2 className="mt-8 text-xl font-semibold">First-run records</h2>
      <p className="mt-2 text-sm">Match the student’s Canvas checkpoint code to the original saved run. Grade the memo in Canvas.</p>
      <form action={path} className="mt-4 flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm">Find a first-run code
          <input className="rounded border border-zinc-400 px-3 py-2" name="code" maxLength={12} placeholder="S-XXXXXXXX-F" defaultValue={typeof code === "string" ? code : ""} required />
        </label>
        <button className="rounded border border-zinc-400 px-4 py-2" type="submit">Find record</button>
      </form>
      {code !== undefined && (record ? <section className="mt-5" aria-label="Saved first-run evidence">
        <h3 className="font-semibold">Saved first-run evidence</h3>
        <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-zinc-300 p-4 text-sm dark:border-zinc-700">{record}</pre>
      </section> : <p className="mt-4" role="status">No completed first run in this section matches that code.</p>)}
      <div className="mt-5 overflow-x-auto" tabIndex={0} role="region" aria-label="Shipping Lab roster">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Current enrollment and first-run completion</caption>
          <thead><tr className="border-b"><th className="p-2" scope="col">Student</th><th className="p-2" scope="col">First run</th><th className="p-2" scope="col">Completed</th><th className="p-2" scope="col">First-run code</th></tr></thead>
          <tbody>{course.enrollments.map(({ userId, user }) => {
            const run = roster.get(userId);
            const runCode = run?.completedAt ? `${run.sessionCode}-F` : null;
            return <tr key={userId} className="border-b">
              <th scope="row" className="p-2 font-medium">{run?.displayName || user.name || "Name pending"}<span className="block text-xs">{user.email}</span></th>
              <td className="p-2">{run ? run.completedAt ? "Complete" : "In progress" : "Not started"}</td>
              <td className="p-2">{run?.completedAt ? <time dateTime={run.completedAt.toISOString()}>{completionTime(run.completedAt)}</time> : "—"}</td>
              <td className="p-2">{runCode ? <Link className="underline" href={`${path}?code=${runCode}`}>{runCode}</Link> : "—"}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      {!course.enrollments.length && <p className="mt-3 text-sm">No students are enrolled in this section.</p>}
    </>}
  </div>;
}
