//! Turning SplatNet 3's answers into what the window shows.
//!
//! Reading is forgiving on purpose: Nintendo adds and drops fields between
//! seasons, and a missing one should blank a label, not lose the game. The
//! full answer is in the store either way.

use base64::{Engine, engine::general_purpose::STANDARD};
use serde::Serialize;
use serde_json::Value;

use crate::store::{StoredGame, Upload};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Battle,
    Salmon,
}

impl Kind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Battle => "battle",
            Self::Salmon => "salmon",
        }
    }
}

/// `20261227T184200_<uuid>` out of a SplatNet ID.
///
/// A battle has a different ID in each list it shows up in ("latest",
/// "Anarchy" and so on). Only this last part stays the same.
pub fn key(splatnet_id: &str) -> Option<String> {
    let plain = String::from_utf8(STANDARD.decode(splatnet_id).ok()?).ok()?;
    let key = plain.rsplit(':').next()?;
    let (time, uuid) = key.split_once('_')?;
    (time.len() == 15 && uuid.len() == 36).then(|| key.to_owned())
}

/// The key of the shift played before this one.
pub fn previous(detail: &Value) -> Option<String> {
    key(detail["previousHistoryDetail"]["id"].as_str()?)
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Card {
    pub key: String,
    pub played_at: String,
    pub upload: &'static str,
    pub refusal: Option<String>,
    #[serde(flatten)]
    pub game: Game,
}

#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Game {
    Battle(Battle),
    Salmon(Salmon),
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Battle {
    /// win, loss, draw, or void for a loss that didn't count.
    pub outcome: &'static str,
    pub knockout: bool,
    /// Which part of the sidebar it belongs to.
    pub group: &'static str,
    pub mode: String,
    pub rule: String,
    pub stage: String,
    pub seconds: u64,
    /// Ours first.
    pub teams: Vec<Team>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Team {
    /// This match's ink, as `#rrggbb`.
    pub ink: String,
    pub name: Option<String>,
    /// "54.3%" in Turf War, a count in the other rules.
    pub score: Option<String>,
    /// How much of the bar this team gets. All teams add up to 1.
    pub share: f64,
    pub players: Vec<Player>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Player {
    pub name: String,
    pub me: bool,
    pub weapon: String,
    pub paint: u64,
    /// None when the player disconnected.
    pub tally: Option<Tally>,
}

#[derive(Debug, Serialize)]
pub struct Tally {
    pub kills: u64,
    pub assists: u64,
    pub deaths: u64,
    pub specials: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Salmon {
    pub shift: &'static str,
    pub stage: String,
    pub waves_cleared: u64,
    pub waves: u64,
    /// None when the player disconnected.
    pub cleared: Option<bool>,
    pub hazard_percent: u64,
    pub golden_eggs: u64,
    pub power_eggs: u64,
    pub rescues: u64,
    pub rescued: u64,
    pub grade: Option<String>,
    pub weapons: Vec<String>,
}

pub fn card(stored: &StoredGame) -> Card {
    let detail = &stored.detail;
    Card {
        key: stored.key.clone(),
        played_at: text(detail, "/playedTime"),
        upload: match stored.upload {
            Upload::Waiting => "waiting",
            Upload::Sent => "sent",
            Upload::Refused(_) => "refused",
        },
        refusal: match &stored.upload {
            Upload::Refused(why) => Some(why.clone()),
            _ => None,
        },
        game: match stored.kind {
            Kind::Battle => Game::Battle(battle(detail)),
            Kind::Salmon => Game::Salmon(salmon(detail)),
        },
    }
}

fn battle(detail: &Value) -> Battle {
    let mut sources = vec![&detail["myTeam"]];
    sources.extend(list(detail, "/otherTeams"));
    let amounts: Vec<Option<f64>> = sources
        .iter()
        .map(|team| number(team, "/result/paintRatio").or_else(|| number(team, "/result/score")))
        .collect();
    let total: f64 = amounts.iter().flatten().sum();
    let teams = sources
        .iter()
        .zip(amounts)
        .map(|(team, amount)| Team {
            ink: ink(&team["color"]),
            name: some_text(team, "/festTeamName"),
            score: match number(team, "/result/paintRatio") {
                Some(ratio) => Some(format!("{:.1}%", ratio * 100.0)),
                None => number(team, "/result/score").map(|score| score.to_string()),
            },
            share: match amount {
                Some(amount) if total > 0.0 => amount / total,
                _ if total > 0.0 => 0.0,
                _ => 1.0 / sources.len() as f64,
            },
            players: list(team, "/players").map(player).collect(),
        })
        .collect();

    Battle {
        outcome: match text(detail, "/judgement").as_str() {
            "WIN" => "win",
            "LOSE" | "DEEMED_LOSE" => "loss",
            "EXEMPTED_LOSE" => "void",
            _ => "draw",
        },
        knockout: matches!(text(detail, "/knockout").as_str(), "WIN" | "LOSE"),
        group: match text(detail, "/vsMode/mode").as_str() {
            "REGULAR" => "regular",
            "BANKARA" => "anarchy",
            "X_MATCH" => "x",
            "LEAGUE" => "challenge",
            "FEST" => "splatfest",
            "PRIVATE" => "private",
            _ => "other",
        },
        mode: mode(detail),
        rule: text(detail, "/vsRule/name"),
        stage: text(detail, "/vsStage/name"),
        seconds: count(detail, "/duration"),
        teams,
    }
}

fn mode(detail: &Value) -> String {
    match text(detail, "/vsMode/mode").as_str() {
        "REGULAR" => "Regular Battle".into(),
        "BANKARA" if text(detail, "/bankaraMatch/mode") == "OPEN" => "Anarchy Open".into(),
        "BANKARA" => "Anarchy Series".into(),
        "X_MATCH" => "X Battle".into(),
        "FEST" => "Splatfest".into(),
        "PRIVATE" => "Private Battle".into(),
        "LEAGUE" => some_text(detail, "/leagueMatch/leagueMatchEvent/name")
            .unwrap_or_else(|| "Challenge".into()),
        other => other.to_owned(),
    }
}

fn player(player: &Value) -> Player {
    let result = &player["result"];
    let assists = count(result, "/assist");
    Player {
        name: text(player, "/name"),
        me: player["isMyself"] == true,
        weapon: text(player, "/weapon/name"),
        paint: count(player, "/paint"),
        tally: result.is_object().then(|| Tally {
            // SplatNet counts assists as kills.
            kills: count(result, "/kill").saturating_sub(assists),
            assists,
            deaths: count(result, "/death"),
            specials: count(result, "/special"),
        }),
    }
}

fn salmon(detail: &Value) -> Salmon {
    let rule = text(detail, "/rule");
    let waves = if rule == "TEAM_CONTEST" { 5 } else { 3 };
    // The wave the shift failed on, 0 if it never did, negative on a disconnect.
    let ended = detail.pointer("/resultWave").and_then(Value::as_i64).unwrap_or(-1);
    let mine = &detail["myResult"];
    Salmon {
        shift: match rule.as_str() {
            "BIG_RUN" => "Big Run",
            "TEAM_CONTEST" => "Eggstra Work",
            _ => "Salmon Run",
        },
        stage: text(detail, "/coopStage/name"),
        waves_cleared: match ended {
            0 => waves,
            wave => (wave - 1).max(0) as u64,
        },
        waves,
        cleared: (ended >= 0).then_some(ended == 0),
        hazard_percent: (number(detail, "/dangerRate").unwrap_or(0.0) * 100.0).round() as u64,
        golden_eggs: count(mine, "/goldenDeliverCount"),
        power_eggs: count(mine, "/deliverCount"),
        rescues: count(mine, "/rescueCount"),
        rescued: count(mine, "/rescuedCount"),
        grade: some_text(detail, "/afterGrade/name").map(|grade| {
            match detail.pointer("/afterGradePoint").and_then(Value::as_u64) {
                Some(points) => format!("{grade} {points}"),
                None => grade,
            }
        }),
        weapons: list(mine, "/weapons").map(|weapon| text(weapon, "/name")).collect(),
    }
}

fn ink(color: &Value) -> String {
    let channel = |name| {
        let level = color.get(name).and_then(Value::as_f64).unwrap_or(0.5);
        (level.clamp(0.0, 1.0) * 255.0).round() as u8
    };
    format!("#{:02x}{:02x}{:02x}", channel("r"), channel("g"), channel("b"))
}

fn some_text(value: &Value, pointer: &str) -> Option<String> {
    value.pointer(pointer)?.as_str().map(str::to_owned)
}

fn text(value: &Value, pointer: &str) -> String {
    some_text(value, pointer).unwrap_or_default()
}

fn number(value: &Value, pointer: &str) -> Option<f64> {
    value.pointer(pointer)?.as_f64()
}

fn count(value: &Value, pointer: &str) -> u64 {
    value.pointer(pointer).and_then(Value::as_u64).unwrap_or(0)
}

fn list<'a>(value: &'a Value, pointer: &str) -> impl Iterator<Item = &'a Value> + use<'a> {
    value.pointer(pointer).and_then(Value::as_array).into_iter().flatten()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const UUID: &str = "0f7a3c52-9d1e-4b86-a0c4-5e2b71d8f936";

    fn id(list: &str) -> String {
        STANDARD.encode(format!("VsHistoryDetail-u-abcdefghij:{list}:20261227T184200_{UUID}"))
    }

    #[test]
    fn one_battle_has_one_key_in_every_list() {
        let expected = format!("20261227T184200_{UUID}");
        assert_eq!(key(&id("RECENT")).unwrap(), expected);
        assert_eq!(key(&id("BANKARA")).unwrap(), expected);
        let shift = STANDARD.encode(format!("CoopHistoryDetail-u-abcdefghij:20261227T184200_{UUID}"));
        assert_eq!(key(&shift).unwrap(), expected);
        assert_eq!(key("not an id"), None);
        assert_eq!(key(&STANDARD.encode("VsStage-12")), None);
    }

    #[test]
    fn assists_are_not_counted_as_kills() {
        let tally = player(&json!({ "result": { "kill": 11, "assist": 3, "death": 5, "special": 2 } }))
            .tally
            .unwrap();
        assert_eq!((tally.kills, tally.assists), (8, 3));
        assert!(player(&json!({ "result": null })).tally.is_none());
    }

    #[test]
    fn shares_fill_the_bar() {
        let team = |result: Value| json!({ "color": { "r": 1.0, "g": 0.5, "b": 0.0 }, "result": result });
        let shares = |mine: Value, theirs: Value| -> Vec<f64> {
            battle(&json!({ "myTeam": team(mine), "otherTeams": [team(theirs)] }))
                .teams
                .iter()
                .map(|team| team.share)
                .collect()
        };
        assert_eq!(shares(json!({ "score": 100 }), json!({ "score": 0 })), [1.0, 0.0]);
        assert_eq!(shares(json!({ "score": 0 }), json!({ "score": 0 })), [0.5, 0.5]);
        assert_eq!(shares(json!(null), json!(null)), [0.5, 0.5]);
        let turf = shares(json!({ "paintRatio": 0.6 }), json!({ "paintRatio": 0.2 }));
        assert!((turf[0] - 0.75).abs() < 1e-9 && (turf[1] - 0.25).abs() < 1e-9);
        assert_eq!(ink(&json!({ "r": 1.0, "g": 0.5, "b": 0.0 })), "#ff8000");
    }

    #[test]
    fn counts_waves() {
        let shift = |rule: &str, wave: i64| salmon(&json!({ "rule": rule, "resultWave": wave }));
        assert_eq!((shift("REGULAR", 0).waves_cleared, shift("REGULAR", 0).cleared), (3, Some(true)));
        assert_eq!((shift("REGULAR", 2).waves_cleared, shift("REGULAR", 2).cleared), (1, Some(false)));
        assert_eq!((shift("TEAM_CONTEST", 0).waves_cleared, shift("TEAM_CONTEST", 0).waves), (5, 5));
        assert_eq!((shift("REGULAR", -1).waves_cleared, shift("REGULAR", -1).cleared), (0, None));
    }
}
