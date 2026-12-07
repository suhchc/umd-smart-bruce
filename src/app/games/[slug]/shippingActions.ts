"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { ShippingRuleError, validateShippingCommand } from "@/lib/shippingProgress";
import { SHIPPING_SLUG, type ShippingResponse } from "@/lib/shippingProtocol";
import { setShippingLabPaused, updateStudentShippingLab } from "@/lib/shippingStore";

export async function shippingCommand(courseId: string, input: unknown): Promise<ShippingResponse> {
  const profile = await getCurrentProfile();
  if (!profile) return { ok: false, accessDenied: true, error: "Sign in to Bruce to use your saved lab." };
  if (typeof courseId !== "string" || courseId.length > 128) return { ok: false, error: "Invalid course section." };
  try {
    return await updateStudentShippingLab(courseId, profile, validateShippingCommand(input));
  } catch (error) {
    if (error instanceof ShippingRuleError) return { ok: false, error: error.message };
    console.error("Shipping Lab could not save or load progress", error instanceof Error ? error.name : "Unexpected error");
    return { ok: false, error: "Bruce could not confirm this step. Try again to see your saved progress." };
  }
}

export async function updateShippingLabSettings(courseId: string, data: FormData) {
  const profile = await getCurrentProfile();
  const mode = data.get("mode");
  if (!profile || !["INSTRUCTOR", "ADMIN"].includes(profile.role) ||
      (mode !== "pause" && mode !== "open") ||
      !await setShippingLabPaused(courseId, profile.id, mode === "pause")) notFound();
  revalidatePath(`/courses/${courseId}`);
  revalidatePath(`/courses/${courseId}/${SHIPPING_SLUG}/instructor`);
  revalidatePath(`/games/${SHIPPING_SLUG}`);
}
