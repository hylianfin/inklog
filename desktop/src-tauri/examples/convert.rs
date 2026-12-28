//! Prints every saved game the way it would be sent to Inklog, one per line,
//! to compare with another uploader: `cargo run --example convert -- games.sqlite`.
//! Sends nothing.

use inklog_desktop::{convert::convert, game, store::Store};

fn main() {
    let path = std::env::args().nth(1).expect("the path of a games.sqlite");
    let store = Store::open(path.as_ref()).expect("the log opens");
    for stored in store.waiting(u32::MAX).expect("the log can be read") {
        let previous = game::previous(&stored.detail).and_then(|key| store.get(&key).ok()?);
        let upload = convert(&stored, previous.as_ref().map(|game| &game.detail));
        let body = upload.map(|upload| upload.body);
        println!("{}", serde_json::json!({ "key": stored.key, "body": body }));
    }
}
