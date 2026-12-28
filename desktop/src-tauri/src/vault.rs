//! What must stay secret, in the system keychain. It's all one entry, so
//! macOS asks for permission once and not once per secret.

use keyring::{Entry, Error::NoEntry};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::Result;
use crate::nintendo::Account;

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Secrets {
    pub account: Option<Account>,
    /// The person's Inklog API key.
    pub inklog_key: Option<String>,
}

impl Secrets {
    fn read(saved: &str) -> Self {
        let Ok(saved) = serde_json::from_str::<Value>(saved) else { return Self::default() };
        // The first version saved the account by itself.
        if saved.get("session_token").is_some() {
            return Self { account: serde_json::from_value(saved).ok(), inklog_key: None };
        }
        serde_json::from_value(saved).unwrap_or_default()
    }

    fn is_empty(&self) -> bool {
        self.account.is_none() && self.inklog_key.is_none()
    }
}

fn entry() -> Result<Entry> {
    Ok(Entry::new("Inklog", "Nintendo Account")?)
}

pub fn load() -> Result<Secrets> {
    match entry()?.get_password() {
        Ok(saved) => Ok(Secrets::read(&saved)),
        Err(NoEntry) => Ok(Secrets::default()),
        Err(error) => Err(error.into()),
    }
}

pub fn save(secrets: &Secrets) -> Result<()> {
    if secrets.is_empty() {
        return match entry()?.delete_credential() {
            Ok(()) | Err(NoEntry) => Ok(()),
            Err(error) => Err(error.into()),
        };
    }
    let secrets = serde_json::to_string(secrets).expect("secrets are plain text");
    Ok(entry()?.set_password(&secrets)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_a_sign_in_saved_by_the_first_version() {
        let account = Account::from_tokens("game", "bullet").unwrap();
        let old = Secrets::read(&serde_json::to_string(&account).unwrap());
        assert!(old.account == Some(account.clone()) && old.inklog_key.is_none());

        let secrets = Secrets { account: Some(account.clone()), inklog_key: Some("key".into()) };
        let now = Secrets::read(&serde_json::to_string(&secrets).unwrap());
        assert!(now.account == Some(account) && now.inklog_key.as_deref() == Some("key"));
        assert!(Secrets::read("not json").is_empty());
    }
}
