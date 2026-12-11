import type { CSSProperties } from "react";

// The head of a page opened from the Performance section (a division, a CRM, a CEL, a staff member, a client): the "Back to..." link,
// the page name in the same blue as the SLiM title, and the description under it. Darker grey than the body text, black on hover.
export const BACK_CLASS = "mb-1 inline-flex items-center gap-1.5 text-base text-gray-800 transition-colors hover:text-black dark:text-gray-300 dark:hover:text-white";
export const TITLE_STYLE: CSSProperties = { color: "var(--slim-blue, #072CB6)" };
export const DESC_CLASS = "text-base text-gray-800 transition-colors hover:text-black dark:text-gray-300 dark:hover:text-white";
