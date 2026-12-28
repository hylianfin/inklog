//! Reading battles and Salmon Run shifts from SplatNet 3.

use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::error::{Error, Result};
use crate::game;
use crate::net::{Net, WEB_VIEW_AGENT};
use crate::nintendo::Account;

/// Used if SplatNet's own version can't be read off its page.
const FALLBACK_VERSION: &str = "10.0.0-d15503c4";

/// SplatNet only answers queries its own site makes, named by their hash.
struct Query {
    hash: &'static str,
    /// Where the history sits in the answer.
    root: &'static str,
}

const LATEST: Query = Query {
    hash: "b24d22fd6cb251c515c2b90044039698aa27bc1fab15801d83014d919cd45780",
    root: "latestBattleHistories",
};
const REGULAR: Query = Query {
    hash: "2fe6ea7a2de1d6a888b7bd3dbeb6acc8e3246f055ca39b80c4531bbcd0727bba",
    root: "regularBattleHistories",
};
const ANARCHY: Query = Query {
    hash: "9863ea4744730743268e2940396e21b891104ed40e2286789f05100b45a0b0fd",
    root: "bankaraBattleHistories",
};
const X_BATTLE: Query = Query {
    hash: "eb5996a12705c2e94813a62e05c0dc419aad2811b8d49d53e5732290105559cb",
    root: "xBattleHistories",
};
const CHALLENGE: Query = Query {
    hash: "e47f9aac5599f75c842335ef0ab8f4c640e8bf2afe588a3b1d4b480ee79198ac",
    root: "eventBattleHistories",
};
const PRIVATE: Query = Query {
    hash: "fef94f39b9eeac6b2fac4de43bc0442c16a9f2df95f4d367dd8a79d7c5ed5ce7",
    root: "privateBattleHistories",
};
const SALMON: Query = Query {
    hash: "e11a8cf2c3de7348495dea5cdcaa25e0c153541c4ed63f044b6c174bc5b703df",
    root: "coopResult",
};
const BATTLE_DETAIL: &str = "94faa2ff992222d11ced55e0f349920a82ac50f414ae33c83d1d1c9d8161c5dd";
const SALMON_DETAIL: &str = "f2d55873a9281213ae27edc171e2b19131b3021a2ae263757543cdd3bf015cc8";

const PLAYER: &str = "a654ecc80161a7ca5c38761c1d9e502d405eae764e2d343618b9c74b1dc0a80f";

/// Who the account belongs to in the game. SplatNet leaves fields out for new
/// players, so each one may be missing.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Player {
    pub name: Option<String>,
    /// The line above the name on a Splashtag.
    pub title: Option<String>,
    /// The number after the # on a Splashtag.
    pub number: Option<String>,
    pub level: Option<u64>,
    pub rank: Option<String>,
    pub wins: Option<u64>,
}

/// One line of a history list.
pub struct Listed {
    pub key: String,
    pub id: String,
    /// `{ "game": …, "group": …, "position": … }`. The group holds series and
    /// X Battle progress, which the detail page doesn't repeat. Position 0 is
    /// the newest game of its group, the one that progress is about.
    pub listing: Value,
}

pub struct SplatNet<'a> {
    net: &'a Net,
    /// Updated in place when a token is renewed.
    account: &'a mut Account,
}

impl<'a> SplatNet<'a> {
    pub fn new(net: &'a Net, account: &'a mut Account) -> Self {
        Self { net, account }
    }

    /// The last 50 battles of any kind.
    pub async fn latest(&mut self) -> Result<Vec<Listed>> {
        self.history(&LATEST).await
    }

    /// The last 50 battles of each kind.
    pub async fn every_mode(&mut self) -> Result<Vec<Listed>> {
        let mut all = Vec::new();
        for query in [&REGULAR, &ANARCHY, &X_BATTLE, &CHALLENGE, &PRIVATE] {
            all.extend(self.history(query).await?);
        }
        Ok(all)
    }

    pub async fn shifts(&mut self) -> Result<Vec<Listed>> {
        self.history(&SALMON).await
    }

    pub async fn player(&mut self) -> Result<Player> {
        let data = self.ask(PLAYER, json!({})).await?;
        let text = |path: &str| data.pointer(path).and_then(Value::as_str).map(str::to_owned);
        let count = |path: &str| data.pointer(path).and_then(Value::as_u64);
        Ok(Player {
            name: text("/currentPlayer/name"),
            title: text("/currentPlayer/byname"),
            number: text("/currentPlayer/nameId"),
            level: count("/playHistory/rank"),
            rank: text("/playHistory/udemae"),
            wins: count("/playHistory/winCountTotal"),
        })
    }

    /// None if SplatNet no longer has it.
    pub async fn battle(&mut self, id: &str) -> Result<Option<Value>> {
        let mut data = self.ask(BATTLE_DETAIL, json!({ "vsResultId": id })).await?;
        Ok(present(data["vsHistoryDetail"].take()))
    }

    pub async fn shift(&mut self, id: &str) -> Result<Option<Value>> {
        let mut data = self.ask(SALMON_DETAIL, json!({ "coopHistoryDetailId": id })).await?;
        Ok(present(data["coopHistoryDetail"].take()))
    }

    async fn history(&mut self, query: &Query) -> Result<Vec<Listed>> {
        let mut data = self.ask(query.hash, json!({})).await?;
        let Value::Array(groups) = data[query.root]["historyGroups"]["nodes"].take() else {
            return Err(Error::AppOutdated);
        };
        let mut listed = Vec::new();
        for mut group in groups {
            let games = group["historyDetails"]["nodes"].take();
            if let Some(group) = group.as_object_mut() {
                group.remove("historyDetails");
            }
            for (position, game) in games.as_array().into_iter().flatten().enumerate() {
                let Some(id) = game["id"].as_str() else { continue };
                let Some(key) = game::key(id) else { return Err(Error::AppOutdated) };
                listed.push(Listed {
                    key,
                    id: id.to_owned(),
                    listing: json!({ "game": game, "group": group, "position": position }),
                });
            }
        }
        Ok(listed)
    }

    async fn ask(&mut self, hash: &str, variables: Value) -> Result<Value> {
        if self.account.bullet_token.is_none() {
            self.renew().await?;
        }
        match self.send(hash, &variables).await {
            Err(Error::TokenExpired) => {
                self.renew().await?;
                self.send(hash, &variables).await
            }
            answer => answer,
        }
    }

    async fn send(&self, hash: &str, variables: &Value) -> Result<Value> {
        let account = &*self.account;
        let site = &self.net.at.splatnet;
        let response = self
            .net
            .http
            .post(format!("{site}/api/graphql"))
            .bearer_auth(account.bullet_token.as_deref().unwrap_or_default())
            .header("User-Agent", WEB_VIEW_AGENT)
            // Names come back in this language. Fixed to English so Inklog
            // gets the same ones from everybody.
            .header("Accept-Language", "en-US")
            .header("X-Web-View-Ver", self.net.splatnet_version().await)
            .header("X-Requested-With", "com.nintendo.znca")
            .header("Accept", "*/*")
            .header("Origin", site)
            .header(
                "Referer",
                format!("{site}/?lang=en-US&na_country={}&na_lang=en-US", account.country),
            )
            .header(
                "Cookie",
                format!("_gtoken={}", account.game_token.as_deref().unwrap_or_default()),
            )
            .json(&json!({
                "extensions": { "persistedQuery": { "sha256Hash": hash, "version": 1 } },
                "variables": variables,
            }))
            .send()
            .await?;
        if response.status() == 401 {
            return Err(Error::TokenExpired);
        }
        let mut body = crate::net::json(response, "Reading SplatNet 3").await?;
        match body["data"].take() {
            // An unknown query hash answers 200 with `errors` and no data.
            Value::Null => Err(Error::AppOutdated),
            data => Ok(data),
        }
    }

    /// Gets a new bullet token, and a new game token only if the current one
    /// has run out: that step goes through nxapi, which limits how often.
    async fn renew(&mut self) -> Result<()> {
        if let Some(game_token) = self.account.game_token.clone() {
            match self.net.bullet_token(self.account, &game_token).await {
                Ok(bullet_token) => {
                    self.account.bullet_token = Some(bullet_token);
                    return Ok(());
                }
                Err(Error::TokenExpired) => {}
                Err(other) => return Err(other),
            }
        }
        let session_token = self.account.session_token.clone().ok_or(Error::PastedTokensExpired)?;
        let game_token = self.net.game_token(&session_token).await?;
        // Kept before the next step, so a failure there doesn't waste it.
        self.account.game_token = Some(game_token.clone());
        self.account.bullet_token = Some(self.net.bullet_token(self.account, &game_token).await?);
        Ok(())
    }
}

fn present(value: Value) -> Option<Value> {
    (!value.is_null()).then_some(value)
}

impl Net {
    /// SplatNet rejects clients that report an old version of its site.
    pub(crate) async fn splatnet_version(&self) -> &str {
        self.splatnet_version
            .get_or_init(async || {
                self.read_splatnet_version().await.unwrap_or_else(|| FALLBACK_VERSION.to_owned())
            })
            .await
    }

    async fn read_splatnet_version(&self) -> Option<String> {
        let site = &self.at.splatnet;
        let page = self.page(site).await?;
        let script = Regex::new(r#"src="(/static/[^"]+\.js)""#).ok()?;
        let script = script.captures(&page)?.get(1)?.as_str().to_owned();
        version_in(&self.page(&format!("{site}{script}")).await?)
    }

    async fn page(&self, url: &str) -> Option<String> {
        let request = self
            .http
            .get(url)
            .header("User-Agent", WEB_VIEW_AGENT)
            .header("X-Requested-With", "com.nintendo.znca");
        request.send().await.ok()?.error_for_status().ok()?.text().await.ok()
    }
}

/// The site builds its version from a release number and a commit hash.
fn version_in(script: &str) -> Option<String> {
    let version = Regex::new(
        r#""([0-9a-f]{8})[0-9a-f]{32}"[^`]*"revision_info_not_set"\}`,[^`]*`(\d+\.\d+\.\d+)-"#,
    );
    let found = version.ok()?.captures(script)?;
    Some(format!("{}-{}", &found[2], &found[1]))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_site_version() {
        let script = r#"const L4=`${(null===(I4="d15503c46ed2e426fb3f57972d5f8c9707dcc53e")?void 0:I4.substring(0,8))||"revision_info_not_set"}`,x4=`10.0.0-${L4}`;"#;
        assert_eq!(version_in(script).unwrap(), "10.0.0-d15503c4");
        assert_eq!(version_in("nothing here"), None);
    }
}
