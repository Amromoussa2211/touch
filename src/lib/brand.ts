// Amr picked the violet palette (Dec 12). It is the app's base brand, not a user setting:
// the other palettes stay defined in globals.css for future white-label work but are not exposed.
export const DEFAULT_BRAND = "violet" as const;
export const BRANDS = ["violet", "pink", "mauve"] as const;
export type Brand = (typeof BRANDS)[number];
