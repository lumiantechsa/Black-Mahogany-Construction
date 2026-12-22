/** Town coordinates used to estimate delivery distances (public geography, approximate). */
export const TOWNS: Record<string, { lat: number; lng: number; province: string }> = {
  Pretoria: { lat: -25.747, lng: 28.229, province: "Gauteng" },
  Centurion: { lat: -25.86, lng: 28.189, province: "Gauteng" },
  Midrand: { lat: -25.999, lng: 28.126, province: "Gauteng" },
  Johannesburg: { lat: -26.204, lng: 28.047, province: "Gauteng" },
  Sandton: { lat: -26.107, lng: 28.057, province: "Gauteng" },
  Soweto: { lat: -26.268, lng: 27.859, province: "Gauteng" },
  "Kempton Park": { lat: -26.1, lng: 28.233, province: "Gauteng" },
  Boksburg: { lat: -26.212, lng: 28.26, province: "Gauteng" },
  Germiston: { lat: -26.218, lng: 28.167, province: "Gauteng" },
  Krugersdorp: { lat: -26.1, lng: 27.77, province: "Gauteng" },
  Vereeniging: { lat: -26.673, lng: 27.931, province: "Gauteng" },
  Bronkhorstspruit: { lat: -25.805, lng: 28.742, province: "Gauteng" },
  Mamelodi: { lat: -25.72, lng: 28.4, province: "Gauteng" },
  Hammanskraal: { lat: -25.41, lng: 28.28, province: "Gauteng" },
  Rustenburg: { lat: -25.667, lng: 27.242, province: "North West" },
  Brits: { lat: -25.634, lng: 27.78, province: "North West" },
  Emalahleni: { lat: -25.873, lng: 29.255, province: "Mpumalanga" },
  Middelburg: { lat: -25.775, lng: 29.465, province: "Mpumalanga" },
  Polokwane: { lat: -23.904, lng: 29.469, province: "Limpopo" },
  "Bela-Bela": { lat: -24.885, lng: 28.297, province: "Limpopo" },
};
export const TOWN_NAMES = Object.keys(TOWNS).sort();

/** Straight-line distance × 1.3 as a road-distance estimate. Minimum 8 km. */
export function distanceKm(a: string, b: string): number {
  const p = TOWNS[a] ?? TOWNS.Pretoria;
  const q = TOWNS[b] ?? TOWNS.Pretoria;
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(q.lat - p.lat) / 2) ** 2 + Math.cos(r(p.lat)) * Math.cos(r(q.lat)) * Math.sin(r(q.lng - p.lng) / 2) ** 2;
  return Math.max(8, Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3));
}

export const PROJECT_TYPES = ["Civil construction", "Concrete pumping", "Earthworks", "Road construction", "Stormwater drainage", "Foundations and slabs", "Retaining structures", "Industrial building", "Water and sewer reticulation", "Quantity surveying"];
export const CUSTOMER_TYPES = ["Property developer", "Municipality", "Mining", "Industrial", "Commercial", "Residential", "Main contractor", "Agricultural"];
export const MATERIAL_CATEGORIES = ["Cement and concrete", "Aggregates", "Crusher stone", "Sand", "Bricks", "Concrete blocks", "Reinforcing steel", "Structural steel", "Pipes", "Drainage materials", "Road construction materials", "Earthworks materials", "Plant hire", "Construction equipment", "General construction supplies"];
export const UNITS = ["bag", "ton", "m³", "m²", "m", "each", "day", "hour", "week", "roll", "sheet", "litre", "drum", "item"];
export const PAYMENT_TERMS = ["Cash on delivery", "7 days from invoice", "30 days from statement", "50% deposit, balance on delivery"];

export interface Rate { key: string; section: "Labour" | "Plant and equipment" | "Transport" | "Subcontractors" | "Site establishment"; description: string; unit: string; cost: number }
/** Fictional internal costing rates available to the estimator and the AI estimating assistant. */
export const RATES: Rate[] = [
  { key: "lab-foreman", section: "Labour", description: "Site foreman", unit: "day", cost: 1450 },
  { key: "lab-skilled", section: "Labour", description: "Skilled artisan (shutterhand / steel fixer / bricklayer)", unit: "day", cost: 920 },
  { key: "lab-semi", section: "Labour", description: "Semi-skilled operator", unit: "day", cost: 640 },
  { key: "lab-general", section: "Labour", description: "General worker", unit: "day", cost: 420 },
  { key: "lab-survey", section: "Labour", description: "Setting-out surveyor", unit: "day", cost: 3800 },
  { key: "pl-tlb", section: "Plant and equipment", description: "TLB with operator (wet rate)", unit: "day", cost: 3950 },
  { key: "pl-exc20", section: "Plant and equipment", description: "20 t excavator with operator (wet rate)", unit: "day", cost: 7800 },
  { key: "pl-roller", section: "Plant and equipment", description: "12 t vibratory roller with operator", unit: "day", cost: 5200 },
  { key: "pl-grader", section: "Plant and equipment", description: "Motor grader with operator", unit: "day", cost: 8600 },
  { key: "pl-water", section: "Plant and equipment", description: "Water cart 16,000 litre", unit: "day", cost: 4100 },
  { key: "pl-pump", section: "Plant and equipment", description: "36 m boom concrete pump with crew", unit: "day", cost: 11800 },
  { key: "pl-tipper", section: "Transport", description: "10 m³ tipper truck", unit: "day", cost: 4650 },
  { key: "tr-lowbed", section: "Transport", description: "Lowbed plant delivery and collection", unit: "item", cost: 6800 },
  { key: "sub-lab", section: "Subcontractors", description: "Density and concrete cube testing (SANAS laboratory)", unit: "item", cost: 9500 },
  { key: "sub-elec", section: "Subcontractors", description: "Service detection and protection", unit: "item", cost: 12500 },
  { key: "est-camp", section: "Site establishment", description: "Site camp, toilets and storage", unit: "item", cost: 28500 },
  { key: "est-safety", section: "Site establishment", description: "Health and safety file and signage", unit: "item", cost: 14500 },
];

export interface AIModelTag { label: string }
/** Label used instead of a model name on content prepared by Demo Mode without calling OpenAI. */
export const SAMPLE_MODEL = "Prepared demonstration sample";
