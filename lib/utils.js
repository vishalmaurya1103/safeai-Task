import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Join class names, letting a later Tailwind utility win over an earlier one. */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
