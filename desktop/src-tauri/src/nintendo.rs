//! Signing in: Nintendo Account → Switch app ("Coral") → SplatNet 3.
//!
//! 1. The person signs in on Nintendo's own page, in their own browser, and
//!    gives us the link behind "Select this account". That becomes a session
//!    token, which is long-lived and only ever sent to Nintendo.
//! 2. The session token buys a game token for SplatNet 3. Since Switch app
//!    3.0.1 those requests must be signed and encrypted the way the real app
//!    does it, which is what the third-party nxapi service provides.
//! 3. The game token buys a bullet token, which SplatNet 3 accepts for about
//!    two hours.

use base64::{Engine, engine::general_purpose::STANDARD, engine::general_purpose::URL_SAFE_NO_PAD};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use url::Url;

use crate::error::{Error, Result};
use crate::net::{Net, WEB_VIEW_AGENT, json, text};

const SWITCH_APP_ID: &str = "71b963c1b7b6d119";
const CALLBACK_SCHEME: &str = "npf71b963c1b7b6d119";
const SPLATNET_SERVICE_ID: u64 = 4834290508791808;

/// Kept in the system keychain, never in a file.
#[derive(Clone, PartialEq, Serialize, Deserialize)]
pub struct Account {
    /// None if the person pasted SplatNet 3 tokens instead of signing in.
    /// Those can't be renewed once the game token runs out.
    pub session_token: Option<String>,
    pub nickname: String,
    pub language: String,
    pub country: String,
    pub game_token: Option<String>,
    pub bullet_token: Option<String>,
}

impl Account {
    /// An account from tokens the person took out of the Switch app. The bullet
    /// token may be empty: the game token is enough to get one.
    pub fn from_tokens(game_token: &str, bullet_token: &str) -> Result<Self> {
        let game_token = pasted(game_token, "_gtoken=")?.ok_or(Error::NoGameToken)?;
        Ok(Self {
            session_token: None,
            nickname: String::new(),
            // What s3s assumes too. Tokens don't say where they are from.
            language: "en-US".into(),
            country: "US".into(),
            game_token: Some(game_token),
            bullet_token: pasted(bullet_token, "Bearer ")?,
        })
    }

    /// When the game token runs out, in seconds since 1970, if it says so.
    pub fn expires(&self) -> Option<u64> {
        let claims = self.game_token.as_deref()?.split('.').nth(1)?;
        let claims = URL_SAFE_NO_PAD.decode(claims.trim_end_matches('=')).ok()?;
        serde_json::from_slice::<Value>(&claims).ok()?.get("exp")?.as_u64()
    }
}

/// Tidies a pasted token. People often copy the cookie or header around it.
fn pasted(token: &str, prefix: &str) -> Result<Option<String>> {
    let token = token.trim().trim_matches(['"', '\'', ';']).trim();
    let token = token.strip_prefix(prefix).unwrap_or(token).trim();
    if token.is_empty() {
        return Ok(None);
    }
    let clean = token.bytes().all(|byte| byte.is_ascii_graphic() && !b"\"',;{}".contains(&byte));
    if clean { Ok(Some(token.to_owned())) } else { Err(Error::BrokenToken) }
}

/// One trip to Nintendo's sign-in page.
pub struct LoginAttempt {
    pub url: String,
    state: String,
    verifier: String,
}

impl LoginAttempt {
    pub fn new(net: &Net) -> Self {
        let state = URL_SAFE_NO_PAD.encode(rand::random::<[u8; 32]>());
        let verifier = URL_SAFE_NO_PAD.encode(rand::random::<[u8; 32]>());
        let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
        let url = Url::parse_with_params(
            &format!("{}/connect/1.0.0/authorize", net.at.accounts),
            [
                ("state", state.as_str()),
                ("redirect_uri", &format!("{CALLBACK_SCHEME}://auth")),
                ("client_id", SWITCH_APP_ID),
                ("scope", "openid user user.birthday user.mii user.screenName"),
                ("response_type", "session_token_code"),
                ("session_token_code_challenge", &challenge),
                ("session_token_code_challenge_method", "S256"),
                ("theme", "login_form"),
            ],
        )
        .expect("the sign-in address is valid");
        Self { url: url.into(), state, verifier }
    }

    /// Takes the one-time code out of the link the person pasted.
    fn code(&self, link: &str) -> Result<String> {
        let link = Url::parse(link.trim()).map_err(|_| Error::BadLoginLink)?;
        if link.scheme() != CALLBACK_SCHEME {
            return Err(Error::BadLoginLink);
        }
        let mut code = None;
        let mut state = None;
        for (key, value) in url::form_urlencoded::parse(link.fragment().unwrap_or("").as_bytes()) {
            match &*key {
                "session_token_code" => code = Some(value.into_owned()),
                "state" => state = Some(value.into_owned()),
                _ => {}
            }
        }
        let code = code.filter(|code| !code.is_empty()).ok_or(Error::BadLoginLink)?;
        if state.is_some_and(|state| state != self.state) {
            return Err(Error::StaleLoginLink);
        }
        Ok(code)
    }
}

struct Profile {
    id: String,
    id_token: String,
    nickname: String,
    language: String,
    country: String,
}

impl Net {
    pub async fn sign_in(&self, attempt: &LoginAttempt, link: &str) -> Result<Account> {
        const STEP: &str = "Nintendo sign-in";
        let code = attempt.code(link)?;
        let response = self
            .http
            .post(format!("{}/connect/1.0.0/api/session_token", self.at.accounts))
            .header("User-Agent", "OnlineLounge/3.6.0 NASDKAPI Android")
            .header("Accept", "application/json")
            .form(&[
                ("client_id", SWITCH_APP_ID),
                ("session_token_code", &code),
                ("session_token_code_verifier", &attempt.verifier),
            ])
            .send()
            .await?;
        // Codes work once and only for a few minutes.
        if response.status() == 400 {
            return Err(Error::StaleLoginLink);
        }
        let session_token = text(&json(response, STEP).await?, "/session_token", STEP)?;
        let profile = self.profile(&session_token).await?;
        Ok(Account {
            session_token: Some(session_token),
            nickname: profile.nickname,
            language: profile.language,
            country: profile.country,
            game_token: None,
            bullet_token: None,
        })
    }

    async fn profile(&self, session_token: &str) -> Result<Profile> {
        const STEP: &str = "Nintendo Account lookup";
        let response = self
            .http
            .post(format!("{}/connect/1.0.0/api/token", self.at.accounts))
            .header("User-Agent", "Dalvik/2.1.0 (Linux; U; Android 14; Pixel 7a Build/UQ1A.240105.004)")
            .json(&json!({
                "client_id": SWITCH_APP_ID,
                "session_token": session_token,
                "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer-session-token",
            }))
            .send()
            .await?;
        if response.status() == 400 {
            return Err(Error::SignInExpired);
        }
        let tokens = json(response, STEP).await?;
        let response = self
            .http
            .get(format!("{}/2.0.0/users/me", self.at.accounts_api))
            .header("User-Agent", "NASDKAPI; Android")
            .bearer_auth(text(&tokens, "/access_token", STEP)?)
            .send()
            .await?;
        let user = json(response, STEP).await?;
        Ok(Profile {
            id: text(&user, "/id", STEP)?,
            id_token: text(&tokens, "/id_token", STEP)?,
            nickname: text(&user, "/nickname", STEP).unwrap_or_default(),
            language: text(&user, "/language", STEP)?,
            country: text(&user, "/country", STEP)?,
        })
    }

    /// Buys a new SplatNet 3 game token. It lasts a few hours, and nxapi allows
    /// ten of these an hour, so call this only once the old one is refused.
    pub(crate) async fn game_token(&self, session_token: &str) -> Result<String> {
        if !self.nxapi.is_complete() {
            return Err(Error::SignInNotSetUp);
        }
        let app_version = self.switch_app_version().await?;
        let profile = self.profile(session_token).await?;
        let coral = Coral {
            net: self,
            app_version: &app_version,
            account_id: &profile.id,
            service_token: self.nxapi_token().await?,
        };

        let login = coral
            .call(
                "Account/Login",
                Step::Login,
                &profile.id_token,
                json!({
                    "naIdToken": profile.id_token,
                    "language": profile.language,
                    "timestamp": 0, "requestId": "", "f": "",
                }),
            )
            .await?;
        const STEP: &str = "Switch app sign-in";
        let coral_token = text(&login, "/webApiServerCredential/accessToken", STEP)?;
        let coral_user = login
            .pointer("/user/id")
            .and_then(Value::as_u64)
            .ok_or_else(|| Error::nintendo(STEP, "the user ID is missing from the response"))?;

        let service = coral
            .call(
                "Game/GetWebServiceToken",
                Step::WebService { coral_user },
                &coral_token,
                json!({
                    "id": SPLATNET_SERVICE_ID,
                    "registrationToken": "",
                    "timestamp": 0, "requestId": "", "f": "",
                }),
            )
            .await?;
        text(&service, "/accessToken", STEP)
    }

    pub(crate) async fn bullet_token(&self, account: &Account, game_token: &str) -> Result<String> {
        const STEP: &str = "SplatNet 3 sign-in";
        let response = self
            .http
            .post(format!("{}/api/bullet_tokens", self.at.splatnet))
            .header("User-Agent", WEB_VIEW_AGENT)
            .header("Content-Type", "application/json")
            .header("Accept-Language", &account.language)
            .header("X-Web-View-Ver", self.splatnet_version().await)
            .header("X-NACOUNTRY", &account.country)
            .header("Origin", &self.at.splatnet)
            .header("X-Requested-With", "com.nintendo.znca")
            .header("Cookie", format!("_gtoken={game_token}"))
            .send()
            .await?;
        match response.status().as_u16() {
            204 => Err(Error::NeverPlayedOnline),
            401 => Err(Error::TokenExpired),
            403 => Err(Error::AppOutdated),
            _ => text(&json(response, STEP).await?, "/bulletToken", STEP),
        }
    }

    /// The newest Switch app version nxapi can sign for. Nintendo turns old
    /// versions away, so this can't be a constant.
    async fn switch_app_version(&self) -> Result<String> {
        let response = self
            .http
            .get(format!("{}/config", self.at.nxapi))
            .header("User-Agent", self.nxapi.user_agent())
            .send()
            .await?;
        json(response, "nxapi version check")
            .await?
            .get("nso_version")
            .and_then(Value::as_str)
            .map(str::to_owned)
            .ok_or_else(|| Error::Nxapi("it didn't say which app version it supports".into()))
    }

    /// nxapi ties each of these to one person and asks clients not to save it.
    async fn nxapi_token(&self) -> Result<String> {
        let response = self
            .http
            .post(format!("{}/api/oauth/token", self.at.nxapi_auth))
            .header("User-Agent", self.nxapi.user_agent())
            .header("Accept", "application/json")
            .form(&[
                ("grant_type", "client_credentials"),
                ("client_id", &self.nxapi.client_id),
                ("scope", "ca:gf ca:er ca:dr"),
            ])
            .send()
            .await?;
        let body = nxapi_ok(response).await?.json::<Value>().await.unwrap_or_default();
        text(&body, "/access_token", "nxapi sign-in")
    }
}

enum Step {
    Login,
    WebService { coral_user: u64 },
}

/// The Switch app's own API, reached through nxapi's signing and encryption.
struct Coral<'a> {
    net: &'a Net,
    app_version: &'a str,
    account_id: &'a str,
    service_token: String,
}

impl Coral<'_> {
    async fn call(&self, path: &str, step: Step, token: &str, parameter: Value) -> Result<Value> {
        const STEP: &str = "Switch app sign-in";
        // The encrypted body has to name Nintendo's real address.
        let url = format!("https://api-lp1.znc.srv.nintendo.net/v4/{path}");
        let mut request = json!({
            "token": token,
            "hash_method": "1",
            "na_id": self.account_id,
            "encrypt_token_request": { "url": url, "parameter": parameter },
        });
        if let Step::WebService { coral_user } = step {
            request["hash_method"] = "2".into();
            request["coral_user_id"] = coral_user.to_string().into();
        }
        let signed: Value = self.nxapi("f", "application/json", &request).await?.json().await?;
        let body = signed
            .get("encrypted_token_request")
            .and_then(Value::as_str)
            .and_then(|encoded| STANDARD.decode(encoded).ok())
            .ok_or_else(|| Error::Nxapi("its reply had no usable request in it".into()))?;

        let mut post = self
            .net
            .http
            .post(format!("{}/v4/{path}", self.net.at.coral))
            .header("X-Platform", "Android")
            .header("X-ProductVersion", self.app_version)
            .header("Content-Type", "application/octet-stream")
            .header("Accept", "application/octet-stream,application/json")
            .header("User-Agent", format!("com.nintendo.znca/{}(Android/12)", self.app_version))
            .body(body);
        if let Step::WebService { .. } = step {
            post = post.bearer_auth(token);
        }
        let response = post.send().await?;
        if !response.status().is_success() {
            return Err(Error::nintendo(STEP, format!("HTTP {}", response.status().as_u16())));
        }

        let sealed = json!({ "data": STANDARD.encode(response.bytes().await?) });
        let opened = self.nxapi("decrypt-response", "text/plain", &sealed).await?.text().await?;
        let mut reply: Value = serde_json::from_str(&opened)
            .map_err(|_| Error::nintendo(STEP, "the response couldn't be read"))?;
        match reply.get("status").and_then(Value::as_i64) {
            Some(0) => Ok(reply["result"].take()),
            Some(9427) => Err(Error::nintendo(STEP, "Nintendo wants a newer Switch app version")),
            status => Err(Error::nintendo(STEP, format!("Nintendo returned status {status:?}"))),
        }
    }

    async fn nxapi(&self, path: &str, accept: &str, body: &Value) -> Result<reqwest::Response> {
        let response = self
            .net
            .http
            .post(format!("{}/{path}", self.net.at.nxapi))
            .header("User-Agent", self.net.nxapi.user_agent())
            .header("Accept", accept)
            .header("X-znca-Platform", "Android")
            .header("X-znca-Version", self.app_version)
            .header("X-znca-Client-Version", &self.net.nxapi.client_version)
            .bearer_auth(&self.service_token)
            .json(body)
            .send()
            .await?;
        nxapi_ok(response).await
    }
}

async fn nxapi_ok(response: reqwest::Response) -> Result<reqwest::Response> {
    let status = response.status();
    if status.is_success() {
        return Ok(response);
    }
    // `error` is a documented code such as "rate_limit". The rest of the body
    // stays out of the message.
    let code = response
        .json::<Value>()
        .await
        .ok()
        .and_then(|body| body.get("error")?.as_str().map(str::to_owned))
        .unwrap_or_else(|| format!("HTTP {}", status.as_u16()));
    Err(Error::Nxapi(match code.as_str() {
        "rate_limit" => "too many sign-ins in the last hour, so wait a while".into(),
        "incompatible_client" => "this app is too old for the current Switch app".into(),
        "service_unavailable" => "the service is down, see nxapi-status.fancy.org.uk".into(),
        _ => code,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::net::{Endpoints, NxapiClient};

    fn attempt() -> LoginAttempt {
        LoginAttempt::new(&Net::new(Endpoints::default(), NxapiClient::default()))
    }

    #[test]
    fn reads_the_code_from_the_link() {
        let attempt = attempt();
        let link = format!(
            " npf71b963c1b7b6d119://auth#session_state=x&session_token_code=abc.def&state={}\n",
            attempt.state
        );
        assert_eq!(attempt.code(&link).unwrap(), "abc.def");
    }

    #[test]
    fn tidies_pasted_tokens() {
        let account = Account::from_tokens(" _gtoken=abc.def;\n", "\"Bearer xyz=\"").unwrap();
        assert_eq!(account.game_token.as_deref(), Some("abc.def"));
        assert_eq!(account.bullet_token.as_deref(), Some("xyz="));
        assert_eq!(Account::from_tokens("abc", " ").unwrap().bullet_token, None);
        assert!(matches!(Account::from_tokens(" ", "xyz"), Err(Error::NoGameToken)));
        assert!(matches!(Account::from_tokens("abc def", ""), Err(Error::BrokenToken)));
        assert!(matches!(Account::from_tokens("abc; other=1", ""), Err(Error::BrokenToken)));
    }

    #[test]
    fn reads_when_a_token_runs_out() {
        let token = |claims: &str| {
            let token = format!("header.{}.signature", URL_SAFE_NO_PAD.encode(claims));
            Account::from_tokens(&token, "").unwrap().expires()
        };
        assert_eq!(token(r#"{"exp":1798394400}"#), Some(1798394400));
        assert_eq!(token("{}"), None);
        assert_eq!(Account::from_tokens("not-a-jwt", "").unwrap().expires(), None);
    }

    #[test]
    fn refuses_links_that_are_not_ours() {
        let attempt = attempt();
        for link in [
            "",
            "hello",
            "https://accounts.nintendo.com/#session_token_code=abc",
            "npf71b963c1b7b6d119://auth",
            "npf71b963c1b7b6d119://auth#session_token_code=",
        ] {
            assert!(matches!(attempt.code(link), Err(Error::BadLoginLink)), "{link}");
        }
        let stale = "npf71b963c1b7b6d119://auth#session_token_code=abc&state=another";
        assert!(matches!(attempt.code(stale), Err(Error::StaleLoginLink)));
    }
}
