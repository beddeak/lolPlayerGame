// The shared player card frame: club colour and emblem, photo or silhouette, rating states.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { loadSource } = require("./load-source.cjs");

const Frame = loadSource("PlayerCardFrame").default;
const { getClubColor, NEUTRAL_CARD_COLOR } = loadSource("clubColors");
const card = (imageUrl = null) => ({
  id: 1,
  imageUrl,
  mainPosition: "ADC",
  cardYear: 2026,
  player: { id: 1, nickname: "Viper", nationality: "KR" },
});
const render = (props) =>
  renderToStaticMarkup(React.createElement(Frame, { card: card(), overall: 96, ...props }));

// A club's cards wear its colour and emblem.
const t1 = render({ club: { code: "T1" } });
assert.match(t1, new RegExp(`--team:${getClubColor({ code: "T1" })}`));
assert.notEqual(getClubColor({ code: "T1" }), NEUTRAL_CARD_COLOR);
assert.match(t1, /class="card-frame-emblem"[^>]*><img src="\/club-logos\/t1\.png"/);
assert.match(t1, /<em>ADC<\/em>/);
assert.match(t1, /class="card-frame-name">Viper</);
// The save's own club code wins over the display code, as it does for logos.
assert.equal(getClubColor({ code: "X", clubCode: "t1" }), getClubColor({ code: "T1" }));

// No club, an unknown club or a record without a code: the neutral card, no emblem, no crash.
for (const club of [undefined, null, { code: "NOPE" }, {}]) {
  const markup = render({ club });
  assert.match(markup, new RegExp(`--team:${NEUTRAL_CARD_COLOR}`));
  assert.doesNotMatch(markup, /card-frame-emblem/);
}

// A photo is never draggable and is requested without a referrer; no photo draws the silhouette.
const photo = render({ card: card("https://photos.example/viper.png"), club: { code: "BLG" } });
assert.match(photo, /<img class="card-frame-photo" src="https:\/\/photos\.example\/viper\.png"/);
assert.match(photo, /referrerPolicy="no-referrer"/i);
for (const tag of photo.match(/<img[^>]*>/g)) assert.match(tag, /draggable="false"/);
assert.doesNotMatch(photo, /card-frame-silhouette/);
assert.match(render({}), /<svg class="card-frame-photo card-frame-silhouette"/);

// The shown position overrides the card's own; rating states are classes on the number.
assert.match(render({ position: "MID" }), /<em>MID<\/em>/);
assert.match(render({ overall: 100 }), /class="three-digits"[^>]*><span class="live-position-number">100</);
assert.match(render({ reduced: true }), /is-reduced/);
assert.doesNotMatch(render({}), /is-reduced|three-digits/);

// Every club with a logo has a decision: its colour, or the neutral card on purpose.
const logos = fs.readFileSync(path.join(__dirname, "../src/clubLogos.ts"), "utf8");
const neutral = /brands \(([^)]+)\)/.exec(
  fs.readFileSync(path.join(__dirname, "../src/clubColors.ts"), "utf8"),
)[1].split(", ");
for (const [, code] of logos.matchAll(/^\s+([A-Z0-9]+): "\/club-logos\//gm)) {
  const coloured = getClubColor({ code }) !== NEUTRAL_CARD_COLOR;
  assert.ok(coloured !== neutral.includes(code), `${code}: needs a card colour or a place in the neutral list`);
}
console.log("Card frame: club colour, emblem, photo, silhouette and rating states verified");
