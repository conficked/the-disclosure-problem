// Groups the free-text record locations into a handful of browsable regions. Locations not listed
// (including none) fall under "other".
export const REGIONS = [
  {
    key: "middle-east", label: "middle east",
    locations: ["CENTCOM", "Middle East", "Arabian Gulf", "Syria", "Iraq", "United Arab Emirates", "Gulf of Oman"],
  },
  {
    key: "indo-pacific", label: "indo-pacific",
    locations: ["Yellow Sea", "East China Sea", "South China Sea", "Pacific Ocean", "Japan", "Indo-PACOM", "INDOPACOM"],
  },
  {
    key: "united-states", label: "united states",
    locations: [
      "NORTHCOM", "North America", "Eastern United States", "Western United States", "Northeastern United States",
      "Southeastern United States", "Southern United States", "Midwestern United States", "Texas", "Houston, Texas",
      "Colorado", "Tremonton, Utah", "Boston, Massachusetts", "Gulf of America",
      "Pacific Ocean, off Southern California", "Atlantic Ocean, off the U.S. East Coast",
    ],
  },
  {
    key: "europe-africa", label: "europe, africa, atlantic",
    locations: ["EUCOM", "AFRICOM", "Greece", "Djibouti", "Atlantic Ocean", "North Atlantic Ocean"],
  },
  { key: "space", label: "space", locations: ["Low Earth Orbit", "Cislunar Space"] },
] as const;

export const OTHER_REGION = { key: "other", label: "other or unstated" } as const;

export type RegionKey = (typeof REGIONS)[number]["key"] | typeof OTHER_REGION.key;

export const REGION_KEYS = [...REGIONS.map((r) => r.key), OTHER_REGION.key] as RegionKey[];

export const KNOWN_LOCATIONS: string[] = REGIONS.flatMap((r) => [...r.locations]);

export function regionOf(location: string | null): RegionKey {
  return REGIONS.find((r) => (r.locations as readonly string[]).includes(location ?? ""))?.key ?? OTHER_REGION.key;
}
