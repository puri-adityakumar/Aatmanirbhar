import { en } from "./i18n/en.ts";
import { hi } from "./i18n/hi.ts";
import { bn } from "./i18n/bn.ts";
export const languages = { en: "English", hi: "हिन्दी", bn: "বাংলা" };
export type Language = keyof typeof languages;
export type { Copy } from "./i18n/en.ts";
export const text = { en, hi, bn };
