"use client";

import { type FormEvent, useActionState, useRef, useState } from "react";
import {
  FORECAST_REORDER_CASE,
  FORECAST_REORDER_FORECAST,
  FORECAST_REORDER_POLICIES,
  type Policy,
} from "@/lib/forecastReorderTypes";
import { advanceForecastReorderRun, startForecastReorderRun } from "../actions";
import { FormError } from "../forms";
import { bodyClass, buttonClass, headingClass, inputClass, panelClass, policyLabels } from "../ui";

const fields = [
  {
    name: "forecast",
    label: "Three-day moving average (units per day)",
    value: FORECAST_REORDER_FORECAST,
    hint: "Average only the three most recent days.",
  },
  {
    name: "original",
    label: "Original reorder point (units)",
    value: FORECAST_REORDER_POLICIES.original,
    hint: "Use the original supplier lead time and your daily forecast.",
  },
  {
    name: "revised",
    label: "Revised reorder point (units)",
    value: FORECAST_REORDER_POLICIES.revised,
    hint: "Use the new supplier lead time and your daily forecast.",
  },
] as const;

export function RunSetup({ completed }: { completed: Policy[] }) {
  const [checked, setChecked] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const setupHeading = useRef<HTMLHeadingElement>(null);
  const choices = (Object.keys(FORECAST_REORDER_POLICIES) as Policy[])
    .filter((policy) => !completed.includes(policy));

  function checkCalculations(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const incorrect = fields.filter(({ name, value }) => Number(form.get(name)) !== value);
    setErrors(incorrect.map(({ name }) => name));

    if (incorrect.length === 0) {
      setChecked(true);
      requestAnimationFrame(() => setupHeading.current?.focus());
    } else {
      event.currentTarget.querySelector<HTMLInputElement>("input[name='" + incorrect[0].name + "']")?.focus();
    }
  }

  if (checked || completed.length > 0) {
    return <StartRunForm choices={choices} setupHeading={setupHeading} />;
  }

  return (
    <section className={panelClass} aria-labelledby="calculations-heading">
      <h2 id="calculations-heading" className={headingClass}>Forecast and set the reorder points</h2>
      <p className={bodyClass + " mt-2"}>
        Use the last three days of demand to forecast units per day. Multiply that forecast by the
        lead time and add the safety buffer to find each reorder point.
      </p>
      <p className={bodyClass + " mt-2 lg:hidden"}>
        The lead time was {FORECAST_REORDER_CASE.originalLeadTime} days and is now {FORECAST_REORDER_CASE.actualLeadTime} days.
        The safety buffer is {FORECAST_REORDER_CASE.safetyStock} units.
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FORECAST_REORDER_CASE.history.map((units, index) => (
          <div key={index} className="rounded-lg bg-zinc-100 px-3 py-2 dark:bg-zinc-900">
            <dt className={bodyClass}>{index === FORECAST_REORDER_CASE.history.length - 1 ? "Most recent day" : `${FORECAST_REORDER_CASE.history.length - 1 - index} days earlier`}</dt>
            <dd className="mt-1 font-semibold tabular-nums">{units} units</dd>
          </div>
        ))}
      </dl>
      <form onSubmit={checkCalculations} className="mt-5 flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {fields.map(({ name, label, hint }) => (
            <div key={name}>
              <label htmlFor={name} className="block text-sm font-medium">{label}</label>
              <input
                id={name}
                name={name}
                type="number"
                min={0}
                step={1}
                required
                aria-invalid={errors.includes(name) ? true : undefined}
                aria-describedby={errors.includes(name) ? name + "-hint" : undefined}
                className={inputClass + " mt-2"}
              />
              {errors.includes(name) && (
                <p id={name + "-hint"} className="mt-1 text-sm text-red-700 dark:text-red-400">{hint}</p>
              )}
            </div>
          ))}
        </div>
        {errors.length > 0 && <FormError error="Check the highlighted calculations and try again." />}
        <button type="submit" className={buttonClass}>Check calculations</button>
      </form>
    </section>
  );
}

function StartRunForm({
  choices,
  setupHeading,
}: {
  choices: Policy[];
  setupHeading: React.RefObject<HTMLHeadingElement | null>;
}) {
  const [state, submit, pending] = useActionState(startForecastReorderRun, {});
  const remaining = choices.length === 1 ? choices[0] : null;

  return (
    <section className={panelClass} aria-labelledby="start-heading">
      <h2 id="start-heading" ref={setupHeading} tabIndex={-1} className={headingClass}>
        {remaining ? "Start the second run" : "Choose your first policy"}
      </h2>
      <p className={bodyClass + " mt-2"}>
        {remaining
          ? "The second run starts with the same stock and faces the same demand. Only the reorder point changes."
          : `Your forecast is ${FORECAST_REORDER_FORECAST} units per day. Try either reorder point first, then play the other to unlock the comparison.`}
      </p>
      <form action={submit} className="mt-4 flex flex-col items-start gap-5">
        {remaining ? (
          <>
            <input type="hidden" name="policy" value={remaining} />
            <p className="font-semibold">{policyLabels[remaining]} · {FORECAST_REORDER_POLICIES[remaining]} units</p>
          </>
        ) : (
          <fieldset className="w-full">
            <legend className="text-sm font-medium">Reorder point to try</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {choices.map((policy) => (
                <label key={policy} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md border border-zinc-300 p-3 text-sm dark:border-zinc-700">
                  <input type="radio" name="policy" value={policy} required />
                  {policyLabels[policy]} · {FORECAST_REORDER_POLICIES[policy]} units
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <fieldset>
          <legend className="text-sm font-medium">Will this policy leave any requests unfilled?</legend>
          <div className="mt-1 flex flex-wrap gap-x-5">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input type="radio" name="prediction" value="shortage" required /> Yes
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input type="radio" name="prediction" value="no-shortage" required /> No
            </label>
          </div>
        </fieldset>
        <FormError error={state.error} />
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Starting…" : "Start run"}
        </button>
      </form>
    </section>
  );
}

export function AdvanceRunForm({ policy, day }: { policy: Policy; day: number }) {
  const [state, submit, pending] = useActionState(advanceForecastReorderRun, {});

  return (
    <form action={submit} className="mt-5 flex flex-col items-start gap-3">
      <input type="hidden" name="policy" value={policy} />
      <input type="hidden" name="day" value={day} />
      <FormError error={state.error} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Updating…" : `Run Day ${day + 1}`}
      </button>
    </form>
  );
}
