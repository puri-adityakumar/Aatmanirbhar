import { en, type Copy } from "./i18n/en.ts";
import { hi } from "./i18n/hi.ts";
import { bn } from "./i18n/bn.ts";
import { mr } from "./i18n/mr.ts";
import { gu } from "./i18n/gu.ts";
import { ta } from "./i18n/ta.ts";
import { te } from "./i18n/te.ts";
import { kn } from "./i18n/kn.ts";
import { ml } from "./i18n/ml.ts";
import type { Language } from "./languages.ts";

export { languages, type Language } from "./languages.ts";
export type { Copy };
export const text = { en, hi, bn, mr, gu, ta, te, kn, ml } satisfies Record<Language, Copy>;
