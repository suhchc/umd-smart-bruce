import Link from "next/link";
import type { Profile } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SHIPPING_SLUG } from "@/lib/shippingProtocol";
import { shippingEntryLabel, shippingLogin } from "@/lib/shippingEntry";

const card = "mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-300 p-4 dark:border-zinc-700";
const action = "rounded-md bg-[#00274c] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900 dark:bg-blue-200 dark:text-[#00274c]";

export async function ShippingLabLanding({ profile }: { profile: Pick<Profile, "id" | "role"> | null }) {
  const canTeach = profile && (profile.role === "INSTRUCTOR" || profile.role === "ADMIN");
  const owned = canTeach ? await prisma.course.findMany({
    where: { instructorId: profile.id },
    select: { id: true, name: true, term: true, shippingLab: { select: { paused: true } } },
    orderBy: { createdAt: "desc" },
  }) : [];
  const sections = profile ? await prisma.shippingLab.findMany({
    where: { course: { enrollments: { some: { userId: profile.id } } } },
    select: { paused: true, course: { select: { id: true, name: true, term: true } },
      runs: { where: { userId: profile.id }, select: { completedAt: true } } },
    orderBy: [{ course: { term: "desc" } }, { course: { name: "asc" } }],
  }) : [];

  return <div className="mx-auto w-full max-w-3xl px-6 py-12">
    <h1 className="text-3xl font-semibold">Sustainable Shipping Lab</h1>
    <p className="mt-3">Ship three apparel orders. Weigh total cost, freight emissions and delivery risk as conditions change.</p>
    {canTeach && <section className="mt-8" aria-labelledby="teaching">
      <h2 className="text-xl font-semibold" id="teaching">Manage my sections</h2>
      {!owned.length && <p className="mt-2">You have no sections yet. <Link href="/courses" className="underline">Go to Courses</Link> to create one.</p>}
      <ul>{owned.map(course => <li key={course.id} className={card}>
        <div><strong>{course.name}</strong><p className="text-sm">{course.term} · {!course.shippingLab ? "Not enabled" : course.shippingLab.paused ? "Paused" : "Open"}</p></div>
        <Link className={action} href={`/courses/${course.id}/${SHIPPING_SLUG}/instructor`}>Manage Shipping Lab<span className="sr-only"> for {course.name}</span></Link>
      </li>)}</ul>
    </section>}
    {!profile ? <p className="mt-6"><Link className="underline" href={shippingLogin()}>Sign in to Bruce</Link> to see your sections.</p>
      : (sections.length > 0 || !canTeach) && <section className="mt-8" aria-labelledby="learning">
        <h2 className="text-xl font-semibold" id="learning">My enrolled sections</h2>
        {!sections.length && <p className="mt-3">No lab is available for your enrollment. Check <Link className="underline" href="/courses">Courses</Link> to join with your course code, or contact your instructor to check access.</p>}
        <ul>{sections.map(({ course, paused, runs }) => <li key={course.id} className={card}>
          <div><strong>{course.name}</strong><p className="text-sm">{course.term}{paused ? " · Paused" : ""}</p></div>
          <Link className={action} href={`/courses/${course.id}/${SHIPPING_SLUG}`}>{shippingEntryLabel(paused, runs[0])}<span className="sr-only"> for {course.name}</span></Link>
        </li>)}</ul>
      </section>}
  </div>;
}
