pub mod convert;
pub mod error;
pub mod game;
pub mod inklog;
pub mod net;
pub mod nintendo;
#[cfg(debug_assertions)]
pub mod sample;
pub mod splatnet;
pub mod store;
pub mod sync;
mod vault;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, MutexGuard};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_opener::OpenerExt;
use tokio::sync::Notify;
use tokio::time::Instant;

use error::{Error, Result};
use inklog::{DEFAULT_ADDRESS, Inklog, Owner};
use net::{Endpoints, Net, NxapiClient};
use nintendo::{Account, LoginAttempt};
use splatnet::{Player, SplatNet};
use store::Store;
use sync::Rehearsal;
use vault::Secrets;

/// How many seconds to leave between automatic syncs, and what people can
/// change it to. SplatNet keeps 50 games of each kind, so all of these are more
/// often than needed to miss none. The first two match what s3s does.
const SYNC_SECONDS_AT_FIRST: u64 = 5 * 60;
const FEWEST_SYNC_SECONDS: u64 = 60;
const MOST_SYNC_SECONDS: u64 = 60 * 60;
/// How many games the window lists.
const SHOWN: u32 = 300;

const AUTO_SYNC: &str = "auto sync";
const SYNC_SECONDS: &str = "sync seconds";
const LAST_SYNC: &str = "last sync";
const PLAYER: &str = "player";
/// "on" once the person has seen the test run and pressed Upload.
const UPLOADS: &str = "uploads";
const INKLOG_ADDRESS: &str = "inklog address";
const INKLOG_OWNER: &str = "inklog owner";

struct App {
    net: Net,
    store: Mutex<Store>,
    secrets: Mutex<Secrets>,
    login: tokio::sync::Mutex<Option<LoginAttempt>>,
    syncing: tokio::sync::Mutex<()>,
    /// When the last sync began, automatic or not. None until the first one.
    checked: Mutex<Option<Instant>>,
    /// Wakes the automatic sync up to work out again when it's due.
    schedule: Notify,
    upload_problem: Mutex<Option<Error>>,
    /// Whether the keychain has answered yet. macOS may be asking the person.
    unlocked: AtomicBool,
    /// Why auto sync stopped. Cleared by the next sync that works.
    stopped: Mutex<Option<String>>,
    /// Showing made-up games. Never touches the keychain or Nintendo.
    sample: bool,
}

/// Everything the window needs besides the games.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Status {
    account: Option<Connection>,
    unlocked: bool,
    syncing: bool,
    /// Whether this build has the nxapi registration that signing in needs.
    can_sign_in: bool,
    auto_sync: bool,
    sync_seconds: u64,
    /// When the next automatic sync is due, in seconds since 1970. None when
    /// there won't be one.
    next_sync: Option<u64>,
    stopped: Option<String>,
    /// Seconds since 1970.
    last_sync: Option<u64>,
    saved: u32,
    waiting: u32,
    refused: u32,
    /// Whose Inklog account the API key belongs to. None without a key.
    inklog: Option<Owner>,
    inklog_address: String,
    /// Whether syncing also sends games to Inklog.
    uploads: bool,
    /// Why the last upload stopped. Battles are still saved here meanwhile.
    upload_problem: Option<String>,
    /// Whether that was because the API key stopped working.
    key_refused: bool,
    sample: bool,
}

/// How the account is connected and whose it is. Holds no tokens.
#[derive(Serialize)]
struct Connection {
    /// "nintendo" or "tokens".
    method: &'static str,
    /// When pasted tokens stop working, in seconds since 1970.
    expires: Option<u64>,
    player: Player,
}

impl App {
    fn status(&self) -> Result<Status> {
        let Secrets { account, inklog_key } = lock(&self.secrets).clone();
        let store = lock(&self.store);
        let (saved, waiting, refused) = store.counts()?;
        let (upload_problem, key_refused) = {
            let problem = lock(&self.upload_problem);
            (
                problem.as_ref().map(Error::to_string),
                matches!(*problem, Some(Error::InklogKeyRefused)),
            )
        };
        let player: Option<Player> =
            store.setting(PLAYER)?.and_then(|player| serde_json::from_str(&player).ok());
        let auto_sync = store.setting(AUTO_SYNC)?.as_deref() != Some("off");
        let stopped = lock(&self.stopped).clone();
        let sync_seconds = sync_seconds(&store)?;
        let next_sync = (auto_sync && account.is_some() && stopped.is_none() && !self.sample).then(|| {
            now() + self.due(sync_seconds).saturating_duration_since(Instant::now()).as_secs()
        });
        Ok(Status {
            account: account.map(|account| {
                let mut player = player.unwrap_or_default();
                if player.name.is_none() && !account.nickname.is_empty() {
                    player.name = Some(account.nickname.clone());
                }
                match account.session_token {
                    Some(_) => Connection { method: "nintendo", expires: None, player },
                    None => Connection { method: "tokens", expires: account.expires(), player },
                }
            }),
            unlocked: self.unlocked.load(Ordering::Acquire),
            syncing: self.syncing.try_lock().is_err(),
            can_sign_in: self.net.nxapi.is_complete(),
            auto_sync,
            sync_seconds,
            next_sync,
            stopped,
            last_sync: store.setting(LAST_SYNC)?.and_then(|time| time.parse().ok()),
            saved,
            waiting,
            refused,
            uploads: inklog_key.is_some() && store.setting(UPLOADS)?.as_deref() == Some("on"),
            upload_problem,
            key_refused,
            inklog: match (inklog_key, store.setting(INKLOG_OWNER)?) {
                (Some(_), Some(owner)) => serde_json::from_str(&owner).ok(),
                _ => None,
            },
            inklog_address: self.inklog_address(&store)?,
            sample: self.sample,
        })
    }

    fn due(&self, sync_seconds: u64) -> Instant {
        match *lock(&self.checked) {
            Some(checked) => checked + Duration::from_secs(sync_seconds),
            None => Instant::now(),
        }
    }

    fn inklog_address(&self, store: &Store) -> Result<String> {
        Ok(store.setting(INKLOG_ADDRESS)?.unwrap_or_else(|| DEFAULT_ADDRESS.into()))
    }

    fn inklog(&self) -> Result<Inklog> {
        let key = lock(&self.secrets).inklog_key.clone().ok_or(Error::NoInklogKey)?;
        let address = self.inklog_address(&lock(&self.store))?;
        Inklog::new(self.net.http.clone(), &address, &key)
    }

    /// Switches to another account, or to none. Saved games stay.
    fn connect(&self, account: Option<Account>, player: Option<&Player>) -> Result<()> {
        self.change_secrets(|secrets| secrets.account = account)?;
        self.keep_player(player)?;
        *lock(&self.stopped) = None;
        Ok(())
    }

    fn change_secrets(&self, change: impl FnOnce(&mut Secrets)) -> Result<()> {
        let mut current = lock(&self.secrets);
        let mut next = current.clone();
        change(&mut next);
        if !self.sample {
            vault::save(&next)?;
        }
        *current = next;
        Ok(())
    }

    fn keep_player(&self, player: Option<&Player>) -> Result<()> {
        let store = lock(&self.store);
        match player {
            Some(player) => {
                store.set(PLAYER, &serde_json::to_string(player).expect("a player is plain text"))
            }
            None => store.unset(PLAYER),
        }
    }
}

#[tauri::command]
fn status(app: State<App>) -> Result<Status> {
    app.status()
}

#[tauri::command]
fn games(app: State<App>) -> Result<Vec<game::Card>> {
    Ok(lock(&app.store).newest(SHOWN)?.iter().map(game::card).collect())
}

/// Opens Nintendo's sign-in page in the default browser. Their page refuses
/// some embedded web views on macOS, and in a real browser people can see
/// whose page they are typing a password into.
#[tauri::command]
async fn start_sign_in(handle: AppHandle, app: State<'_, App>, agreed: bool) -> Result<()> {
    if !agreed {
        return Err(Error::ConsentNeeded);
    }
    if app.sample || !app.net.nxapi.is_complete() {
        return Err(Error::SignInNotSetUp);
    }
    let attempt = LoginAttempt::new(&app.net);
    handle.opener().open_url(&attempt.url, None::<&str>)?;
    *app.login.lock().await = Some(attempt);
    Ok(())
}

#[tauri::command]
async fn finish_sign_in(app: State<'_, App>, link: String) -> Result<Status> {
    let mut login = app.login.lock().await;
    let attempt = login.as_ref().ok_or(Error::StaleLoginLink)?;
    let account = app.net.sign_in(attempt, &link).await?;
    app.connect(Some(account), None)?;
    *login = None;
    app.status()
}

/// Connects with tokens taken out of the Switch app, once SplatNet has shown
/// that it accepts them. Nothing goes to nxapi this way.
#[tauri::command]
async fn use_tokens(app: State<'_, App>, gtoken: String, bullet_token: String) -> Result<Status> {
    let mut account = Account::from_tokens(&gtoken, &bullet_token)?;
    let player = if app.sample {
        None
    } else {
        match SplatNet::new(&app.net, &mut account).player().await {
            Ok(player) => Some(player),
            // It let us in and only this one answer has changed shape.
            Err(Error::AppOutdated) => None,
            Err(error) => return Err(error),
        }
    };
    app.connect(Some(account), player.as_ref())?;
    app.status()
}

#[tauri::command]
fn disconnect(app: State<App>) -> Result<Status> {
    app.connect(None, None)?;
    app.status()
}

/// Saves an Inklog API key once Inklog has said whose it is. Nothing is sent
/// until the person has seen a test run and starts uploading.
#[tauri::command]
async fn use_inklog_key(app: State<'_, App>, key: String, address: String) -> Result<Status> {
    let inklog = Inklog::new(app.net.http.clone(), &address, &key)?;
    let owner = inklog.owner().await?;
    app.change_secrets(|secrets| secrets.inklog_key = Some(key.trim().to_owned()))?;
    {
        let store = lock(&app.store);
        let before: Option<Owner> =
            store.setting(INKLOG_OWNER)?.and_then(|owner| serde_json::from_str(&owner).ok());
        let same_account = before.is_some_and(|before| before.handle == owner.handle)
            && app.inklog_address(&store)? == address.trim();
        // A key that was reset is still the same account, so uploading goes
        // on. Any other account gets its own test run first.
        if !same_account {
            store.unset(UPLOADS)?;
        }
        store.set(INKLOG_ADDRESS, address.trim())?;
        store.set(INKLOG_OWNER, &serde_json::to_string(&owner).expect("an owner is plain text"))?;
    }
    *lock(&app.upload_problem) = None;
    app.status()
}

#[tauri::command]
fn forget_inklog_key(app: State<App>) -> Result<Status> {
    app.change_secrets(|secrets| secrets.inklog_key = None)?;
    {
        let store = lock(&app.store);
        store.unset(INKLOG_OWNER)?;
        store.unset(UPLOADS)?;
    }
    *lock(&app.upload_problem) = None;
    app.status()
}

/// Has Inklog check every waiting game without saving any.
#[tauri::command]
async fn rehearse_upload(handle: AppHandle) -> Result<Rehearsal> {
    let app = handle.state::<App>();
    let _running = app.syncing.lock().await;
    let mut inklog = app.inklog()?;
    let result = sync::rehearse(&mut inklog, &app.store, report(&handle, "check")).await;
    if let Err(Error::InklogKeyRefused) = result {
        *lock(&app.upload_problem) = Some(Error::InklogKeyRefused);
    }
    result
}

/// Turns uploading on and sends everything that's waiting. From here on, every
/// sync sends what's new.
#[tauri::command]
async fn start_uploads(handle: AppHandle) -> Result<Status> {
    let app = handle.state::<App>();
    {
        let _running = app.syncing.lock().await;
        let mut inklog = app.inklog()?;
        lock(&app.store).set(UPLOADS, "on")?;
        upload(&handle, &mut inklog).await;
    }
    app.status()
}

#[tauri::command]
fn set_auto_sync(app: State<App>, on: bool) -> Result<Status> {
    lock(&app.store).set(AUTO_SYNC, if on { "on" } else { "off" })?;
    app.schedule.notify_one();
    app.status()
}

/// Changes how long to wait between automatic syncs. A number out of range
/// becomes the nearest one that's allowed.
#[tauri::command]
fn set_sync_seconds(app: State<App>, seconds: u64) -> Result<Status> {
    let seconds = seconds.clamp(FEWEST_SYNC_SECONDS, MOST_SYNC_SECONDS);
    lock(&app.store).set(SYNC_SECONDS, &seconds.to_string())?;
    app.schedule.notify_one();
    app.status()
}

#[tauri::command]
async fn sync_now(handle: AppHandle) -> Result<Status> {
    run_sync(&handle).await?;
    handle.state::<App>().status()
}

/// Tells the window how far along a sync is.
#[derive(Clone, Serialize)]
struct Progress {
    /// "save", "check" or "send".
    step: &'static str,
    done: usize,
    total: usize,
}

fn report(handle: &AppHandle, step: &'static str) -> impl Fn(usize, usize) {
    move |done, total| {
        let _ = handle.emit("progress", Progress { step, done, total });
    }
}

async fn run_sync(handle: &AppHandle) -> Result<()> {
    let app = handle.state::<App>();
    let _running = app.syncing.try_lock().map_err(|_| Error::AlreadySyncing)?;
    let before = lock(&app.secrets).account.clone().ok_or(Error::NotConnected)?;
    *lock(&app.checked) = Some(Instant::now());
    app.schedule.notify_one();
    let _ = handle.emit("syncing", ());
    let mut account = before.clone();

    let fetched = sync::fetch(&app.net, &mut account, &app.store, report(handle, "save")).await;
    let player = match fetched {
        Ok(_) => SplatNet::new(&app.net, &mut account).player().await.ok(),
        Err(_) => None,
    };

    // If the person switched accounts in the meantime, theirs stays.
    let same_account = lock(&app.secrets).account.as_ref() == Some(&before);
    // Renewed tokens are worth keeping even if the sync failed after that.
    if same_account && account != before {
        app.change_secrets(|secrets| secrets.account = Some(account))?;
    }
    fetched?;
    if same_account && player.is_some() {
        app.keep_player(player.as_ref())?;
    }

    lock(&app.store).set(LAST_SYNC, &now().to_string())?;
    if app.status()?.uploads {
        upload(handle, &mut app.inklog()?).await;
    }
    *lock(&app.stopped) = None;
    Ok(())
}

/// A failure here is only noted: the games stay in the queue for next time.
async fn upload(handle: &AppHandle, inklog: &mut Inklog) {
    let app = handle.state::<App>();
    let sent = sync::upload(inklog, &app.store, report(handle, "send")).await;
    *lock(&app.upload_problem) = sent.err();
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs()
}

/// Reads the saved account. While macOS asks whether this app may use the
/// keychain this blocks, so it has a thread to itself and the window stays up.
async fn unlock(handle: &AppHandle) {
    let loaded = tauri::async_runtime::spawn_blocking(vault::load).await;
    let app = handle.state::<App>();
    match loaded {
        Ok(Ok(secrets)) => *lock(&app.secrets) = secrets,
        Ok(Err(error)) => *lock(&app.stopped) = Some(error.to_string()),
        Err(_) => {}
    }
    app.unlocked.store(true, Ordering::Release);
    let _ = handle.emit("synced", ());
}

async fn auto_sync(handle: AppHandle) {
    if !handle.state::<App>().sample {
        unlock(&handle).await;
    }
    let app = handle.state::<App>();
    loop {
        let seconds = sync_seconds(&lock(&app.store)).unwrap_or(SYNC_SECONDS_AT_FIRST);
        tokio::select! {
            () = tokio::time::sleep_until(app.due(seconds)) => {}
            // Another sync began or the setting changed, so it's due at another time.
            () = app.schedule.notified() => continue,
        }
        *lock(&app.checked) = Some(Instant::now());
        let ready = app.status().is_ok_and(|now| now.account.is_some() && now.auto_sync && now.stopped.is_none());
        if !ready || app.sample {
            continue;
        }
        if let Err(error) = run_sync(&handle).await
            && !error.may_pass()
        {
            *lock(&app.stopped) = Some(error.to_string());
        }
        let _ = handle.emit("synced", ());
    }
}

fn sync_seconds(store: &Store) -> Result<u64> {
    let saved = store.setting(SYNC_SECONDS)?.and_then(|seconds| seconds.parse().ok());
    Ok(saved.unwrap_or(SYNC_SECONDS_AT_FIRST).clamp(FEWEST_SYNC_SECONDS, MOST_SYNC_SECONDS))
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|tauri| {
            #[cfg(debug_assertions)]
            let sample = std::env::var("INKLOG_SAMPLE").ok();
            #[cfg(not(debug_assertions))]
            let sample: Option<String> = None;

            let (store, account) = match &sample {
                #[cfg(debug_assertions)]
                Some(kind) => {
                    let store = Store::in_memory()?;
                    sample::fill(&store)?;
                    (store, sample::account(kind, now()))
                }
                _ => {
                    let folder = tauri.path().app_data_dir()?;
                    std::fs::create_dir_all(&folder)?;
                    (Store::open(&folder.join("games.sqlite"))?, None)
                }
            };
            let app = App {
                net: Net::new(Endpoints::default(), NxapiClient::bundled()),
                store: Mutex::new(store),
                secrets: Mutex::new(Secrets { account, inklog_key: None }),
                login: Default::default(),
                syncing: Default::default(),
                checked: Default::default(),
                schedule: Default::default(),
                stopped: Default::default(),
                upload_problem: Default::default(),
                unlocked: AtomicBool::new(sample.is_some()),
                sample: sample.is_some(),
            };
            #[cfg(debug_assertions)]
            if app.sample {
                app.keep_player(Some(&sample::player()))?;
            }
            tauri.manage(app);
            tauri::async_runtime::spawn(auto_sync(tauri.handle().clone()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            status,
            games,
            start_sign_in,
            finish_sign_in,
            use_tokens,
            disconnect,
            use_inklog_key,
            forget_inklog_key,
            rehearse_upload,
            start_uploads,
            set_auto_sync,
            set_sync_seconds,
            sync_now
        ])
        .run(tauri::generate_context!())
        .expect("the app window opens");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn app() -> App {
        App {
            net: Net::new(Endpoints::default(), NxapiClient::default()),
            store: Mutex::new(Store::in_memory().unwrap()),
            secrets: Default::default(),
            login: Default::default(),
            syncing: Default::default(),
            checked: Default::default(),
            schedule: Default::default(),
            stopped: Default::default(),
            upload_problem: Default::default(),
            unlocked: AtomicBool::new(true),
            sample: true,
        }
    }

    #[test]
    fn status_says_when_the_key_stopped_working() {
        let app = app();
        let status = app.status().unwrap();
        assert!(status.inklog.is_none() && !status.uploads && !status.key_refused);

        app.change_secrets(|secrets| secrets.inklog_key = Some("key".into())).unwrap();
        lock(&app.store).set(INKLOG_OWNER, r#"{"handle":"moss","displayName":"Moss"}"#).unwrap();
        lock(&app.store).set(UPLOADS, "on").unwrap();
        *lock(&app.upload_problem) = Some(Error::InklogKeyRefused);
        let status = app.status().unwrap();
        assert_eq!(status.inklog.unwrap().handle, "moss");
        assert!(status.uploads && status.key_refused);
        assert!(status.upload_problem.unwrap().contains("reset"));
    }

    #[test]
    fn the_next_sync_follows_the_setting() {
        let mut app = app();
        app.sample = false;
        assert_eq!(app.status().unwrap().sync_seconds, 300);
        assert_eq!(app.status().unwrap().next_sync, None, "nobody is connected");

        lock(&app.secrets).account = Some(Account::from_tokens("a.b.c", "bullet").unwrap());
        *lock(&app.checked) = Some(Instant::now());
        for (saved, seconds) in [("90", 90), ("5", 60), ("99999", 3600), ("soon", 300)] {
            lock(&app.store).set(SYNC_SECONDS, saved).unwrap();
            let status = app.status().unwrap();
            assert_eq!(status.sync_seconds, seconds);
            let wait = status.next_sync.unwrap() - now();
            assert!((seconds - 2..=seconds).contains(&wait), "{wait} of {seconds}");
        }

        lock(&app.store).set(AUTO_SYNC, "off").unwrap();
        assert_eq!(app.status().unwrap().next_sync, None);
    }
}
