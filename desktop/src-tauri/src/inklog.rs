//! Sending games to Inklog. Its upload API is the same as stat.ink's.

use std::collections::HashSet;

use reqwest::{Response, StatusCode};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use url::{Host, Url};

use crate::convert::Upload;
use crate::error::{Error, Result};
use crate::game::Kind;

/// The public Inklog. The person can enter another address with their key.
pub const DEFAULT_ADDRESS: &str = "https://inklog-app.vercel.app";

pub enum Outcome {
    /// Inklog has it now, or had it already. It answers the same to both.
    Accepted,
    /// Inklog will never take this game, for the given reason. Anything that
    /// might work later is an `Err` instead, and the game stays in the queue.
    Refused(String),
}

/// Whose key it is.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Owner {
    pub handle: String,
    #[serde(default)]
    pub display_name: Option<String>,
}

pub struct Inklog {
    http: reqwest::Client,
    address: Url,
    key: String,
    /// IDs of the games Inklog already has: its latest 500 of each kind.
    games: HashSet<String>,
}

impl Inklog {
    pub fn new(http: reqwest::Client, address: &str, key: &str) -> Result<Self> {
        let key = key.trim();
        let valid = |byte: u8| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_');
        if key.len() != 43 || !key.bytes().all(valid) {
            return Err(Error::InklogKey);
        }
        let address = parse_address(address)?;
        Ok(Self { http, address, key: key.to_owned(), games: HashSet::new() })
    }

    pub async fn owner(&self) -> Result<Owner> {
        let answer = self.get("key").await?;
        serde_json::from_value(answer["player"].clone())
            .map_err(|_| Error::Inklog("it didn't say whose key this is".into()))
    }

    /// Asks which games Inklog has. Returns how many it listed.
    pub async fn list_games(&mut self) -> Result<usize> {
        self.games.clear();
        for list in ["s3s/uuid-list", "salmon/uuid-list"] {
            let Value::Array(ids) = self.get(list).await? else {
                return Err(Error::Inklog("it didn't list your games".into()));
            };
            self.games.extend(ids.iter().filter_map(Value::as_str).map(str::to_lowercase));
        }
        Ok(self.games.len())
    }

    pub fn has(&self, upload: &Upload) -> bool {
        self.games.contains(&upload.uuid)
    }

    /// Has Inklog check a game without saving it.
    pub async fn test(&self, upload: &Upload) -> Result<Outcome> {
        let mut body = upload.body.clone();
        body.insert("test".into(), json!("yes"));
        self.post(upload.kind, &body.into()).await
    }

    pub async fn send(&self, upload: &Upload) -> Result<Outcome> {
        if self.has(upload) {
            return Ok(Outcome::Accepted);
        }
        self.post(upload.kind, &upload.body.clone().into()).await
    }

    async fn post(&self, kind: Kind, body: &Value) -> Result<Outcome> {
        let request = self.http.post(self.at(kind.as_str())).json(body);
        let response = self.ask(request).await?;
        let status = response.status();
        if status.is_success() {
            return Ok(Outcome::Accepted);
        }
        match status {
            StatusCode::BAD_REQUEST => Ok(Outcome::Refused(reason(response).await)),
            StatusCode::PAYLOAD_TOO_LARGE => Ok(Outcome::Refused("it's too large".into())),
            _ => Err(problem(status)),
        }
    }

    async fn get(&self, path: &str) -> Result<Value> {
        let response = self.ask(self.http.get(self.at(path))).await?;
        let status = response.status();
        if !status.is_success() {
            return Err(problem(status));
        }
        response.json().await.map_err(|_| Error::Inklog("its answer wasn't JSON".into()))
    }

    async fn ask(&self, request: reqwest::RequestBuilder) -> Result<Response> {
        let agent = concat!("inklog-desktop/", env!("CARGO_PKG_VERSION"));
        request
            .bearer_auth(&self.key)
            .header("User-Agent", agent)
            .send()
            .await
            .map_err(|_| Error::InklogOffline(self.address.origin().ascii_serialization()))
    }

    fn at(&self, path: &str) -> String {
        format!("{}/api/v3/{path}", self.address.as_str().trim_end_matches('/'))
    }
}

/// The key goes along with every request, so it only travels encrypted or
/// within this computer.
fn parse_address(address: &str) -> Result<Url> {
    let url = Url::parse(address.trim()).map_err(|_| Error::InklogAddress)?;
    let local = match url.host() {
        Some(Host::Domain(name)) => name == "localhost",
        Some(Host::Ipv4(ip)) => ip.is_loopback(),
        Some(Host::Ipv6(ip)) => ip.is_loopback(),
        None => false,
    };
    let safe = url.scheme() == "https" || (url.scheme() == "http" && local);
    if safe && url.query().is_none() && url.fragment().is_none() { Ok(url) } else { Err(Error::InklogAddress) }
}

/// Inklog explains a refusal as `{"message": ["kill: Invalid input"]}`.
async fn reason(response: Response) -> String {
    let body: Value = response.json().await.unwrap_or_default();
    let messages: Vec<&str> = match &body["message"] {
        Value::Array(all) => all.iter().filter_map(Value::as_str).collect(),
        Value::String(one) => vec![one],
        _ => vec![],
    };
    if messages.is_empty() { "it didn't say why".into() } else { messages.join("; ") }
}

fn problem(status: StatusCode) -> Error {
    match status.as_u16() {
        401 => Error::InklogKeyRefused,
        429 => Error::InklogBusy,
        500.. => Error::InklogDown,
        code => Error::Inklog(format!("HTTP {code}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_sends_the_key_where_it_is_safe() {
        for fine in ["http://localhost:3000", "http://127.0.0.1:3001/", "https://inklog.example"] {
            assert!(parse_address(fine).is_ok(), "{fine}");
        }
        for unsafe_or_wrong in ["http://inklog.example", "http://localhost.evil.example", "localhost:3000", "ftp://localhost", ""] {
            assert!(parse_address(unsafe_or_wrong).is_err(), "{unsafe_or_wrong}");
        }
    }

    #[test]
    fn spots_keys_that_are_cut_off() {
        let new = |key: &str| Inklog::new(reqwest::Client::new(), DEFAULT_ADDRESS, key);
        assert!(new(&"a".repeat(43)).is_ok());
        assert!(new(&format!(" {}\n", "a-_9".repeat(11).get(..43).unwrap())).is_ok());
        assert!(matches!(new(&"a".repeat(42)), Err(Error::InklogKey)));
        assert!(matches!(new(&"!".repeat(43)), Err(Error::InklogKey)));
    }
}
