/**
 * Central branding configuration.
 *
 * No verified Black Mahogany Construction logo or palette was available when this
 * demonstration was built, so the identity is a professional text treatment.
 * To apply official assets: put the logo in /public/brand/, set `logo.src`, and
 * update the colour tokens here, in globals.css and in lib/data/settings.ts.
 */
export const branding = {
  company: {
    name: "Black Mahogany Construction",
    shortName: "Black Mahogany",
    subName: "Construction",
    appName: "Operations Portal",
    tagline: "Civil Engineering · Concrete Pumping · Earthworks",
    location: "Pretoria, South Africa",
  },
  logo: { src: null as string | null, monogram: "BM", temporary: true },
  colors: {
    /** Deep mahogany — primary chrome (sidebar, headings, primary buttons). */
    primary: "#2E1711",
    /** Copper — interactive accents, links, focus rings. */
    accent: "#A3512B",
    /** Site amber — sparing highlight (active nav marker). */
    highlight: "#D99A3A",
  },
  developer: { name: "Lumina Tech", gold: "#B8963E" },
} as const;
