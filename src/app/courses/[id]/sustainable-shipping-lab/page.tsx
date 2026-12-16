import { shippingLogin } from "@/lib/shippingEntry";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { getStudentShippingLab } from "@/lib/shippingStore";
import { ShippingLab } from "@/app/games/[slug]/ShippingLab";

export default async function ShippingSectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect(shippingLogin(id));
  const section = await getStudentShippingLab(id, profile.id);
  if (!section) notFound();
  return <ShippingLab key={id} courseId={id} courseName={section.section.name} profileName={profile.name} initial={section.view} />;
}
