import Link from "next/link";

export default function ShippingUnavailable() {
  return <div className="mx-auto max-w-xl space-y-4 px-6 py-12">
    <h1 className="text-2xl font-semibold">This Shipping Lab is unavailable</h1>
    <p>Check that you signed in with the right Bruce account and joined the right section. Your instructor can confirm the section link and lab access.</p>
    <Link className="underline" href="/courses">Check my courses</Link>
  </div>;
}
