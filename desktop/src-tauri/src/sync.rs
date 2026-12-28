//! One sync: save what's new on SplatNet 3, then send what Inklog lacks.

use std::collections::BTreeMap;
use std::sync::Mutex;

use serde::Serialize;

use crate::convert::{Upload, convert};
use crate::error::Result;
use crate::game::{self, Kind};
use crate::inklog::{Inklog, Outcome};
use crate::net::Net;
use crate::nintendo::Account;
use crate::splatnet::{Listed, SplatNet};
use crate::store::{Store, StoredGame, Upload as UploadState};

/// Which version of [`Listed::listing`] the saved games have. Older ones are
/// read again once, while SplatNet still lists them.
const LISTINGS: &str = "listings";
const LISTINGS_NOW: &str = "2";

/// Saves every game that isn't in the store yet and returns how many that was.
/// `progress` is told how many are done and how many there are.
pub async fn fetch(
    net: &Net,
    account: &mut Account,
    store: &Mutex<Store>,
    progress: impl Fn(usize, usize),
) -> Result<usize> {
    let mut splatnet = SplatNet::new(net, account);
    // Keys start with the time, so this goes from oldest to newest.
    let mut found: BTreeMap<String, (Kind, Listed)> = BTreeMap::new();

    let latest = splatnet.latest().await?;
    // Games are saved oldest first and a failure stops the sync, so if the
    // latest ones are all here, nothing older is missing either. If not, ask
    // for every mode: older games may be missing too, and only those lists say
    // how a series or X Battle set is going.
    let mut news = lock(store).setting(LISTINGS)?.as_deref() != Some(LISTINGS_NOW);
    for listed in &latest {
        news = news || !lock(store).has(&listed.key)?;
    }
    found.extend(latest.into_iter().map(|listed| (listed.key.clone(), (Kind::Battle, listed))));
    if news {
        for listed in splatnet.every_mode().await? {
            lock(store).relist(&listed.key, &listed.listing)?;
            found.insert(listed.key.clone(), (Kind::Battle, listed));
        }
        lock(store).set(LISTINGS, LISTINGS_NOW)?;
    }
    let shifts = splatnet.shifts().await?;
    found.extend(shifts.into_iter().map(|listed| (listed.key.clone(), (Kind::Salmon, listed))));

    let mut new = Vec::new();
    for (key, game) in found {
        if !lock(store).has(&key)? {
            new.push(game);
        }
    }

    let mut saved = 0;
    for (index, (kind, listed)) in new.iter().enumerate() {
        progress(index, new.len());
        let detail = match kind {
            Kind::Battle => splatnet.battle(&listed.id).await?,
            Kind::Salmon => splatnet.shift(&listed.id).await?,
        };
        if let Some(detail) = detail {
            lock(store).add(&listed.key, *kind, &detail, &listed.listing)?;
            saved += 1;
        }
    }
    Ok(saved)
}

/// What sending the waiting games would do.
#[derive(Debug, Default, PartialEq, Eq, Serialize)]
pub struct Rehearsal {
    pub games: usize,
    /// How many games Inklog listed for this account.
    pub listed: usize,
    /// How many of ours are among those.
    pub there: usize,
    /// New ones that passed Inklog's check.
    pub ready: usize,
    /// Why Inklog wouldn't take the others, and how many each reason stops.
    pub refused: BTreeMap<String, usize>,
}

/// Has Inklog check every waiting game without saving any.
pub async fn rehearse(
    inklog: &mut Inklog,
    store: &Mutex<Store>,
    progress: impl Fn(usize, usize),
) -> Result<Rehearsal> {
    let listed = inklog.list_games().await?;
    let waiting = lock(store).waiting(u32::MAX)?;
    let mut result = Rehearsal { games: waiting.len(), listed, ..Rehearsal::default() };
    for (index, game) in waiting.iter().enumerate() {
        progress(index, waiting.len());
        let outcome = match prepare(game, store)? {
            None => Outcome::Refused(UNKNOWN.into()),
            Some(upload) if inklog.has(&upload) => {
                result.there += 1;
                continue;
            }
            Some(upload) => inklog.test(&upload).await?,
        };
        match outcome {
            Outcome::Accepted => result.ready += 1,
            Outcome::Refused(why) => *result.refused.entry(why).or_default() += 1,
        }
    }
    Ok(result)
}

/// Sends every waiting game, oldest first, and returns how many Inklog has now.
/// Stops at the first failure that isn't about one particular game.
pub async fn upload(
    inklog: &mut Inklog,
    store: &Mutex<Store>,
    progress: impl Fn(usize, usize),
) -> Result<usize> {
    let waiting = lock(store).waiting(u32::MAX)?;
    if waiting.is_empty() {
        return Ok(0);
    }
    inklog.list_games().await?;
    let mut sent = 0;
    for (index, game) in waiting.iter().enumerate() {
        progress(index, waiting.len());
        let outcome = match prepare(game, store)? {
            None => Outcome::Refused(UNKNOWN.into()),
            Some(upload) => inklog.send(&upload).await?,
        };
        let state = match outcome {
            Outcome::Accepted => {
                sent += 1;
                UploadState::Sent
            }
            Outcome::Refused(why) => UploadState::Refused(why),
        };
        lock(store).mark(&game.key, &state)?;
    }
    Ok(sent)
}

const UNKNOWN: &str = "this app doesn't know this kind of game yet";

fn prepare(game: &StoredGame, store: &Mutex<Store>) -> Result<Option<Upload>> {
    let previous = match game::previous(&game.detail) {
        Some(key) => lock(store).get(&key)?,
        None => None,
    };
    Ok(convert(game, previous.as_ref().map(|previous| &previous.detail)))
}

fn lock(store: &Mutex<Store>) -> std::sync::MutexGuard<'_, Store> {
    store.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}
