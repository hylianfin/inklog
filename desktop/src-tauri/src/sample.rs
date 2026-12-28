//! A made-up player and games in SplatNet 3's format, for working on the app
//! without an account: `INKLOG_SAMPLE=1 cargo tauri dev`. Set it to `tokens`,
//! `expired` or `none` to see those kinds of account. Not in release builds.

use base64::{Engine, engine::general_purpose::STANDARD, engine::general_purpose::URL_SAFE_NO_PAD};
use serde_json::{Value, json};

use crate::error::Result;
use crate::game::{self, Kind};
use crate::nintendo::Account;
use crate::splatnet::Player;
use crate::store::Store;

/// Name, weapon and the weapon's number.
type Fighter = (&'static str, &'static str, u32);

const US: [Fighter; 4] = [
    ("Moss", "Splattershot", 40),
    ("tidepool", "Slosher", 3000),
    ("Kelpie", "E-liter 4K", 2030),
    ("Bruno", "Splat Roller", 1010),
];
const THEM: [Fighter; 4] = [
    ("inky.exe", "Aerospray MG", 30),
    ("Ondine", "Dualie Squelchers", 5030),
    ("ぴちゃ", "Tri-Stringer", 7010),
    ("Salt & Vinegar", "Hydra Splatling", 4020),
];
const RULES: [(&str, &str); 5] = [
    ("Turf War", "TURF_WAR"),
    ("Splat Zones", "AREA"),
    ("Tower Control", "LOFT"),
    ("Rainmaker", "GOAL"),
    ("Clam Blitz", "CLAM"),
];
const STAGES: [(&str, u32); 9] = [
    ("Scorch Gorge", 1),
    ("Hagglefish Market", 3),
    ("Museum d'Alfonsino", 11),
    ("Wahoo World", 16),
    ("Mincemeat Metalworks", 6),
    ("Eeltail Alley", 2),
    ("Undertow Spillway", 4),
    ("Hammerhead Bridge", 10),
    ("MakoMart", 15),
];

/// Match colours as SplatNet sends them.
const INKS: [([f64; 3], [f64; 3]); 4] = [
    ([0.93, 0.78, 0.11], [0.31, 0.24, 0.86]),
    ([0.10, 0.68, 0.60], [0.88, 0.22, 0.45]),
    ([0.95, 0.45, 0.12], [0.16, 0.42, 0.82]),
    ([0.45, 0.76, 0.16], [0.62, 0.20, 0.72]),
];

fn id(kind: &str, number: u32) -> Value {
    STANDARD.encode(format!("{kind}-{number}")).into()
}

fn gear() -> Value {
    json!({
        "primaryGearPower": { "name": "Ink Saver (Main)" },
        "additionalGearPowers": [{ "name": "Swim Speed Up" }, { "name": "Unknown" }],
    })
}

fn uuid(seed: usize) -> String {
    format!("{seed:08x}-5a3c-4d1e-9b70-6f2c81d4e{seed:03x}")
}

pub fn battle_id(list: &str, stamp: &str, seed: usize) -> String {
    STANDARD.encode(format!("VsHistoryDetail-u-samplesample:{list}:{stamp}_{}", uuid(seed)))
}

pub fn shift_id(stamp: &str, seed: usize) -> String {
    STANDARD.encode(format!("CoopHistoryDetail-u-samplesample:{stamp}_{}", uuid(seed)))
}

fn iso(stamp: &str) -> String {
    let s = stamp;
    format!("{}-{}-{}T{}:{}:{}Z", &s[..4], &s[4..6], &s[6..8], &s[9..11], &s[11..13], &s[13..15])
}

fn team(players: [Fighter; 4], ink: [f64; 3], result: Value, seed: usize, ours: bool) -> Value {
    let players: Vec<Value> = players
        .iter()
        .enumerate()
        .map(|(index, (name, weapon, number))| {
            let n = seed * 7 + index * 5 + usize::from(ours);
            json!({
                "name": name,
                "nameId": "1234",
                "byname": "Splatlandian Youth",
                "species": "INKLING",
                "crown": false,
                "headGear": gear(),
                "clothingGear": gear(),
                "shoesGear": gear(),
                "isMyself": ours && index == 0,
                "weapon": { "name": weapon, "id": id("Weapon", *number) },
                "paint": 640 + (n * 97) % 900,
                "result": { "kill": 4 + n % 11, "assist": n % 4, "death": 2 + n % 7, "special": 1 + n % 5 },
            })
        })
        .collect();
    json!({
        "color": { "r": ink[0], "g": ink[1], "b": ink[2], "a": 1.0 },
        "result": result,
        "players": players,
    })
}

fn lookup<T: Copy>(table: &[(&str, T)], name: &str) -> Option<T> {
    table.iter().find(|(known, _)| *known == name).map(|(_, value)| *value)
}

/// `ours` and `theirs` are percentages in Turf War and counts elsewhere.
#[allow(clippy::too_many_arguments)]
pub fn battle(
    stamp: &str,
    seed: usize,
    mode: (&str, &str),
    rule: &str,
    stage: &str,
    judgement: &str,
    ours: f64,
    theirs: f64,
) -> Value {
    let score = |amount: f64| match rule {
        "Turf War" => json!({ "paintRatio": amount / 100.0, "score": null }),
        _ => json!({ "paintRatio": null, "score": amount }),
    };
    let (our_ink, their_ink) = INKS[seed % INKS.len()];
    json!({
        "id": battle_id("RECENT", stamp, seed),
        "playedTime": iso(stamp),
        "judgement": judgement,
        "knockout": if ours == 100.0 { "WIN" } else if theirs == 100.0 { "LOSE" } else { "NEITHER" },
        "duration": 180 + (seed * 37) % 240,
        "awards": [{ "name": "#1 Turf Inker", "rank": "GOLD" }],
        "vsMode": { "mode": mode.0, "id": id("VsMode", 1) },
        "bankaraMatch": if mode.0 == "BANKARA" { json!({ "mode": mode.1 }) } else { Value::Null },
        "vsRule": { "name": rule, "rule": lookup(&RULES, rule) },
        "vsStage": { "name": stage, "id": id("VsStage", lookup(&STAGES, stage).unwrap_or(0)) },
        "myTeam": team(US, our_ink, score(ours), seed, true),
        "otherTeams": [team(THEM, their_ink, score(theirs), seed + 3, false)],
    })
}

pub fn shift(stamp: &str, seed: usize, stage: &str, result_wave: i64) -> Value {
    json!({
        "id": shift_id(stamp, seed),
        "playedTime": iso(stamp),
        "rule": "REGULAR",
        "resultWave": result_wave,
        "dangerRate": 1.32,
        "coopStage": { "name": stage, "id": id("CoopStage", 1) },
        "jobPoint": 312,
        "waveResults": (1..=if result_wave == 0 { 3 } else { result_wave }).map(|wave| json!({
            "waveNumber": wave, "waterLevel": 1, "deliverNorm": 25, "teamDeliverCount": 28,
            "goldenPopCount": 61, "eventWave": null, "specialWeapons": [{ "id": id("SpecialWeapon", 20007) }],
        })).collect::<Vec<_>>(),
        "enemyResults": [{ "enemy": { "id": id("CoopEnemy", 4) }, "popCount": 9, "teamDefeatCount": 7, "defeatCount": 2 }],
        "memberResults": [],
        "afterGrade": { "name": "Eggsecutive VP", "id": id("CoopGrade", 8) },
        "afterGradePoint": 340,
        "myResult": {
            "player": { "name": "Moss", "nameId": "1234", "byname": "Night Owl", "species": "INKLING", "uniform": { "id": id("CoopUniform", 1) } },
            "specialWeapon": { "weaponId": 20007 },
            "goldenAssistCount": 3,
            "defeatEnemyCount": 11,
            "weapons": [{ "name": "Splattershot" }, { "name": "Hydra Splatling" }, { "name": "Slosher" }],
            "deliverCount": 1184, "goldenDeliverCount": 27, "rescueCount": 4, "rescuedCount": 2,
        },
    })
}

pub fn account(kind: &str, now: u64) -> Option<Account> {
    let runs_out = match kind {
        "none" => return None,
        "expired" => now - 20 * 60,
        _ => now + 5 * 60 * 60,
    };
    let claims = URL_SAFE_NO_PAD.encode(json!({ "exp": runs_out }).to_string());
    let mut account = Account::from_tokens(&format!("sample.{claims}.sample"), "sample").ok()?;
    if !matches!(kind, "tokens" | "expired") {
        account.session_token = Some("sample".into());
    }
    Some(account)
}

pub fn player() -> Player {
    Player {
        name: Some("Moss".into()),
        title: Some("Splatlandian Night Owl".into()),
        number: Some("4821".into()),
        level: Some(57),
        rank: Some("S+3".into()),
        wins: Some(1204),
    }
}

pub fn fill(store: &Store) -> Result<()> {
    let series = ("BANKARA", "CHALLENGE");
    let open = ("BANKARA", "OPEN");
    let battles = [
        ("20261227T174211", series, "Splat Zones", "Scorch Gorge", "WIN", 100.0, 43.0),
        ("20261227T173505", series, "Splat Zones", "Hagglefish Market", "LOSE", 31.0, 78.0),
        ("20261227T172744", series, "Splat Zones", "Scorch Gorge", "WIN", 62.0, 58.0),
        ("20261227T171902", ("REGULAR", ""), "Turf War", "Museum d'Alfonsino", "WIN", 48.7, 41.2),
        ("20261227T171320", ("REGULAR", ""), "Turf War", "Wahoo World", "LOSE", 35.1, 53.9),
        ("20261226T211856", ("X_MATCH", ""), "Rainmaker", "Mincemeat Metalworks", "LOSE", 12.0, 100.0),
        ("20261226T211007", ("X_MATCH", ""), "Rainmaker", "Eeltail Alley", "WIN", 87.0, 64.0),
        ("20261226T205533", open, "Clam Blitz", "Undertow Spillway", "WIN", 100.0, 0.0),
        ("20261226T204810", open, "Tower Control", "Hammerhead Bridge", "DRAW", 0.0, 0.0),
        ("20261224T193300", ("PRIVATE", ""), "Tower Control", "MakoMart", "EXEMPTED_LOSE", 20.0, 71.0),
    ];
    for (seed, (stamp, mode, rule, stage, judgement, ours, theirs)) in battles.into_iter().enumerate() {
        let detail = battle(stamp, seed, mode, rule, stage, judgement, ours, theirs);
        save(store, Kind::Battle, &detail)?;
    }
    save(store, Kind::Salmon, &shift("20261226T202014", 90, "Sockeye Station", 0))?;
    save(store, Kind::Salmon, &shift("20261226T200141", 91, "Gone Fission Hydroplant", 2))
}

fn save(store: &Store, kind: Kind, detail: &Value) -> Result<()> {
    let key = game::key(detail["id"].as_str().unwrap_or_default()).expect("sample IDs are valid");
    store.add(&key, kind, detail, &Value::Null)
}
