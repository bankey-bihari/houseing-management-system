import towerDay from "./photos/tower-day.jpg";
import villaHero from "./photos/villa-hero.jpg";
import livingFlat from "./photos/interior-living-flat.jpg";
import bedroomFlat from "./photos/interior-bedroom-flat.jpg";
import bathroomFlat from "./photos/interior-bathroom-flat.jpg";
import livingVilla from "./photos/interior-living-villa.jpg";
import bedroomVilla from "./photos/interior-bedroom-villa.jpg";
import bathroomVilla from "./photos/interior-bathroom-villa.jpg";
import kitchen from "./photos/interior-kitchen.jpg";

export interface GalleryImage {
  src: string;
  alt: string;
}

/**
 * Per-unit photo gallery — real photographs from Unsplash (same license terms
 * as `covers.ts`: free under the Unsplash License, no attribution required).
 * There's no per-unit photo shoot in this prototype, so the gallery is keyed
 * by broad unit category (flat vs villa) rather than unit ID — every flat
 * shows the same representative interior set, same as how `getProjectCoverImage`
 * shares one exterior shot across a whole project. First image is always the
 * exterior/building shot so the gallery opens on context, not a random room.
 */
const FLAT_GALLERY: GalleryImage[] = [
  { src: towerDay, alt: "Tower exterior" },
  { src: livingFlat, alt: "Living room" },
  { src: bedroomFlat, alt: "Bedroom" },
  { src: kitchen, alt: "Kitchen" },
  { src: bathroomFlat, alt: "Bathroom" },
];

const VILLA_GALLERY: GalleryImage[] = [
  { src: villaHero, alt: "Villa exterior" },
  { src: livingVilla, alt: "Living room" },
  { src: bedroomVilla, alt: "Bedroom" },
  { src: kitchen, alt: "Kitchen" },
  { src: bathroomVilla, alt: "Bathroom" },
];

export function getUnitGallery(propertyType: string): GalleryImage[] {
  return propertyType.toLowerCase().includes("villa") ? VILLA_GALLERY : FLAT_GALLERY;
}
