import localFont from "next/font/local";

export const serif = localFont({
  src: [
    { path: "../fonts/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-instrument",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});
export const sans = localFont({
  src: "../fonts/dm-sans-latin-wght-normal.woff2", weight: "100 1000", variable: "--font-dm", display: "swap", adjustFontFallback: "Arial",
});
/** Holds the rupee sign. Downloads only on pages that use it. */
export const sansExt = localFont({
  src: "../fonts/dm-sans-latin-ext-wght-normal.woff2", weight: "100 1000", variable: "--font-dm-ext", display: "swap", preload: false, adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C0, U+2113" }],
});
export const fontVars = `${serif.variable} ${sans.variable} ${sansExt.variable}`;
