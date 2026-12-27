import { faceSvg, numberedFaceSvg } from "./face.ts";

// Same as in source/PriceRing.mc.
const PRICE_BANDS = [
    { color: "#00C950", label: "under 5" },
    { color: "#9AE600", label: "5–10" },
    { color: "#FDC700", label: "10–20" },
    { color: "#FF6900", label: "20–35" },
    { color: "#FB2C36", label: "35 or more" },
];
// The yellow at a third of the brightness.
const PAST_PRICE_COLOR = "#544200";
const NO_PRICE_COLOR = "#333333";

// Same as in source/FetchStatus.mc.
const STATUS_COLORS = {
    current: "#00C950",
    stale: "#FDC700",
    missing: "#FB2C36",
    waiting: "#777777",
};

const STYLE = `
:root {
    color-scheme: dark;
    --background: #0d1014;
    --panel: #161b21;
    --line: #2b323b;
    --text: #e8ebee;
    --muted: #a3adb8;
}
* { box-sizing: border-box; }
body {
    margin: 0;
    padding: 24px 20px 64px;
    background: var(--background);
    color: var(--text);
    font: 16px/1.55 system-ui, sans-serif;
}
main { max-width: 1040px; margin: 0 auto; }
h1 { margin: 0; font-size: clamp(2.1rem, 4.2vw, 2.9rem); line-height: 1.08; letter-spacing: -0.025em; text-wrap: balance; }
h2 { margin: 0 0 12px; font-size: 1.75rem; line-height: 1.2; letter-spacing: -0.01em; text-wrap: balance; }
h3 { margin: 0 0 8px; font-size: 1.125rem; line-height: 1.3; }
section { margin-top: 72px; }
p { margin: 8px 0; }
a { color: #7cc4ff; }
.name { margin: 0; font-size: 1.125rem; font-weight: 700; }
.hero { display: grid; gap: 24px; margin-top: 24px; }
.intro { max-width: 34em; margin: 0 0 20px; color: var(--muted); font-size: 1.125rem; }
.button {
    display: inline-block;
    margin: 8px 0 12px;
    padding: 12px 20px;
    border-radius: 6px;
    background: #7cc4ff;
    color: #0d1014;
    font-weight: 600;
    text-decoration: none;
}
.button:hover { background: #a5d6ff; }
:focus-visible { outline: 2px solid var(--text); outline-offset: 3px; }
.small, .caption { color: var(--muted); font-size: 0.875rem; }
.caption { margin: 12px 0 0; text-align: center; }
.columns { display: grid; gap: 24px 48px; margin-top: 24px; }
.columns p { color: var(--muted); }
.details { display: grid; gap: 40px 64px; margin-top: 24px; }
.details > * { min-width: 0; }
.reading { display: grid; gap: 24px 48px; margin-top: 24px; }
figure { margin: 0; }
svg { display: block; width: 100%; max-width: 560px; margin: 0 auto; }
.hero svg { max-width: 290px; }
svg.icon { display: inline-block; width: 20px; height: 20px; margin: 0; vertical-align: -4px; fill: var(--text); }
svg .line { stroke: #7cc4ff; stroke-width: 1.5; opacity: 0.75; }
svg .badge { fill: #7cc4ff; }
svg .number { dominant-baseline: central; text-anchor: middle; font-size: 21px; font-weight: 700; fill: #0d1014; }
.parts { margin: 0; padding: 0; list-style: none; counter-reset: part; }
.parts li {
    position: relative;
    padding: 10px 0 10px 44px;
    border-top: 1px solid var(--line);
    counter-increment: part;
}
.parts li::before {
    content: counter(part);
    position: absolute;
    left: 0;
    top: 11px;
    width: 26px;
    border-radius: 50%;
    background: #7cc4ff;
    color: #0d1014;
    font-size: 14px;
    font-weight: 700;
    line-height: 26px;
    text-align: center;
}
.steps { margin: 8px 0; padding-left: 24px; }
.steps li { margin: 6px 0; }
.bands { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; list-style: none; }
.bands li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border-radius: 6px;
    background: var(--panel);
}
.swatch { flex: none; width: 16px; height: 16px; border-radius: 3px; }
.dot { display: inline-block; width: 12px; height: 12px; margin-right: 8px; border-radius: 50%; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 10px 12px 10px 0; border-top: 1px solid var(--line); text-align: left; vertical-align: top; }
thead th { border: 0; color: var(--muted); font-weight: 500; }
tbody th { font-weight: 600; white-space: nowrap; }
@media (min-width: 800px) {
    body { padding: 32px 40px 80px; }
    section { margin-top: 96px; }
    .hero { grid-template: "title face" auto "about face" auto / 1.15fr 1fr; gap: 20px 56px; margin-top: 48px; }
    .hero h1 { grid-area: title; align-self: end; }
    .hero figure { grid-area: face; align-self: center; }
    .hero .about { grid-area: about; }
    .hero svg { max-width: 420px; }
    .columns { grid-template-columns: repeat(3, 1fr); }
    .details { grid-template-columns: 1fr 1fr; }
    .reading { grid-template-columns: 1fr 1fr; }
    .reading figure { position: sticky; top: 24px; align-self: start; }
}
`;

const swatch = (color: string) =>
    `<span class="swatch" style="background:${color}"></span>`;

const statusRow = (
    color: string,
    name: string,
    price: string,
    station: string,
) =>
    `<tr><th scope="row"><span class="dot" style="background:${color}"></span>${name}</th><td>${price}</td><td>${station}</td></tr>`;

// Same shapes as in source/Icons.mc.
const icon = (shapes: string) =>
    `<svg class="icon" viewBox="-10 -10 20 20" aria-hidden="true">${shapes}</svg>`;
const CLOUD = icon(
    '<circle cx="-5" cy="2" r="5"/><circle cy="-2" r="6"/><circle cx="6" cy="3" r="4"/><path d="M-5 1H7V8H-5z"/>',
);
const ROAD = icon(
    '<path fill-rule="evenodd" d="M-4-9H4L10 9H-10zM-1-7V-3H1V-7zM-1-1V3H1V-1zM-1 5V9H1V5z"/>',
);

const bands = PRICE_BANDS.map(
    ({ color, label }) => `<li>${swatch(color)}${label}</li>`,
).join("");

const DESCRIPTION =
    "A Garmin watch face for Finland with the electricity prices of the next 12 hours and the weather at the nearest station.";

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>emface – electricity prices on your watch</title>
<meta name="description" content="${DESCRIPTION}">
<meta property="og:title" content="emface – electricity prices on your watch">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:type" content="website">
<meta property="og:url" content="https://emface.esamatti.fi/">
<meta property="og:image" content="https://emface.esamatti.fi/face.png">
<style>${STYLE}</style>
</head>
<body>
<main>
<header>
<p class="name">emface</p>
<div class="hero">
<h1>The next 12 hours of electricity prices, around your watch</h1>
<figure>
${faceSvg()}
<figcaption class="caption">Made-up data that shows every price color.</figcaption>
</figure>
<div class="about">
<p class="intro">emface is a Garmin watch face for Finland. It draws the spot price of electricity as a ring around the time, and shows the temperature and wind gusts measured at the weather station nearest to you.</p>
<a class="button" href="#read">How to read it</a>
<p class="small">Made for the Garmin vívoactive 5. A personal project, not made by Garmin.</p>
</div>
</div>
</header>

<section>
<h2>What it’s for</h2>
<div class="columns">
<div>
<h3>Finding the cheap hours</h3>
<p>The ring works like the hours on an analog clock. If it is green near 6, electricity is cheap around six o’clock, so that is a good time to start the dishwasher or charge the car.</p>
</div>
<div>
<h3>Knowing the weather outside</h3>
<p>The temperature and gust are real measurements, not a forecast. They come from the nearest of about 700 weather and road weather stations, and the station changes as you move.</p>
</div>
<div>
<h3>Trusting what it shows</h3>
<p>Colored dots tell if the prices and the weather are up to date, and the weather has its age next to it. A reading over two hours old is hidden.</p>
</div>
</div>
</section>

<section id="read">
<h2>How to read it</h2>
<div class="reading">
<figure>
${numberedFaceSvg()}
</figure>
<ol class="parts">
<li><strong>Price ring.</strong> Electricity prices of the next 12 hours, placed like the hours on an analog clock: 3 o’clock is on the right and 6 at the bottom. Each segment is 15 minutes, colored by its price.</li>
<li><strong>White arrow.</strong> The current 15 minutes. The ring starts here and continues clockwise, up to almost 12 hours from now just before the arrow. Dimmed segments are past prices.</li>
<li><strong>Current price</strong> in c/kWh with VAT, rounded to a whole number. Negative prices keep one decimal. The color is that of its segment, from the exact price. The small dot before it is a <a href="#status">status dot</a>.</li>
<li><strong>Date.</strong></li>
<li><strong>Bell:</strong> the watch has an alarm. Garmin does not tell watch faces when it will ring.</li>
<li><strong>Source of the weather:</strong> ${CLOUD} is a station of the Finnish Meteorological Institute and ${ROAD} a road weather station of Fintraffic / Digitraffic.</li>
<li><strong>Weather station</strong> nearest to you, based on <a href="#location">your location</a>. Long names are cut.</li>
<li><strong>Temperature</strong> at the station, in °C, rounded to a whole number.</li>
<li><strong>Latest gust</strong> at the station in m/s, rounded to a whole number. It is left out if the station does not measure wind.</li>
<li><strong>Age of the reading:</strong> the time since the station measured it, with its own <a href="#status">status dot</a>. Readings over two hours old are hidden.</li>
</ol>
</div>
</section>

<section>
<h2>What the colors mean</h2>
<div class="details">
<div>
<h3>Prices</h3>
<p>Cents per kWh, including VAT.</p>
<ul class="bands">${bands}<li>${swatch(PAST_PRICE_COLOR)}dimmed: past price</li><li>${swatch(NO_PRICE_COLOR)}not known</li></ul>
<p>The prices of the next day are published at around 14:00. Before that, the end of the ring may not have future prices yet. It then shows the prices of the past hours in dimmer colors.</p>
</div>
<div id="status">
<h3>Status dots</h3>
<table>
<thead><tr><th scope="col">Dot</th><th scope="col">Price</th><th scope="col">Station</th></tr></thead>
<tbody>
${statusRow(STATUS_COLORS.current, "Green", "Up to date", "Up to date")}
${statusRow(STATUS_COLORS.stale, "Yellow", "Tomorrow’s prices are still missing after 14:15", "The latest update failed, or the reading is over 40 minutes old")}
${statusRow(STATUS_COLORS.missing, "Red", "No current price", "No recent reading, or no station within 100 km")}
${statusRow(STATUS_COLORS.waiting, "Gray", "Not fetched yet", "Not fetched yet, or your location is not known")}
</tbody>
</table>
</div>
</div>
</section>

<section>
<h2>How it works</h2>
<div class="details">
<div>
<h3>Updates</h3>
<p>The watch gets its data through your phone, so the phone must be nearby with Garmin Connect running. Prices are fetched once a day at 14:15, and the weather at most every 15 minutes. If a price update fails, the watch tries again after 5 minutes, and then less and less often, down to once an hour.</p>
<p>In always-on mode the watch shows only the time, dimmed.</p>
</div>
<div id="location">
<h3>Your location</h3>
<p>A watch face can’t turn on the GPS, so it uses a location that the watch already has. It takes the first of these that is available:</p>
<ol class="steps">
<li>The latest GPS position, for example from an activity, if it is less than an hour old.</li>
<li>The location of Garmin’s own weather data, which the watch gets from your phone.</li>
<li>An older GPS position.</li>
</ol>
<p>If none of them is available, it uses the last location it had. The location is rounded to two decimals, about a kilometer, before it leaves the watch.</p>
</div>
<div>
<h3>From location to station</h3>
<ol class="steps">
<li>When the weather is due, the watch sends the rounded location to this service.</li>
<li>The service has a list of about 180 weather stations of the Finnish Meteorological Institute and 530 road weather stations of Fintraffic. It picks the four that are nearest to you in a straight line, at most 100 km away.</li>
<li>It asks for the latest readings of all four. The institute and Fintraffic see only which stations are asked for, not your location.</li>
<li>The watch gets the reading of the nearest station that has a temperature from the past hour. The temperature, gust and age are all from that one station.</li>
</ol>
<p>That is why the station can change as you move, and why it is sometimes not the very nearest one. This service does not store your location.</p>
</div>
<div>
<h3>Sources</h3>
<p>Prices: <a href="https://porssisahko.net/">porssisahko.net</a>. Weather: <a href="https://en.ilmatieteenlaitos.fi/open-data">Finnish Meteorological Institute</a> and <a href="https://www.digitraffic.fi/en/">Fintraffic / digitraffic.fi</a>, both licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
</div>
</div>
</section>
</main>
</body>
</html>
`;

export function frontPage(): Response {
    return new Response(PAGE, {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "public, max-age=300",
            "content-security-policy":
                "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
            "x-content-type-options": "nosniff",
        },
    });
}
