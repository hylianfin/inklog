//! Turning SplatNet 3's answers into what Inklog accepts, which is stat.ink's
//! upload format. Written from that format's field list, and checked against
//! what s3s produces for the same games.
//!
//! Inklog never changes a game once it's saved, so a mistake here is permanent
//! for every game sent with it. Fields that SplatNet leaves out are left out
//! here too, and nothing is guessed.

use base64::{Engine, engine::general_purpose::STANDARD};
use serde_json::{Map, Value, json};
use uuid::{Uuid, uuid};

use crate::game::Kind;
use crate::store::StoredGame;

/// s3s's namespaces. With these a game gets the same ID here as from s3s, so
/// one that s3s already uploaded isn't added again.
const BATTLES: Uuid = uuid!("b3a2dbf5-2c09-4792-b78c-00b548b70aeb");
const SHIFTS: Uuid = uuid!("f1911910-605e-11ed-a622-7085c2057a9d");

#[derive(Clone, Debug)]
pub struct Upload {
    pub kind: Kind,
    pub uuid: String,
    pub body: Map<String, Value>,
}

/// `previous` is the shift before this one, for the rank a shift started at.
/// None if the game has a mode, rule or ID this app doesn't know.
pub fn convert(game: &StoredGame, previous: Option<&Value>) -> Option<Upload> {
    let id = String::from_utf8(STANDARD.decode(game.detail["id"].as_str()?).ok()?).ok()?;
    let (uuid, mut body) = match game.kind {
        Kind::Battle => (Uuid::new_v5(&BATTLES, game.key.as_bytes()), battle(game)?),
        Kind::Salmon => (Uuid::new_v5(&SHIFTS, id.as_bytes()), shift(&game.detail, previous)?),
    };
    let uuid = uuid.to_string();
    body.set("uuid", uuid.as_str());
    body.set("automated", true);
    body.set("agent", "inklog-desktop");
    body.set("agent_version", env!("CARGO_PKG_VERSION"));
    Some(Upload { kind: game.kind, uuid, body: body.0 })
}

/// A JSON object that never holds a null.
#[derive(Default)]
struct Fields(Map<String, Value>);

impl Fields {
    fn set(&mut self, name: &str, value: impl Into<Value>) {
        let value = value.into();
        if !value.is_null() {
            self.0.insert(name.to_owned(), value);
        }
    }

    fn copy(&mut self, name: &str, value: &Value) {
        self.set(name, value.clone());
    }
}

fn battle(game: &StoredGame) -> Option<Fields> {
    let detail = &game.detail;
    let mode = detail["vsMode"]["mode"].as_str()?;
    let lobby = match mode {
        "REGULAR" => "regular",
        "BANKARA" if detail["bankaraMatch"]["mode"] == "OPEN" => "bankara_open",
        "BANKARA" => "bankara_challenge",
        "X_MATCH" => "xmatch",
        "LEAGUE" => "event",
        "PRIVATE" => "private",
        "FEST" if number(&detail["vsMode"]["id"]) == 7 => "splatfest_challenge",
        "FEST" => "splatfest_open",
        _ => return None,
    };
    let rule = match detail["vsRule"]["rule"].as_str()? {
        "TURF_WAR" => "nawabari",
        "AREA" => "area",
        "LOFT" => "yagura",
        "GOAL" => "hoko",
        "CLAM" => "asari",
        "TRI_COLOR" => "tricolor",
        _ => return None,
    };
    let turf = matches!(rule, "nawabari" | "tricolor");
    let start = time(&detail["playedTime"])?;

    let mut body = Fields::default();
    body.set("lobby", lobby);
    body.set("rule", rule);
    body.set("stage", number(&detail["vsStage"]["id"]));
    body.set("start_at", start);
    body.set("end_at", detail["duration"].as_i64().map(|seconds| start + seconds));
    body.set(
        "result",
        match detail["judgement"].as_str()? {
            "WIN" => "win",
            "LOSE" | "DEEMED_LOSE" => "lose",
            "EXEMPTED_LOSE" => "exempted_lose",
            "DRAW" => "draw",
            _ => return None,
        },
    );
    if !turf {
        body.set("knockout", matches!(detail["knockout"].as_str(), Some("WIN" | "LOSE")));
    }

    let mine = &detail["myTeam"];
    let teams = std::iter::once(mine).chain(list(&detail["otherTeams"]));
    for (side, team) in ["our", "their", "third"].into_iter().zip(teams) {
        let players: Vec<Value> = list(&team["players"])
            .enumerate()
            .map(|(index, one)| Value::Object(player(index, one).0))
            .collect();
        let paint: i64 = list(&team["players"]).filter_map(|one| one["paint"].as_i64()).sum();
        body.set(&format!("{side}_team_players"), players);
        body.set(&format!("{side}_team_inked"), paint);
        body.set(&format!("{side}_team_color"), color(&team["color"]));
        if turf {
            body.set(&format!("{side}_team_percent"), percent(&team["result"]["paintRatio"]));
        } else {
            body.copy(&format!("{side}_team_count"), &team["result"]["score"]);
        }
        if mode == "FEST" {
            body.copy(&format!("{side}_team_theme"), &team["festTeamName"]);
        }
        if rule == "tricolor" {
            let role = team["tricolorRole"].as_str();
            body.set(
                &format!("{side}_team_role"),
                role.map(|role| if role == "DEFENSE" { "defender" } else { "attacker" }),
            );
        }
    }
    let (index, me) = list(&mine["players"]).enumerate().find(|(_, one)| one["isMyself"] == true)?;
    results(&mut body, index, me);

    let medals: Vec<Value> = list(&detail["awards"]).map(|medal| medal["name"].clone()).collect();
    body.set("medals", medals);

    match mode {
        "BANKARA" => anarchy(&mut body, detail, &game.listing),
        "X_MATCH" => {
            body.copy("x_power_before", &detail["xMatch"]["lastXPower"]);
            let set = &game.listing["group"]["xMatchMeasurement"];
            if is_newest(&game.listing) {
                body.copy("challenge_win", &set["winCount"]);
                body.copy("challenge_lose", &set["loseCount"]);
                if set["state"] == "COMPLETED" {
                    body.copy("x_power_after", &set["xPowerAfter"]);
                }
            }
        }
        "LEAGUE" => {
            body.copy("event", &detail["leagueMatch"]["leagueMatchEvent"]["id"]);
            body.copy("event_name", &detail["leagueMatch"]["leagueMatchEvent"]["name"]);
            body.copy("event_power", &detail["leagueMatch"]["myLeaguePower"]);
        }
        "FEST" => {
            let fest = &detail["festMatch"];
            body.copy("clout_change", &fest["contribution"]);
            body.copy("fest_power", &fest["myFestPower"]);
            match fest["dragonMatchType"].as_str() {
                Some("DECUPLE") => body.set("fest_dragon", "10x"),
                Some("DRAGON") => body.set("fest_dragon", "100x"),
                Some("DOUBLE_DRAGON") => body.set("fest_dragon", "333x"),
                Some("CONCH_SHELL_SCRAMBLE") => body.set("conch_clash", "1x"),
                Some("CONCH_SHELL_SCRAMBLE_10") => body.set("conch_clash", "10x"),
                Some("CONCH_SHELL_SCRAMBLE_33") => body.set("conch_clash", "33x"),
                _ => {}
            }
        }
        _ => {}
    }
    Some(body)
}

/// Rank and series progress. SplatNet gives the rank a battle was played at,
/// and a series only says which rank it ended on.
fn anarchy(body: &mut Fields, detail: &Value, listing: &Value) {
    let matched = &detail["bankaraMatch"];
    let power = &matched["bankaraPower"]["power"];
    if power.is_null() {
        body.copy("series_weapon_power_after", &matched["weaponPower"]);
    } else {
        body.copy("bankara_power_after", power);
    }
    body.copy("rank_exp_change", &matched["earnedUdemaePoint"]);

    let before = &listing["game"]["udemae"];
    rank(body, "rank_before", before);
    let series = &listing["group"]["bankaraMatchChallenge"];
    if !series.is_object() {
        return;
    }
    body.copy("rank_up_battle", &series["isPromo"]);
    let newest = is_newest(listing);
    if !series["udemaeAfter"].is_null() {
        // Only the last battle of a series can change the rank.
        rank(body, "rank_after", if newest { &series["udemaeAfter"] } else { before });
    }
    if newest {
        body.copy("challenge_win", &series["winCount"]);
        body.copy("challenge_lose", &series["loseCount"]);
        if matched["earnedUdemaePoint"].is_null() {
            body.copy("rank_exp_change", &series["earnedUdemaePoint"]);
        }
    }
}

/// "S+3" becomes `s+` and 3.
fn rank(body: &mut Fields, name: &str, rank: &Value) {
    let Some(rank) = rank.as_str() else { return };
    let rank = rank.to_lowercase();
    let letters = rank.trim_end_matches(|c: char| c.is_ascii_digit());
    body.set(name, letters);
    body.set(&format!("{name}_s_plus"), rank[letters.len()..].parse::<u32>().ok());
}

fn is_newest(listing: &Value) -> bool {
    listing["position"] == 0
}

fn player(index: usize, player: &Value) -> Fields {
    let mut fields = Fields::default();
    fields.set("me", player["isMyself"] == true);
    fields.copy("name", &player["name"]);
    fields.copy("number", &player["nameId"]);
    fields.copy("splashtag_title", &player["byname"]);
    results(&mut fields, index, player);
    let played = player["result"].is_object();
    fields.set("disconnected", !played);
    if played {
        fields.set("crown", player["crown"] == true);
        fields.set(
            "gears",
            json!({
                "headgear": gear(&player["headGear"]),
                "clothing": gear(&player["clothingGear"]),
                "shoes": gear(&player["shoesGear"]),
            }),
        );
    }
    fields
}

/// What one player did. The person's own also go on the battle itself.
fn results(fields: &mut Fields, index: usize, player: &Value) {
    fields.set("rank_in_team", index + 1);
    fields.set("weapon", number(&player["weapon"]["id"]));
    fields.copy("inked", &player["paint"]);
    fields.set("species", player["species"].as_str().map(str::to_lowercase));
    let result = &player["result"];
    // SplatNet counts assists as kills.
    if let (Some(both), Some(assists)) = (result["kill"].as_i64(), result["assist"].as_i64()) {
        fields.set("kill_or_assist", both);
        fields.set("assist", assists);
        fields.set("kill", both - assists);
    }
    fields.copy("death", &result["death"]);
    fields.copy("special", &result["special"]);
    fields.copy("signal", &result["noroshiTry"]);
}

fn gear(gear: &Value) -> Value {
    // Names are English, because the app always asks for English.
    let ability = |power: &Value| match power["name"].as_str() {
        None | Some("Unknown") => Value::Null,
        Some(name) => slug(name).into(),
    };
    json!({
        // Not in stat.ink's format. Inklog adds it to battles it has without.
        "name": gear["name"],
        "primary_ability": ability(&gear["primaryGearPower"]),
        "secondary_abilities": list(&gear["additionalGearPowers"]).map(ability).collect::<Vec<_>>(),
    })
}

fn shift(detail: &Value, previous: Option<&Value>) -> Option<Fields> {
    let rule = detail["rule"].as_str()?;
    let eggstra = rule == "TEAM_CONTEST";
    let private = rule.starts_with("PRIVATE") || detail["jobPoint"].is_null();

    let mut body = Fields::default();
    body.set("private", private);
    body.set("big_run", rule == "BIG_RUN");
    body.set("eggstra_work", eggstra);
    body.set("stage", number(&detail["coopStage"]["id"]));
    body.set("start_at", time(&detail["playedTime"])?);
    if !eggstra {
        body.set("danger_rate", percent(&detail["dangerRate"]));
    }
    body.copy("king_smell", &detail["smellMeter"]);

    // The wave the shift ended on: 0 if it never failed, negative if the
    // player left.
    let all = if eggstra { 5 } else { 3 };
    let waves: Vec<&Value> = list(&detail["waveResults"]).collect();
    match detail["resultWave"].as_i64()? {
        0 => body.set("clear_waves", all),
        ended if ended > 0 => {
            body.set("clear_waves", ended - 1);
            let last = waves.get(ended as usize - 1);
            let met_quota = last.is_some_and(|wave| {
                matches!(
                    (wave["teamDeliverCount"].as_i64(), wave["deliverNorm"].as_i64()),
                    (Some(delivered), Some(quota)) if delivered >= quota
                )
            });
            if met_quota {
                body.set("fail_reason", "wipe_out");
            }
        }
        _ => {}
    }
    if detail["bossResult"].is_object() {
        body.set("king_salmonid", number(&detail["bossResult"]["boss"]["id"]));
        body.copy("clear_extra", &detail["bossResult"]["hasDefeatBoss"]);
    }

    if !private && !eggstra {
        let title = number(&detail["afterGrade"]["id"]);
        body.set("title_after", title.clone());
        body.copy("title_exp_after", &detail["afterGradePoint"]);
        if let Some(previous) = previous {
            if previous["coopStage"]["id"] == detail["coopStage"]["id"] {
                body.set("title_before", number(&previous["afterGrade"]["id"]));
                body.copy("title_exp_before", &previous["afterGradePoint"]);
            } else {
                // A new rotation starts everybody at 40 of their own title.
                body.set("title_before", title);
                body.set("title_exp_before", 40);
            }
        }
    }

    let team: Vec<&Value> =
        std::iter::once(&detail["myResult"]).chain(list(&detail["memberResults"])).collect();
    let sum = |values: &[&Value], name: &str| -> i64 {
        values.iter().filter_map(|value| value[name].as_i64()).sum()
    };
    body.set("golden_eggs", sum(&waves, "teamDeliverCount"));
    body.set("power_eggs", sum(&team, "deliverCount"));
    for metal in ["gold", "silver", "bronze"] {
        body.copy(&format!("{metal}_scale"), &detail["scale"][metal]);
    }
    for (name, field) in
        [("job_score", "jobScore"), ("job_rate", "jobRate"), ("job_bonus", "jobBonus"), ("job_point", "jobPoint")]
    {
        body.copy(name, &detail[field]);
    }

    let players: Vec<Value> =
        team.iter().enumerate().map(|(index, one)| Value::Object(worker(index == 0, one).0)).collect();
    body.set("players", players);
    let waves: Vec<Value> = waves.into_iter().map(|one| Value::Object(wave(one).0)).collect();
    body.set("waves", waves);

    let mut bosses = Fields::default();
    for enemy in list(&detail["enemyResults"]) {
        if let Some(name) = boss(&number(&enemy["enemy"]["id"])) {
            bosses.set(
                name,
                json!({
                    "appearances": enemy["popCount"],
                    "defeated": enemy["teamDefeatCount"],
                    "defeated_by_me": enemy["defeatCount"],
                }),
            );
        }
    }
    body.set("bosses", bosses.0);
    Some(body)
}

fn worker(me: bool, result: &Value) -> Fields {
    let player = &result["player"];
    let mut fields = Fields::default();
    fields.set("me", me);
    fields.copy("name", &player["name"]);
    fields.copy("number", &player["nameId"]);
    fields.copy("splashtag_title", &player["byname"]);
    fields.set("species", player["species"].as_str().map(str::to_lowercase));
    fields.set("uniform", number(&player["uniform"]["id"]));
    let counts = [
        ("golden_eggs", "goldenDeliverCount"),
        ("power_eggs", "deliverCount"),
        ("rescue", "rescueCount"),
        ("rescued", "rescuedCount"),
        ("defeat_boss", "defeatEnemyCount"),
    ];
    for (name, field) in counts {
        fields.copy(name, &result[field]);
    }
    fields.copy("golden_assist", &result["goldenAssistCount"]);
    // SplatNet doesn't say who left. Somebody who did nothing at all did.
    fields.set("disconnected", counts.iter().all(|(_, field)| result[*field] == 0));

    let special = &result["specialWeapon"];
    let special = match special["weaponId"].as_i64() {
        Some(id) => id.into(),
        None => number(&special["id"]),
    };
    fields.set("special", special_name(&special));
    let weapons: Vec<Value> = list(&result["weapons"])
        .map(|weapon| match weapon["name"].as_str().map(slug) {
            Some(name) if name != "random" && !name.is_empty() => name.into(),
            _ => Value::Null,
        })
        .collect();
    fields.set("weapons", weapons);
    fields
}

fn wave(wave: &Value) -> Fields {
    let mut fields = Fields::default();
    fields.set(
        "tide",
        match wave["waterLevel"].as_i64() {
            Some(0) => "low",
            Some(2) => "high",
            _ => "normal",
        },
    );
    fields.copy("golden_quota", &wave["deliverNorm"]);
    fields.copy("golden_delivered", &wave["teamDeliverCount"]);
    fields.copy("golden_appearances", &wave["goldenPopCount"]);
    fields.set(
        "event",
        match number(&wave["eventWave"]["id"]).as_i64() {
            Some(1) => Some("rush"),
            Some(2) => Some("goldie_seeking"),
            Some(3) => Some("the_griller"),
            Some(4) => Some("the_mothership"),
            Some(5) => Some("fog"),
            Some(6) => Some("cohock_charge"),
            Some(7) => Some("giant_tornado"),
            Some(8) => Some("mudmouth_eruption"),
            _ => None,
        },
    );
    let mut uses: Map<String, Value> = Map::new();
    for special in list(&wave["specialWeapons"]) {
        let name = special_name(&number(&special["id"])).unwrap_or("unknown");
        let used = uses.get(name).and_then(Value::as_i64).unwrap_or(0);
        uses.insert(name.to_owned(), (used + 1).into());
    }
    fields.set("special_uses", uses);
    fields
}

fn special_name(id: &Value) -> Option<&'static str> {
    Some(match id.as_i64()? {
        20006 => "nicedama",
        20007 => "hopsonar",
        20009 => "megaphone51",
        20010 => "jetpack",
        20012 => "kanitank",
        20013 => "sameride",
        20014 => "tripletornado",
        20017 => "teioika",
        20018 => "ultra_chakuchi",
        _ => return None,
    })
}

fn boss(id: &Value) -> Option<&'static str> {
    Some(match id.as_i64()? {
        4 => "bakudan",
        5 => "katapad",
        6 => "teppan",
        7 => "hebi",
        8 => "tower",
        9 => "mogura",
        10 => "koumori",
        11 => "hashira",
        12 => "diver",
        13 => "tekkyu",
        14 => "nabebuta",
        15 => "kin_shake",
        17 => "grill",
        20 => "doro_shake",
        _ => return None,
    })
}

/// The number inside a SplatNet ID: "VsStage-12" gives 12.
fn number(id: &Value) -> Value {
    let read = || {
        let plain = String::from_utf8(STANDARD.decode(id.as_str()?).ok()?).ok()?;
        plain.rsplit('-').next()?.parse::<i64>().ok()
    };
    read().into()
}

fn time(value: &Value) -> Option<i64> {
    Some(chrono::DateTime::parse_from_rfc3339(value.as_str()?).ok()?.timestamp())
}

/// SplatNet's fractions as a percentage, without the noise that multiplying
/// floats adds.
fn percent(ratio: &Value) -> Option<f64> {
    Some((ratio.as_f64()? * 1e6).round() / 1e4)
}

fn color(color: &Value) -> Option<String> {
    let mut hex = String::new();
    for channel in ["r", "g", "b", "a"] {
        let level = color[channel].as_f64()?.clamp(0.0, 1.0) * 255.0;
        hex += &format!("{:02x}", level as u8);
    }
    Some(hex)
}

/// "Ink Saver (Main)" becomes `ink_saver_main`.
fn slug(name: &str) -> String {
    name.to_lowercase()
        .chars()
        .filter_map(|c| match c {
            ' ' | '-' => Some('_'),
            c if c.is_alphanumeric() => Some(c),
            _ => None,
        })
        .collect()
}

fn list(value: &Value) -> impl Iterator<Item = &Value> {
    value.as_array().into_iter().flatten()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_ranks() {
        let read = |value: &str| {
            let mut body = Fields::default();
            rank(&mut body, "rank_before", &value.into());
            Value::Object(body.0)
        };
        assert_eq!(read("S+12"), json!({ "rank_before": "s+", "rank_before_s_plus": 12 }));
        assert_eq!(read("A-"), json!({ "rank_before": "a-" }));
        assert_eq!(read("S"), json!({ "rank_before": "s" }));
    }

    #[test]
    fn names_things_like_stat_ink() {
        assert_eq!(slug("Ink Saver (Main)"), "ink_saver_main");
        assert_eq!(slug("Last-Ditch Effort"), "last_ditch_effort");
        assert_eq!(slug("Splattershot Jr."), "splattershot_jr");
        assert_eq!(slug("S-BLAST '92"), "s_blast_92");
        assert_eq!(slug(".52 Gal"), "52_gal");
    }
}
