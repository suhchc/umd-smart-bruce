
"use client";

import { useActionState, useId, useRef, useState } from "react";

const button = "rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 dark:border-zinc-600 dark:hover:bg-zinc-800";

export function LabSettingsForm({ saveAction, mode, label }: {
  saveAction: (state: { message: string; ok: boolean }, data: FormData) => Promise<{ message: string; ok: boolean }>;
  mode: "pause" | "open";
  label: string;
}) {
  const [state, action, pending] = useActionState(saveAction, { message: "", ok: true });
  return <form action={action} className="space-y-2">
    <input type="hidden" name="mode" value={mode} />
    <button type="submit" className={button} disabled={pending}>
      {pending ? "Saving…" : label}
    </button>
    {state.message && <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-sm" : "text-sm text-red-700 dark:text-red-300"}>
      {state.message}
    </p>}
  </form>;
}

export function CopyInstructorText({ label, value, relativeLink = false }: {
  label: string;
  value: string;
  relativeLink?: boolean;
}) {
  const [status, setStatus] = useState("");
  const [fallback, setFallback] = useState("");
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  async function copy() {
    const text = relativeLink ? new URL(value, window.location.origin).href : value;
    try {
      await navigator.clipboard.writeText(text);
      setFallback("");
      setStatus("Copied.");
    } catch {
      setFallback(text);
      setStatus("Clipboard access is unavailable. Select and copy the text below.");
    }
  }

  return <div className="space-y-2">
    <button type="button" className={button} onClick={copy}>{label}</button>
    <p aria-live="polite" className={status ? "text-sm" : "sr-only"}>{status}</p>
    {fallback && <>
      <label className="sr-only" htmlFor={id}>{label} manually</label>
      <textarea
        ref={fallbackRef}
        id={id}
        className="w-full rounded-md border border-zinc-400 p-2 text-sm dark:bg-zinc-950"
        readOnly
        rows={relativeLink ? 2 : 6}
        onFocus={() => fallbackRef.current?.select()}
        value={fallback}
      />
    </>}
  </div>;
}
