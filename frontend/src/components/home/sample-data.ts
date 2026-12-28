/**
 * Sample data for the home page, kept apart from the rest of the app's data.
 * The server has no route for everyone's public battles yet: its feed only has
 * your own and those of players you follow.
 */
export type PublicBattle = {
  id: string
  player: { handle: string; name: string }
  /** How long ago, such as "8 min ago". */
  when: string
  win: boolean
  kills: number
  deaths: number
  assists: number
  inked: number
  mode: string
  weapon: string
  stage: string
}

export const publicBattles: PublicBattle[] = [
  { id: "p1", player: { handle: "kelp", name: "Kelp" }, when: "4 min ago", win: true, kills: 12, deaths: 4, assists: 3, inked: 1190, mode: "Splat Zones", weapon: "Splatana Wiper", stage: "Eeltail Alley" },
  { id: "p2", player: { handle: "tidepool", name: "Tidepool" }, when: "9 min ago", win: true, kills: 7, deaths: 5, assists: 8, inked: 1344, mode: "Turf War", weapon: "Slosher", stage: "MakoMart" },
  { id: "p3", player: { handle: "inkwell", name: "Inkwell" }, when: "12 min ago", win: false, kills: 6, deaths: 8, assists: 2, inked: 1021, mode: "Rainmaker", weapon: "Splattershot", stage: "Scorch Gorge" },
  { id: "p4", player: { handle: "nori_roll", name: "Nori Roll" }, when: "18 min ago", win: true, kills: 9, deaths: 6, assists: 1, inked: 1502, mode: "Turf War", weapon: "Splat Roller", stage: "Wahoo World" },
  { id: "p5", player: { handle: "saltlamp", name: "Salt Lamp" }, when: "26 min ago", win: false, kills: 5, deaths: 7, assists: 4, inked: 873, mode: "Tower Control", weapon: "Heavy Splatling", stage: "Undertow Spillway" },
  { id: "p6", player: { handle: "kelp", name: "Kelp" }, when: "31 min ago", win: true, kills: 14, deaths: 3, assists: 2, inked: 1077, mode: "Splat Zones", weapon: "Splatana Wiper", stage: "Hammerhead Bridge" },
  { id: "p7", player: { handle: "brinejar", name: "Brine Jar" }, when: "44 min ago", win: true, kills: 8, deaths: 4, assists: 6, inked: 934, mode: "Clam Blitz", weapon: "Tri-Stringer", stage: "Museum d’Alfonsino" },
  { id: "p8", player: { handle: "driftwood", name: "Driftwood" }, when: "52 min ago", win: false, kills: 4, deaths: 6, assists: 0, inked: 702, mode: "Tower Control", weapon: "Splat Charger", stage: "Mahi-Mahi Resort" },
  { id: "p9", player: { handle: "barnacle", name: "Barnacle" }, when: "1 hr ago", win: false, kills: 3, deaths: 9, assists: 5, inked: 1611, mode: "Turf War", weapon: "Aerospray MG", stage: "Sturgeon Shipyard" },
  { id: "p10", player: { handle: "tidepool", name: "Tidepool" }, when: "1 hr ago", win: true, kills: 10, deaths: 7, assists: 7, inked: 1208, mode: "Rainmaker", weapon: "Slosher", stage: "Brinewater Springs" },
  { id: "p11", player: { handle: "inkwell", name: "Inkwell" }, when: "2 hrs ago", win: true, kills: 11, deaths: 5, assists: 3, inked: 1356, mode: "Turf War", weapon: "Splattershot", stage: "Inkblot Art Academy" },
  { id: "p12", player: { handle: "saltlamp", name: "Salt Lamp" }, when: "2 hrs ago", win: true, kills: 9, deaths: 3, assists: 2, inked: 1140, mode: "Clam Blitz", weapon: "Heavy Splatling", stage: "Mincemeat Metalworks" },
]

export const winningWeapons = [
  { name: "Heavy Splatling", winRate: 52.2 },
  { name: "Inkbrush", winRate: 51.9 },
  { name: "Splatana Wiper", winRate: 51.9 },
  { name: ".52 Gal", winRate: 51.8 },
  { name: "Slosher", winRate: 51.4 },
]

export const activePlayers = [
  { handle: "tidepool", name: "Tidepool", battles: 2110 },
  { handle: "saltlamp", name: "Salt Lamp", battles: 1533 },
  { handle: "kelp", name: "Kelp", battles: 1284 },
  { handle: "nori_roll", name: "Nori Roll", battles: 902 },
  { handle: "barnacle", name: "Barnacle", battles: 765 },
]
