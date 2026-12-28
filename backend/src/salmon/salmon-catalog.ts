import { canonicalKey, catalogName } from '../catalog/catalog.js';
import { uploaderLists } from '../catalog/uploader-lists.data.js';

// The keys, names and aliases stat.ink uses. It has no public list of these, so
// after a game update they're added here by hand. The numbers are the game's
// own ids, which is what s3s sends.
const stages = {
  dam: ['Spawning Grounds', '1', 'spawning_grounds'],
  aramaki: ['Sockeye Station', '2', 'sockeye_station'],
  tokishirazu: ['Salmonid Smokeyard', '4', 'salmonid_smokeyard'],
  donburako: ["Marooner's Bay", '6', 'marooners_bay'],
  meuniere: ['Gone Fission Hydroplant', '7', 'gone_fission_hydroplant'],
  sujiko: ["Jammin' Salmon Junction", '8', 'jammin_salmon_junction'],
  donpiko: ['Bonerattle Arena', '9', '3', '5', 'arena', 'bonerattle_arena'],
  // Only in Big Runs, like the stages of battles.
  grand_arena: ['Grand Splatlands Bowl', '107', 'grand_splatlands_bowl'],
};
const kings = {
  yokozuna: ['Cohozuna', '23', 'cohozuna'],
  tatsu: ['Horrorboros', '24', 'horrorboros'],
  jaw: ['Megalodontia', '25', 'megalodontia'],
  rengo: ['Triumvirate', '30', 'triumvirate'],
};
const titles = {
  apprentice: ['Apprentice', '0'],
  part_timer: ['Part-Timer', '1'],
  go_getter: ['Go-Getter', '2'],
  overachiever: ['Overachiever', '3'],
  profreshional_0: ['Profreshional', '4'],
  profreshional_1: ['Profreshional +1', '5'],
  profreshional_2: ['Profreshional +2', '6'],
  profreshional_3: ['Profreshional +3', '7'],
  eggsecutive_vp: ['Eggsecutive VP', '8'],
};
const events = {
  rush: ['Rush', '1'],
  goldie_seeking: ['Goldie Seeking', '2'],
  griller: ['The Griller', '3', 'the_griller'],
  mothership: ['The Mothership', '4', 'the_mothership'],
  fog: ['Fog', '5', 'rog'],
  cohock_charge: ['Cohock Charge', '6'],
  giant_tornado: ['Giant Tornado', '7'],
  mudmouth_eruption: ['Mudmouth Eruptions', '8', 'mudmouth_eruptions'],
};
const bosses = {
  bakudan: ['Steelhead', '4', 'steelhead'],
  katapad: ['Flyfish', '5', 'flyfish'],
  teppan: ['Scrapper', '6', 'scrapper'],
  hebi: ['Steel Eel', '7', 'steel_eel'],
  tower: ['Stinger', '8', 'stinger'],
  mogura: ['Maws', '9', 'maws'],
  koumori: ['Drizzler', '10', 'drizzler'],
  hashira: ['Fish Stick', '11', 'fish_stick'],
  diver: ['Flipper-Flopper', '12', 'flipper_flopper'],
  tekkyu: ['Big Shot', '13', 'big_shot'],
  nabebuta: ["Slammin' Lid", '14', 'slammin_lid'],
  kin_shake: ['Goldie', '15', 'goldie'],
  grill: ['Griller', '17', 'griller'],
  doro_shake: ['Mudmouth', '20', 'mudmouth'],
  hakobiya: ['Mothership', 'mothership'],
  shake_copter: ['Chinook', 'chinook'],
};
const specials = {
  nicedama: ['Booyah Bomb', '20006', 'booyah_bomb'],
  hopsonar: ['Wave Breaker', '20007', 'wave_breaker'],
  megaphone51: ['Killer Wail 5.1', '20009', 'killer_wail_5_1'],
  jetpack: ['Inkjet', '20010', 'inkjet'],
  kanitank: ['Crab Tank', '20012', 'crab_tank'],
  sameride: ['Reefslider', '20013', 'reefslider'],
  tripletornado: ['Triple Inkstrike', '20014', 'triple_inkstrike'],
  teioika: ['Kraken Royale', '20017', 'kraken_royale'],
  ultra_chakuchi: ['Triple Splashdown', '20018', 'triple_splashdown'],
};
// These do have a list, as uploaders ask for it. It has Grizzco's weapons too.
const weapons = Object.fromEntries(
  uploaderLists.salmonWeapons.map(({ key, name, aliases }) => [
    key,
    [name.en_US, ...aliases],
  ]),
);

const catalogs = {
  stages,
  kings,
  titles,
  events,
  bosses,
  specials,
  weapons,
};
export type SalmonKind = keyof typeof catalogs;

const byKind = Object.fromEntries(
  Object.entries(catalogs).map(([kind, items]) => [
    kind,
    {
      names: new Map(Object.entries(items).map(([key, [name]]) => [key, name])),
      aliases: new Map(
        Object.entries(items).flatMap(([key, [, ...aliases]]) =>
          aliases.map((alias) => [alias, key] as const),
        ),
      ),
    },
  ]),
) as Record<
  SalmonKind,
  { names: Map<string, string>; aliases: Map<string, string> }
>;

/** The key InkLog stores. One it doesn't know yet is kept as it is. */
export const salmonKey = (kind: SalmonKind, key: string) =>
  byKind[kind].aliases.get(key) ?? key;

/** A Big Run is on a stage of battles, whose ids overlap with the others. */
export const bigRunStageKey = (key: string) => {
  const known = salmonKey('stages', key);
  return known === 'grand_arena' ? known : canonicalKey('stages', key);
};

export const salmonNamed = (kind: SalmonKind, key: string | null) =>
  key === null
    ? null
    : {
        key,
        name:
          byKind[kind].names.get(key) ??
          (kind === 'stages' ? (catalogName('stages', key) ?? key) : key),
      };
