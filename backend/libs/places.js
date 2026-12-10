// How a business unit or branch is named on screen, everywhere in SLiM (Estelle, 10 Dec 2026): Winelands and Orion are
// "South (Stellenbosch)"; Northern and Leo are "North (Centurion)". Other names (MSP, Enterprise, Networks) are left as they are.
// The data keeps its own names (Metabase says Winelands, Leo ...); this is only for what people read.
const PLACE = {
  winelands: "South (Stellenbosch)", orion: "South (Stellenbosch)", south: "South (Stellenbosch)",
  northern: "North (Centurion)", leo: "North (Centurion)", north: "North (Centurion)",
};
export const placeName = (v) => PLACE[String(v ?? "").trim().toLowerCase()] || v;
