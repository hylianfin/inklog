//! The local battle log. SplatNet 3 only remembers the last 50 games of each
//! kind, so everything it returns is kept here whole, whatever gets uploaded.

use std::path::Path;

use rusqlite::{Connection, OptionalExtension, Row, params};
use serde_json::Value;

use crate::error::Result;
use crate::game::Kind;

pub struct Store(Connection);

#[derive(Clone, Debug)]
pub struct StoredGame {
    /// When it was played plus its UUID, which is the same in every SplatNet
    /// list and sorts by time. See [`crate::game::key`].
    pub key: String,
    pub kind: Kind,
    /// SplatNet 3's full answer for this game.
    pub detail: Value,
    /// What only the history list knows, such as the rank it counted towards.
    pub listing: Value,
    pub upload: Upload,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Upload {
    Waiting,
    Sent,
    /// Inklog refused this one, and why. It isn't retried.
    Refused(String),
}

impl Store {
    pub fn open(path: &Path) -> Result<Self> {
        Self::prepare(Connection::open(path)?)
    }

    pub fn in_memory() -> Result<Self> {
        Self::prepare(Connection::open_in_memory()?)
    }

    fn prepare(db: Connection) -> Result<Self> {
        db.execute_batch(
            "CREATE TABLE IF NOT EXISTS game (
                key     TEXT PRIMARY KEY,
                kind    TEXT NOT NULL,
                detail  TEXT NOT NULL,
                listing TEXT NOT NULL,
                upload  TEXT NOT NULL DEFAULT 'waiting',
                refusal TEXT
            ) STRICT;
            CREATE TABLE IF NOT EXISTS setting (
                name  TEXT PRIMARY KEY,
                value TEXT NOT NULL
            ) STRICT;",
        )?;
        Ok(Self(db))
    }

    pub fn has(&self, key: &str) -> Result<bool> {
        Ok(self.0.prepare_cached("SELECT 1 FROM game WHERE key = ?")?.exists([key])?)
    }

    pub fn add(&self, key: &str, kind: Kind, detail: &Value, listing: &Value) -> Result<()> {
        self.0.execute(
            "INSERT OR IGNORE INTO game (key, kind, detail, listing) VALUES (?, ?, ?, ?)",
            params![key, kind.as_str(), detail.to_string(), listing.to_string()],
        )?;
        Ok(())
    }

    pub fn get(&self, key: &str) -> Result<Option<StoredGame>> {
        let mut query = self.0.prepare_cached(
            "SELECT key, kind, detail, listing, upload, refusal FROM game WHERE key = ?",
        )?;
        Ok(query.query_row([key], read_game).optional()?)
    }

    /// Replaces what the history list said about a game that isn't sent yet.
    pub fn relist(&self, key: &str, listing: &Value) -> Result<()> {
        self.0.execute(
            "UPDATE game SET listing = ? WHERE key = ? AND upload = 'waiting'",
            [&listing.to_string(), key],
        )?;
        Ok(())
    }

    pub fn newest(&self, limit: u32) -> Result<Vec<StoredGame>> {
        self.games("ORDER BY key DESC LIMIT ?", limit)
    }

    /// Oldest first, so Inklog receives games in the order they were played.
    pub fn waiting(&self, limit: u32) -> Result<Vec<StoredGame>> {
        self.games("WHERE upload = 'waiting' ORDER BY key LIMIT ?", limit)
    }

    fn games(&self, clause: &str, limit: u32) -> Result<Vec<StoredGame>> {
        let mut query = self.0.prepare_cached(&format!(
            "SELECT key, kind, detail, listing, upload, refusal FROM game {clause}"
        ))?;
        let games = query.query_map([limit], read_game)?.collect::<rusqlite::Result<_>>()?;
        Ok(games)
    }

    pub fn mark(&self, key: &str, upload: &Upload) -> Result<()> {
        let (state, refusal) = match upload {
            Upload::Waiting => ("waiting", None),
            Upload::Sent => ("sent", None),
            Upload::Refused(why) => ("refused", Some(why)),
        };
        self.0.execute(
            "UPDATE game SET upload = ?, refusal = ? WHERE key = ?",
            params![state, refusal, key],
        )?;
        Ok(())
    }

    /// How many games are saved, still have to be sent, and were refused.
    pub fn counts(&self) -> Result<(u32, u32, u32)> {
        Ok(self.0.query_row(
            "SELECT count(*), count(*) FILTER (WHERE upload = 'waiting'),
                    count(*) FILTER (WHERE upload = 'refused') FROM game",
            [],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )?)
    }

    pub fn setting(&self, name: &str) -> Result<Option<String>> {
        Ok(self
            .0
            .query_row("SELECT value FROM setting WHERE name = ?", [name], |row| row.get(0))
            .optional()?)
    }

    pub fn unset(&self, name: &str) -> Result<()> {
        self.0.execute("DELETE FROM setting WHERE name = ?", [name])?;
        Ok(())
    }

    pub fn set(&self, name: &str, value: &str) -> Result<()> {
        self.0.execute(
            "INSERT INTO setting VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value",
            [name, value],
        )?;
        Ok(())
    }
}

fn read_game(row: &Row) -> rusqlite::Result<StoredGame> {
    let json = |index| -> rusqlite::Result<Value> {
        serde_json::from_str(row.get_ref(index)?.as_str()?).map_err(|error| {
            rusqlite::Error::FromSqlConversionFailure(
                index,
                rusqlite::types::Type::Text,
                Box::new(error),
            )
        })
    };
    Ok(StoredGame {
        key: row.get(0)?,
        kind: if row.get_ref(1)?.as_str()? == Kind::Salmon.as_str() { Kind::Salmon } else { Kind::Battle },
        detail: json(2)?,
        listing: json(3)?,
        upload: match row.get_ref(4)?.as_str()? {
            "sent" => Upload::Sent,
            "refused" => Upload::Refused(row.get::<_, Option<String>>(5)?.unwrap_or_default()),
            _ => Upload::Waiting,
        },
    })
}
