"use client";

import { useActionState, useState } from "react";
import {
  createForecastReorderSession,
  joinForecastReorder,
  setForecastReorderSessionStatus,
} from "./actions";
import {
  bodyClass,
  buttonClass,
  errorClass,
  inputClass,
  secondaryClass,
} from "./ui";

export function FormError({ error }: { error?: string }) {
  return error ? <p className={errorClass} role="alert">{error}</p> : null;
}

export function JoinForm() {
  const [state, submit, pending] = useActionState(joinForecastReorder, {});
  const [code, setCode] = useState("");

  return (
    <form action={submit} className="mt-5 flex flex-col items-start gap-4">
      <div className="w-full">
        <label htmlFor="forecast-code" className="block text-sm font-medium">Join code</label>
        <p id="forecast-code-help" className={bodyClass}>Enter the six characters from your Canvas checkpoint.</p>
        <input
          id="forecast-code"
          name="code"
          type="text"
          value={code}
          onChange={(event) => setCode(event.target.value.trim().toUpperCase())}
          maxLength={6}
          minLength={6}
          pattern="[A-Z0-9]{6}"
          title="Use six letters or numbers"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          aria-describedby="forecast-code-help"
          aria-invalid={state.error ? true : undefined}
          className={inputClass + " mt-2 max-w-56 font-mono tracking-widest"}
        />
      </div>
      <FormError error={state.error} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Joining…" : "Join game"}
      </button>
    </form>
  );
}

export function CreateSessionForm() {
  const [state, submit, pending] = useActionState(createForecastReorderSession, {});
  const [name, setName] = useState("");

  return (
    <form action={submit} className="mt-4 flex max-w-lg flex-col items-start gap-3">
      <label className="w-full text-sm font-medium">
        Session name
        <input
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={100}
          placeholder="OM 521 Week 12"
          required
          className={inputClass + " mt-2"}
        />
      </label>
      <FormError error={state.error} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Creating…" : "Create session"}
      </button>
    </form>
  );
}

export function SessionStatusForm({ sessionId, isOpen }: { sessionId: string; isOpen: boolean }) {
  const [state, submit, pending] = useActionState(setForecastReorderSessionStatus, {});

  return (
    <form action={submit} className="flex flex-col items-start gap-2">
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="status" value={isOpen ? "closed" : "open"} />
      <button type="submit" disabled={pending} className={secondaryClass}>
        {pending ? "Saving…" : isOpen ? "Close session" : "Reopen session"}
      </button>
      <FormError error={state.error} />
    </form>
  );
}

export function CopyCode({ code }: { code: string }) {
  const [message, setMessage] = useState("");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Code copied.");
    } catch {
      setMessage("Select and copy the code shown.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <code className="select-all rounded-md bg-zinc-100 px-3 py-2 text-lg font-semibold tracking-widest dark:bg-zinc-900">
          {code}
        </code>
        <button type="button" onClick={copyCode} className={secondaryClass}>
          Copy code
        </button>
      </div>
      {message && <p className={bodyClass + " mt-2"} role="status">{message}</p>}
    </div>
  );
}
