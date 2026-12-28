//! Prints what the window gets for the made-up games, to try the window's page
//! in a browser: `cargo run --example cards`.

use inklog_desktop::{game, sample, store::Store};

fn main() {
    let store = Store::in_memory().expect("a store opens in memory");
    sample::fill(&store).expect("the made-up games can be saved");
    let games = store.newest(300).expect("they can be read");
    let cards: Vec<_> = games.iter().map(game::card).collect();
    println!("{}", serde_json::to_string_pretty(&cards).expect("cards are plain data"));
}
