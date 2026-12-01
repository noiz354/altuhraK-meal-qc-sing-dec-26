// cn — shadcn helper (clsx + tailwind-merge). Dipakai komponen baru D01.
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
