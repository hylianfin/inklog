//! The whole path from sign-in to upload, against a stand-in for Nintendo,
//! SplatNet 3 and nxapi.

use std::sync::{Arc, Mutex};

use base64::{Engine, engine::general_purpose::STANDARD};
use inklog_desktop::convert::convert;
use inklog_desktop::error::{Error, Result};
use inklog_desktop::game::{self, Game};
use inklog_desktop::inklog::Inklog;
use inklog_desktop::net::{Endpoints, Net, NxapiClient};
use inklog_desktop::nintendo::{Account, LoginAttempt};
use inklog_desktop::splatnet::SplatNet;
use inklog_desktop::store::{Store, StoredGame, Upload};
use inklog_desktop::{sample, sync};
use serde_json::{Value, json};
use wiremock::matchers::any;
use wiremock::{Mock, MockServer, Request, ResponseTemplate};

const LATEST: &str = "b24d22fd6cb251c515c2b90044039698aa27bc1fab15801d83014d919cd45780";
const REGULAR: &str = "2fe6ea7a2de1d6a888b7bd3dbeb6acc8e3246f055ca39b80c4531bbcd0727bba";
const SALMON: &str = "e11a8cf2c3de7348495dea5cdcaa25e0c153541c4ed63f044b6c174bc5b703df";
const BATTLE: &str = "94faa2ff992222d11ced55e0f349920a82ac50f414ae33c83d1d1c9d8161c5dd";
const PLAYER: &str = "a654ecc80161a7ca5c38761c1d9e502d405eae764e2d343618b9c74b1dc0a80f";
const SHIFT: &str = "f2d55873a9281213ae27edc171e2b19131b3021a2ae263757543cdd3bf015cc8";

#[derive(Default)]
struct World {
    /// Minute each battle was played, oldest first. The latest list shows only
    /// the last three, where the real one shows 50.
    battles: Vec<usize>,
    shifts: Vec<usize>,
    /// Tokens SplatNet currently accepts.
    bullet: usize,
    game_token: usize,
    /// Fails the detail page of this battle.
    broken: Option<usize>,
    /// Every request, as "host-less path" or the GraphQL hash.
    log: Vec<String>,
    problems: Vec<String>,
}

impl World {
    fn times(&self, what: &str) -> usize {
        self.log.iter().filter(|line| *line == what).count()
    }

    fn answer(&mut self, request: &Request) -> ResponseTemplate {
        let path = request.url.path().to_owned();
        self.log.push(path.clone());
        let ok = |body: Value| ResponseTemplate::new(200).set_body_json(body);
        let header = |name: &str| {
            request.headers.get(name).and_then(|value| value.to_str().ok()).unwrap_or_default().to_owned()
        };
        let body: Value = serde_json::from_slice(&request.body).unwrap_or_default();
        let form = String::from_utf8_lossy(&request.body).into_owned();

        match path.as_str() {
            "/connect/1.0.0/api/session_token" => {
                if form.contains("session_token_code=used") {
                    return ResponseTemplate::new(400);
                }
                self.expect(form.contains("session_token_code_verifier="), "sends the verifier");
                ok(json!({ "session_token": "SESSION" }))
            }
            "/connect/1.0.0/api/token" => match body["session_token"].as_str() {
                Some("SESSION") => ok(json!({ "access_token": "ACCESS", "id_token": "ID" })),
                _ => ResponseTemplate::new(400),
            },
            "/2.0.0/users/me" => {
                self.expect(header("authorization") == "Bearer ACCESS", "uses the access token");
                ok(json!({ "id": "na", "nickname": "Moss", "language": "en-GB", "country": "GB" }))
            }
            "/config" => ok(json!({ "nso_version": "3.6.0" })),
            "/api/oauth/token" => {
                self.expect(form.contains("client_id=client"), "names our nxapi client");
                ok(json!({ "access_token": "NXAPI" }))
            }
            "/f" => {
                self.expect(!form.contains("SESSION"), "never gives nxapi the session token");
                self.expect(header("x-znca-client-version") == "v1", "sends our client version");
                self.expect(header("user-agent").contains("+contact"), "says who we are");
                ok(json!({ "encrypted_token_request": STANDARD.encode(format!("sealed {}", body["hash_method"])) }))
            }
            "/v4/Account/Login" => {
                self.expect(request.body == b"sealed \"1\"", "sends the encrypted login");
                ResponseTemplate::new(200).set_body_raw("LOGIN", "application/octet-stream")
            }
            "/v4/Game/GetWebServiceToken" => {
                self.expect(header("authorization") == "Bearer CORAL", "uses the app token");
                ResponseTemplate::new(200).set_body_raw("SERVICE", "application/octet-stream")
            }
            "/decrypt-response" => {
                let result = if body["data"] == STANDARD.encode("LOGIN") {
                    json!({ "webApiServerCredential": { "accessToken": "CORAL" }, "user": { "id": 42 } })
                } else {
                    self.game_token += 1;
                    json!({ "accessToken": format!("GAME{}", self.game_token) })
                };
                ResponseTemplate::new(200).set_body_string(json!({ "status": 0, "result": result }).to_string())
            }
            "/api/bullet_tokens" => {
                if header("cookie") != format!("_gtoken=GAME{}", self.game_token) {
                    return ResponseTemplate::new(401);
                }
                self.bullet += 1;
                ResponseTemplate::new(201).set_body_json(json!({ "bulletToken": format!("BULLET{}", self.bullet) }))
            }
            "/api/graphql" => {
                if header("authorization") != format!("Bearer BULLET{}", self.bullet) {
                    return ResponseTemplate::new(401);
                }
                let hash = body["extensions"]["persistedQuery"]["sha256Hash"].as_str().unwrap_or_default();
                self.log.push(hash.to_owned());
                self.splatnet(hash, &body["variables"])
            }
            _ => ResponseTemplate::new(404),
        }
    }

    fn splatnet(&self, hash: &str, variables: &Value) -> ResponseTemplate {
        let list = |root: &str, ids: Vec<String>| {
            let games: Vec<Value> = ids.iter().map(|id| json!({ "id": id, "udemae": "S+3" })).collect();
            json!({ root: { "historyGroups": { "nodes": [
                { "bankaraMatchChallenge": null, "historyDetails": { "nodes": games } }
            ] } } })
        };
        let battles = |name: &str, shown: &[usize]| -> Vec<String> {
            shown.iter().rev().map(|&minute| sample::battle_id(name, &stamp(minute), minute)).collect()
        };
        let data = match hash {
            LATEST => {
                let first = self.battles.len().saturating_sub(3);
                list("latestBattleHistories", battles("RECENT", &self.battles[first..]))
            }
            REGULAR => list("regularBattleHistories", battles("REGULAR", &self.battles)),
            SALMON => list(
                "coopResult",
                self.shifts.iter().map(|&minute| sample::shift_id(&stamp(minute), minute)).collect(),
            ),
            BATTLE => {
                let key = game::key(variables["vsResultId"].as_str().unwrap()).unwrap();
                let minute = *self.battles.iter().find(|&&minute| key.starts_with(&stamp(minute))).unwrap();
                if self.broken == Some(minute) {
                    return ResponseTemplate::new(500);
                }
                let mode = ("REGULAR", "");
                json!({ "vsHistoryDetail":
                    sample::battle(&stamp(minute), minute, mode, "Turf War", "Wahoo World", "WIN", 50.0, 40.0) })
            }
            PLAYER => json!({
                "currentPlayer": { "name": "Moss", "byname": "Night Owl", "nameId": "4821" },
                "playHistory": { "rank": 57, "udemae": "S+3" },
            }),
            SHIFT => json!({ "coopHistoryDetail": sample::shift(&stamp(30), 30, "Sockeye Station", 0) }),
            _ => ["xBattleHistories", "eventBattleHistories", "privateBattleHistories", "bankaraBattleHistories"]
                .into_iter()
                .fold(json!({}), |mut all, root| {
                    all[root] = json!({ "historyGroups": { "nodes": [] } });
                    all
                }),
        };
        ResponseTemplate::new(200).set_body_json(json!({ "data": data }))
    }

    fn expect(&mut self, met: bool, what: &str) {
        if !met {
            self.problems.push(what.to_owned());
        }
    }
}

fn stamp(minute: usize) -> String {
    format!("20261227T17{minute:02}00")
}

struct Setup {
    world: Arc<Mutex<World>>,
    net: Net,
    store: Mutex<Store>,
    _server: MockServer,
}

impl Setup {
    async fn new(world: World) -> Self {
        let world = Arc::new(Mutex::new(world));
        let server = MockServer::start().await;
        let answering = world.clone();
        Mock::given(any())
            .respond_with(move |request: &Request| answering.lock().unwrap().answer(request))
            .mount(&server)
            .await;
        let at = server.uri();
        let nxapi = NxapiClient {
            client_id: "client".into(),
            client_version: "v1".into(),
            contact: "contact".into(),
        };
        let endpoints = Endpoints {
            accounts: at.clone(),
            accounts_api: at.clone(),
            coral: at.clone(),
            splatnet: at.clone(),
            nxapi_auth: at.clone(),
            nxapi: at,
        };
        Self {
            world,
            net: Net::new(endpoints, nxapi),
            store: Mutex::new(Store::in_memory().unwrap()),
            _server: server,
        }
    }

    async fn sign_in(&self, code: &str) -> Result<Account> {
        let attempt = LoginAttempt::new(&self.net);
        let link = format!("npf71b963c1b7b6d119://auth#session_token_code={code}");
        self.net.sign_in(&attempt, &link).await
    }

    async fn fetch(&self, account: &mut Account) -> Result<usize> {
        sync::fetch(&self.net, account, &self.store, |_, _| {}).await
    }

    fn world(&self) -> std::sync::MutexGuard<'_, World> {
        self.world.lock().unwrap()
    }

    fn saved(&self) -> Vec<StoredGame> {
        self.store.lock().unwrap().newest(100).unwrap()
    }
}

#[tokio::test]
async fn signs_in_and_saves_everything_once() {
    let setup = Setup::new(World { battles: (1..=5).collect(), shifts: vec![30], ..World::default() }).await;
    let mut account = setup.sign_in("fresh").await.unwrap();
    assert_eq!((account.nickname.as_str(), account.country.as_str()), ("Moss", "GB"));

    // The latest list shows three battles. The other two come from the
    // Turf War list, where the first three appear again under other IDs.
    assert_eq!(setup.fetch(&mut account).await.unwrap(), 6);
    let saved = setup.saved();
    assert_eq!(saved.len(), 6);
    assert_eq!(saved[1].listing["game"]["udemae"], "S+3");
    match game::card(&saved[5]).game {
        Game::Battle(battle) => {
            assert_eq!((battle.outcome, battle.rule.as_str()), ("win", "Turf War"));
            assert_eq!(battle.teams[0].score.as_deref(), Some("50.0%"));
        }
        other => panic!("{other:?}"),
    }

    // Nothing new: no details, and no need for the other lists.
    assert_eq!(setup.fetch(&mut account).await.unwrap(), 0);
    let world = setup.world();
    assert_eq!((world.times(BATTLE), world.times(SHIFT), world.times(REGULAR)), (5, 1, 1));
    assert_eq!(world.problems, Vec::<String>::new());
}

#[tokio::test]
async fn reads_every_list_only_when_something_is_new() {
    let setup = Setup::new(World { battles: vec![1, 2, 3], ..World::default() }).await;
    let mut account = setup.sign_in("fresh").await.unwrap();
    setup.fetch(&mut account).await.unwrap();

    assert_eq!(setup.fetch(&mut account).await.unwrap(), 0);
    assert_eq!(setup.world().times(REGULAR), 1);

    // More than the latest list shows.
    setup.world().battles.extend([4, 5, 6, 7, 8]);
    assert_eq!(setup.fetch(&mut account).await.unwrap(), 5);
    assert_eq!(setup.world().times(REGULAR), 2);
    let positions: Vec<Value> = setup.saved().iter().map(|game| game.listing["position"].clone()).collect();
    // Including those of the first three, which aren't sent yet either.
    assert_eq!(positions, [0, 1, 2, 3, 4, 5, 6, 7]);
}

#[tokio::test]
async fn an_interrupted_sync_leaves_no_gap() {
    let setup = Setup::new(World { battles: (1..=8).collect(), broken: Some(3), ..World::default() }).await;
    let mut account = setup.sign_in("fresh").await.unwrap();
    assert!(setup.fetch(&mut account).await.is_err());
    assert_eq!(setup.saved().len(), 2);

    setup.world().broken = None;
    assert_eq!(setup.fetch(&mut account).await.unwrap(), 6);
    assert_eq!(setup.saved().len(), 8);
}

#[tokio::test]
async fn renews_tokens_without_bothering_nxapi_if_it_can() {
    let setup = Setup::new(World { battles: vec![1], ..World::default() }).await;
    let mut account = setup.sign_in("fresh").await.unwrap();
    setup.fetch(&mut account).await.unwrap();
    assert_eq!(setup.world().times("/f"), 2);

    // Only the bullet token ran out.
    setup.world().bullet += 1;
    setup.fetch(&mut account).await.unwrap();
    assert_eq!(setup.world().times("/f"), 2);

    // Both did.
    {
        let mut world = setup.world();
        world.bullet += 1;
        world.game_token += 1;
    }
    setup.fetch(&mut account).await.unwrap();
    assert_eq!(setup.world().times("/f"), 4);

    // Nintendo ended the session itself.
    account.session_token = Some("ENDED".into());
    account.game_token = None;
    account.bullet_token = None;
    assert!(matches!(setup.fetch(&mut account).await, Err(Error::SignInExpired)));
}

#[tokio::test]
async fn pasted_tokens_work_until_the_game_token_runs_out() {
    let setup = Setup::new(World { battles: vec![1, 2], ..World::default() }).await;
    let mut account = Account::from_tokens("GAME0", "BULLET0").unwrap();
    assert_eq!(setup.fetch(&mut account).await.unwrap(), 2);
    assert_eq!(setup.world().times("/api/bullet_tokens"), 0);

    // A new bullet token only takes the game token.
    setup.world().bullet += 1;
    setup.fetch(&mut account).await.unwrap();

    {
        let mut world = setup.world();
        world.bullet += 1;
        world.game_token += 1;
    }
    assert!(matches!(setup.fetch(&mut account).await, Err(Error::PastedTokensExpired)));
    // Still there, so the window can say when it ran out.
    assert_eq!(account.game_token.as_deref(), Some("GAME0"));
    for elsewhere in ["/f", "/api/oauth/token", "/connect/1.0.0/api/token"] {
        assert_eq!(setup.world().times(elsewhere), 0, "{elsewhere}");
    }
}

#[tokio::test]
async fn a_pasted_game_token_is_enough_to_see_who_is_playing() {
    let setup = Setup::new(World::default()).await;
    let mut account = Account::from_tokens("GAME0", "").unwrap();
    let player = SplatNet::new(&setup.net, &mut account).player().await.unwrap();
    assert_eq!(player.name.as_deref(), Some("Moss"));
    assert_eq!((player.level, player.rank.as_deref(), player.wins), (Some(57), Some("S+3"), None));

    let mut wrong = Account::from_tokens("made-up", "").unwrap();
    let refused = SplatNet::new(&setup.net, &mut wrong).player().await;
    assert!(matches!(refused, Err(Error::PastedTokensExpired)));
}

#[tokio::test]
async fn a_link_works_once() {
    let setup = Setup::new(World::default()).await;
    assert!(matches!(setup.sign_in("used").await, Err(Error::StaleLoginLink)));
}

const KEY: &str = "0123456789012345678901234567890123456789abc";

#[derive(Default)]
struct Site {
    saved: Vec<Value>,
    tested: usize,
    /// Answers 503 once this many more games were saved.
    room: Option<usize>,
}

impl Site {
    fn answer(&mut self, request: &Request) -> ResponseTemplate {
        let ok = |status: u16, body: Value| ResponseTemplate::new(status).set_body_json(body);
        let key = request.headers.get("authorization").and_then(|value| value.to_str().ok());
        if key != Some(&format!("Bearer {KEY}")) {
            return ResponseTemplate::new(401);
        }
        let ids = |shifts: bool| -> Vec<Value> {
            let of_kind = self.saved.iter().filter(|game| game["waves"].is_array() == shifts);
            of_kind.map(|game| game["uuid"].clone()).collect()
        };
        match request.url.path() {
            "/api/v3/key" => ok(200, json!({ "valid": true, "player": { "handle": "moss", "displayName": "Moss" } })),
            "/api/v3/s3s/uuid-list" => ok(200, ids(false).into()),
            "/api/v3/salmon/uuid-list" => ok(200, ids(true).into()),
            "/api/v3/battle" | "/api/v3/salmon" => {
                let game: Value = serde_json::from_slice(&request.body).unwrap();
                if game["start_at"] == 1798390920 {
                    return ok(400, json!({ "message": ["kill: Invalid input"], "statusCode": 400 }));
                }
                if game["test"] == "yes" {
                    self.tested += 1;
                    return ok(200, json!({ "valid": true }));
                }
                if self.room == Some(0) {
                    return ResponseTemplate::new(503);
                }
                self.room = self.room.map(|room| room - 1);
                self.saved.push(game);
                ok(201, json!({ "id": "x" }))
            }
            _ => ResponseTemplate::new(404),
        }
    }
}

async fn site() -> (Arc<Mutex<Site>>, MockServer) {
    let site = Arc::new(Mutex::new(Site::default()));
    let server = MockServer::start().await;
    let answering = site.clone();
    Mock::given(any())
        .respond_with(move |request: &Request| answering.lock().unwrap().answer(request))
        .mount(&server)
        .await;
    (site, server)
}

#[tokio::test]
async fn tests_everything_then_uploads_in_order_and_only_once() {
    let setup = Setup::new(World { battles: (1..=5).collect(), shifts: vec![30], ..World::default() }).await;
    let mut account = setup.sign_in("fresh").await.unwrap();
    setup.fetch(&mut account).await.unwrap();
    let (site, server) = site().await;
    let mut inklog = Inklog::new(setup.net.http.clone(), &server.uri(), KEY).unwrap();
    assert_eq!(inklog.owner().await.unwrap().handle, "moss");

    // Another uploader already sent the first battle.
    let first = convert(setup.saved().last().unwrap(), None).unwrap();
    site.lock().unwrap().saved.push(first.body.into());

    let result = sync::rehearse(&mut inklog, &setup.store, |_, _| {}).await.unwrap();
    assert_eq!((result.games, result.listed, result.there, result.ready), (6, 1, 1, 4));
    assert_eq!(result.refused, [("kill: Invalid input".to_owned(), 1)].into());
    assert_eq!(site.lock().unwrap().saved.len(), 1);
    assert_eq!(site.lock().unwrap().tested, 4);
    assert_eq!(setup.store.lock().unwrap().counts().unwrap(), (6, 6, 0));

    // Inklog goes down after two more, and nothing is lost or sent twice.
    site.lock().unwrap().room = Some(2);
    assert!(matches!(sync::upload(&mut inklog, &setup.store, |_, _| {}).await, Err(Error::InklogDown)));
    site.lock().unwrap().room = None;
    sync::upload(&mut inklog, &setup.store, |_, _| {}).await.unwrap();
    assert_eq!(setup.store.lock().unwrap().counts().unwrap(), (6, 0, 1));
    assert_eq!(setup.saved()[4].upload, Upload::Refused("kill: Invalid input".into()));

    let site = site.lock().unwrap();
    let starts: Vec<i64> = site.saved.iter().map(|game| game["start_at"].as_i64().unwrap()).collect();
    assert_eq!(starts.len(), 5);
    assert!(starts.is_sorted(), "{starts:?}");
    assert_eq!(site.saved[0]["lobby"], "regular");
    assert_eq!(site.saved[4]["golden_eggs"], 84);
}

#[tokio::test]
async fn a_wrong_inklog_key_is_said_so() {
    let (_site, server) = site().await;
    let wrong = Inklog::new(reqwest::Client::new(), &server.uri(), &"x".repeat(43)).unwrap();
    assert!(matches!(wrong.owner().await, Err(Error::InklogKeyRefused)));
    let nobody = Inklog::new(reqwest::Client::new(), "http://127.0.0.1:9", KEY).unwrap();
    assert!(matches!(nobody.owner().await, Err(Error::InklogOffline(_))));
}
