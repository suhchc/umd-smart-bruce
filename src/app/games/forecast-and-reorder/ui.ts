export const gamePath = "/games/forecast-and-reorder";

export const pageClass = "mx-auto w-full max-w-5xl px-5 py-9 sm:px-6 sm:py-12";
export const panelClass = "rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950 sm:p-6";
export const bodyClass = "text-sm leading-relaxed text-zinc-600 dark:text-zinc-400";
export const headingClass = "text-lg font-semibold text-zinc-900 dark:text-zinc-50";
export const inputClass = "min-h-11 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";
const buttonBase = "inline-flex min-h-11 w-fit items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 disabled:cursor-wait disabled:opacity-60 dark:focus-visible:outline-blue-300";
export const buttonClass = buttonBase + " bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200";
export const secondaryClass = buttonBase + " border border-zinc-300 text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800";
export const linkClass = "text-sm font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white";
export const errorClass = "text-sm font-medium text-red-700 dark:text-red-400";

export const policyLabels = { original: "Original policy", revised: "Revised policy" } as const;
