import towerDay from "./photos/tower-day.jpg";
import towerDusk from "./photos/tower-dusk.jpg";
import tower1 from "./photos/tower-1.jpg";
import tower2 from "./photos/tower-2.jpg";
import villaCluster from "./photos/villa-cluster.jpg";
import villaHero from "./photos/villa-hero.jpg";
import villa1 from "./photos/villa-1.jpg";
import villa2 from "./photos/villa-2.jpg";
import villa3 from "./photos/villa-3.jpg";
import villa4 from "./photos/villa-4.jpg";

/**
 * Unit cover images — real photographs from Unsplash (free under the
 * Unsplash License, no attribution required, no login/API key needed for
 * this kind of direct download+self-host use). Picked for being generic
 * residential exteriors with no readable signage or identifiable landmark,
 * so they read as "a BDA housing project," not "this one specific building
 * in [city]." Pooled by property type and picked per-unit (not per-project)
 * so a grid of many units from the same project doesn't repeat one photo.
 */
const FLAT_COVERS = [towerDay, towerDusk, tower1, tower2];
const VILLA_COVERS = [villaCluster, villaHero, villa1, villa2, villa3, villa4];

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getProjectCoverImage(unitId: string, propertyType?: string): string {
  const pool = propertyType?.toLowerCase().includes("villa") ? VILLA_COVERS : FLAT_COVERS;
  return pool[hashString(unitId) % pool.length];
}
