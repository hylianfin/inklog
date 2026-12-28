import { canonicalKey, catalogName } from '../catalog/catalog.js';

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

const catalogs = { stages, kings, titles };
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
