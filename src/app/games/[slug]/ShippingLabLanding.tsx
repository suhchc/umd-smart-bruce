import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { SHIPPING_SLUG } from "@/lib/shippingProtocol";

export async function ShippingLabLanding({ profileId }: { profileId?: string }) {
  const sections = profileId ? await prisma.shippingLab.findMany({
    where: { course: { enrollments: { some: { userId: profileId } } } },
    select: { paused: true, course: { select: { id: true, name: true, term: true } } },
    orderBy: [{ course: { term: "desc" } }, { course: { name: "asc" } }],
  }) : [];

  return <div className="mx-auto w-full max-w-3xl px-6 py-12">
    <h1 className="text-3xl font-semibold">Sustainable Shipping Lab</h1>
    <p className="mt-3">Choose how to ship three orders. Compare freight cost, emissions, and on-time delivery under different delays.</p>
    {!profileId ? <p className="mt-6"><Link className="underline" href="/login">Sign in to Bruce</Link> to see your course sections.</p>
      : sections.length === 0 ? <p className="mt-6">No Shipping Lab sections are available for your current enrollment. Check your <Link className="underline" href="/courses">Bruce courses</Link>.</p>
      : <ul className="mt-6 space-y-3" aria-label="Your Shipping Lab sections">
        {sections.map(({ course, paused }) => <li key={course.id} className="rounded-lg border border-zinc-300 p-4 dark:border-zinc-700">
          <Link className="font-semibold underline" href={`/courses/${course.id}/${SHIPPING_SLUG}`}>{course.name}</Link>
          <p className="mt-1 text-sm">{course.term}{paused ? " · Paused, saved evidence available" : ""}</p>
        </li>)}
      </ul>}
  </div>;
}
