//! The HTTP client and the addresses every request goes to.

use std::time::Duration;

use serde::Deserialize;
use serde_json::Value;
use tokio::sync::OnceCell;

use crate::error::{Error, Result};

/// SplatNet 3 is a website meant for the Switch app's web view, so requests to
/// it carry that browser's user agent.
pub const WEB_VIEW_AGENT: &str = "Mozilla/5.0 (Linux; Android 14; Pixel 7a) \
     AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36";

/// Tests swap these for a local mock server.
#[derive(Clone)]
pub struct Endpoints {
    pub accounts: String,
    pub accounts_api: String,
    pub coral: String,
    pub splatnet: String,
    pub nxapi_auth: String,
    pub nxapi: String,
}

impl Default for Endpoints {
    fn default() -> Self {
        Self {
            accounts: "https://accounts.nintendo.com".into(),
            accounts_api: "https://api.accounts.nintendo.com".into(),
            coral: "https://api-lp1.znc.srv.nintendo.net".into(),
            splatnet: "https://api.lp1.av5ja.srv.nintendo.net".into(),
            nxapi_auth: "https://nxapi-auth.fancy.org.uk".into(),
            nxapi: "https://nxapi-znca-api.fancy.org.uk/api/znca".into(),
        }
    }
}

/// This app's registration with nxapi, from `nxapi.json`. The ID is public,
/// there is no secret. nxapi's terms ask for `client_version` to be fixed in
/// the app, not looked up, and for contact details in the user agent.
#[derive(Clone, Default, Deserialize)]
pub struct NxapiClient {
    pub client_id: String,
    pub client_version: String,
    pub contact: String,
}

impl NxapiClient {
    pub fn bundled() -> Self {
        serde_json::from_str(include_str!("../nxapi.json")).expect("nxapi.json is valid")
    }

    pub fn is_complete(&self) -> bool {
        [&self.client_id, &self.client_version, &self.contact]
            .iter()
            .all(|field| !field.trim().is_empty())
    }

    pub fn user_agent(&self) -> String {
        format!("inklog-desktop/{} (+{})", env!("CARGO_PKG_VERSION"), self.contact)
    }
}

pub struct Net {
    pub http: reqwest::Client,
    pub at: Endpoints,
    pub nxapi: NxapiClient,
    pub(crate) splatnet_version: OnceCell<String>,
}

impl Net {
    pub fn new(at: Endpoints, nxapi: NxapiClient) -> Self {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .build()
            .expect("the HTTP client has a valid setup");
        Self { http, at, nxapi, splatnet_version: OnceCell::new() }
    }
}

/// Reads a JSON body. The body itself stays out of the error, because sign-in
/// responses contain tokens.
pub(crate) async fn json(response: reqwest::Response, step: &'static str) -> Result<Value> {
    let status = response.status();
    if !status.is_success() {
        return Err(Error::nintendo(step, format!("HTTP {}", status.as_u16())));
    }
    response.json().await.map_err(|_| Error::nintendo(step, "the response wasn't JSON"))
}

pub(crate) fn text(value: &Value, pointer: &str, step: &'static str) -> Result<String> {
    match value.pointer(pointer).and_then(Value::as_str) {
        Some(found) if !found.is_empty() => Ok(found.to_owned()),
        _ => Err(Error::nintendo(step, format!("{pointer} is missing from the response"))),
    }
}
