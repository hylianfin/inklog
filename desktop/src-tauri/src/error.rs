use serde::{Serialize, Serializer};

pub type Result<T> = std::result::Result<T, Error>;

/// Every message is written for the person using the app: it is shown as is.
/// None of them may contain a token or a response body.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("Connect your account first.")]
    NotConnected,
    #[error("Agree to the data notice before you sign in.")]
    ConsentNeeded,
    #[error("Sign-in isn't set up. Fill in src-tauri/nxapi.json and rebuild the app.")]
    SignInNotSetUp,
    #[error(
        "That isn't a Nintendo sign-in link. Right-click “Select this account”, copy the link, and paste it here."
    )]
    BadLoginLink,
    #[error("That link is from an earlier attempt. Open the Nintendo page again and copy the new link.")]
    StaleLoginLink,
    #[error("Nintendo no longer accepts this sign-in. Sign in again.")]
    SignInExpired,
    #[error("Nintendo turned down the SplatNet 3 token. Try again in a few minutes.")]
    TokenExpired,
    #[error(
        "SplatNet 3 doesn't accept these tokens. They stop working about six hours after the Switch app makes them, so copy fresh ones."
    )]
    PastedTokensExpired,
    #[error("Paste your gtoken first.")]
    NoGameToken,
    #[error("Part of that token is missing or mixed with other text. Copy just the token and paste it again.")]
    BrokenToken,
    #[error("SplatNet 3 doesn't know this account yet. Play an online battle in Splatoon 3, then sync.")]
    NeverPlayedOnline,
    #[error("SplatNet 3 has changed and this app needs an update to match.")]
    AppOutdated,
    #[error("A sync is already running.")]
    AlreadySyncing,
    #[error("nxapi couldn't prepare the sign-in: {0}.")]
    Nxapi(String),
    #[error("{step} failed: {detail}.")]
    Nintendo { step: &'static str, detail: String },
    #[error("Couldn't reach {0}. Check your connection.")]
    Offline(String),
    #[error("That isn't a whole Inklog API key. It has 43 letters, digits, - and _.")]
    InklogKey,
    #[error("Inklog doesn't accept this API key. It may have been reset, so copy it from Inklog's settings again.")]
    InklogKeyRefused,
    #[error("Use a full address that starts with https://, or http://localhost for one on this computer.")]
    InklogAddress,
    #[error("Couldn't reach Inklog at {0}. Is it running?")]
    InklogOffline(String),
    #[error("Inklog has had a lot of uploads just now. The rest go with the next sync.")]
    InklogBusy,
    #[error("Inklog isn't taking uploads right now. The games are safe here and go with a later sync.")]
    InklogDown,
    #[error("Inklog answered in a way this app doesn't understand: {0}.")]
    Inklog(String),
    #[error("Add your Inklog API key first.")]
    NoInklogKey,
    #[error("Couldn't read or save the battle log: {0}")]
    Store(#[from] rusqlite::Error),
    #[error("Couldn't reach your saved sign-in: {0}")]
    Keychain(#[from] keyring::Error),
    #[error("Couldn't open your browser: {0}")]
    Browser(#[from] tauri_plugin_opener::Error),
}

impl Error {
    pub fn nintendo(step: &'static str, detail: impl Into<String>) -> Self {
        Self::Nintendo { step, detail: detail.into() }
    }

    /// Whether trying again later could work without anyone doing something.
    /// Auto sync stops on the others, so it never hammers a sign-in that fails.
    pub fn may_pass(&self) -> bool {
        matches!(self, Self::Offline(_) | Self::AlreadySyncing)
    }
}

impl From<reqwest::Error> for Error {
    fn from(error: reqwest::Error) -> Self {
        let host = error.url().and_then(|url| url.host_str()).unwrap_or("the server");
        Self::Offline(host.to_owned())
    }
}

impl Serialize for Error {
    fn serialize<S: Serializer>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error> {
        serializer.collect_str(self)
    }
}
