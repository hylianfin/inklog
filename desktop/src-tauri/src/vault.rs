//! What must stay secret, in the system keychain: Keychain on macOS, Credential
//! Manager on Windows. On macOS it's all one entry, so the person is asked for
//! permission once and not once per secret. Windows never asks, but limits an
//! entry to 1280 UTF-16 units, which is less than one sign-in. There it's
//! split over as many entries as it takes.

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

const NAME: &str = "Nintendo Account";
/// Characters per entry. One character is at most two UTF-16 units.
const PART: usize = if cfg!(windows) { 640 } else { usize::MAX };

/// The first entry has the plain name, the others end in their number.
fn entry(name: &str, part: usize) -> Result<Entry> {
    let name = if part == 0 { name.to_owned() } else { format!("{name} {}", part + 1) };
    Ok(Entry::new("Inklog", &name)?)
}

fn split(text: &str, size: usize) -> Vec<String> {
    let mut parts = vec![String::new()];
    let mut room = size;
    for character in text.chars() {
        if room == 0 {
            parts.push(String::new());
            room = size;
        }
        parts.last_mut().expect("there is always a part").push(character);
        room -= 1;
    }
    parts
}

fn read(name: &str) -> Result<Option<String>> {
    let mut whole = String::new();
    for part in 0.. {
        match entry(name, part)?.get_password() {
            Ok(text) => whole.push_str(&text),
            Err(NoEntry) if part == 0 => return Ok(None),
            Err(NoEntry) => break,
            Err(error) => return Err(error.into()),
        }
        if PART == usize::MAX {
            break;
        }
    }
    Ok(Some(whole))
}

fn write(name: &str, text: &str) -> Result<()> {
    let parts = split(text, PART);
    for (part, text) in parts.iter().enumerate() {
        entry(name, part)?.set_password(text)?;
    }
    if PART == usize::MAX { Ok(()) } else { erase(name, parts.len()) }
}

/// Deletes the entries from this one on, last one first. If that's interrupted,
/// the rest are still in a row and the next try finds them.
fn erase(name: &str, first: usize) -> Result<()> {
    let mut end = first + 1;
    if PART != usize::MAX {
        end = first;
        loop {
            match entry(name, end)?.get_password() {
                Ok(_) => end += 1,
                Err(NoEntry) => break,
                Err(error) => return Err(error.into()),
            }
        }
    }
    for part in (first..end).rev() {
        match entry(name, part)?.delete_credential() {
            Ok(()) | Err(NoEntry) => {}
            Err(error) => return Err(error.into()),
        }
    }
    Ok(())
}

pub fn load() -> Result<Secrets> {
    Ok(read(NAME)?.map(|saved| Secrets::read(&saved)).unwrap_or_default())
}

pub fn save(secrets: &Secrets) -> Result<()> {
    if secrets.is_empty() {
        return erase(NAME, 0);
    }
    write(NAME, &serde_json::to_string(secrets).expect("secrets are plain text"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_what_does_not_fit() {
        assert_eq!(split("abcde", 2), ["ab", "cd", "e"]);
        assert_eq!(split("🦑🐙", 1), ["🦑", "🐙"]);
        assert_eq!(split("abcd", 2), ["ab", "cd"]);
        assert_eq!(split("abcd", usize::MAX), ["abcd"]);
    }

    /// Uses the real Credential Manager. macOS would ask the person first.
    #[cfg(windows)]
    #[test]
    fn windows_keeps_a_long_sign_in() {
        let name = "Inklog test";
        let long = "🦑token".repeat(700);
        erase(name, 0).unwrap();
        write(name, &long).unwrap();
        assert_eq!(read(name).unwrap().as_deref(), Some(&*long));
        write(name, "short").unwrap();
        assert_eq!(read(name).unwrap().as_deref(), Some("short"));
        erase(name, 0).unwrap();
        assert_eq!(read(name).unwrap(), None);
    }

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
