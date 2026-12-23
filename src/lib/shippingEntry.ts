import { SHIPPING_SLUG } from "./shippingProtocol";

export function shippingLogin(courseId?: string, instructor = false) {
  const next = courseId
    ? `/courses/${encodeURIComponent(courseId)}/${SHIPPING_SLUG}${instructor ? "/instructor" : ""}`
    : `/games/${SHIPPING_SLUG}`;
  return "/login?next=" + encodeURIComponent(next);
}

// Accept only canonical Bruce lab destinations. Other login flows keep the home page.
export function shippingDestination(next: string | null) {
  if (next === `/games/${SHIPPING_SLUG}`) return next;
  if (next && /^\/courses\/[A-Za-z0-9_-]{1,128}\/sustainable-shipping-lab(?:\/instructor)?$/.test(next)) return next;
  return "/";
}

export function shippingEntryLabel(paused: boolean, run?: { completedAt: Date | null } | null) {
  if (run?.completedAt) return "Review completed lab";
  if (paused) return run ? "View saved work" : "View paused lab";
  return run ? "Resume lab" : "Start lab";
}
