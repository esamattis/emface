import { faceSvg, forecastSvg, numberedFaceSvg } from "./face.ts";

// Same as in source/PriceRing.mc.
const PRICE_STOPS = [
    { price: 1, color: "#00C950" },
    { price: 7.5, color: "#9AE600" },
    { price: 15, color: "#FDC700" },
    { price: 27.5, color: "#FF6900" },
    { price: 40, color: "#FB2C36" },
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
.intro strong { color: var(--text); }
:focus-visible { outline: 2px solid var(--text); outline-offset: 3px; }
.small, .caption { color: var(--muted); font-size: 0.875rem; }
.caption { margin: 12px 0 0; text-align: center; }
.details { display: grid; gap: 40px 64px; margin-top: 24px; }
.details > * { min-width: 0; }
.reading { display: grid; gap: 24px 48px; margin-top: 24px; }
figure { margin: 0; }
svg { display: block; width: 100%; max-width: 560px; margin: 0 auto; }
.hero svg, #forecast svg { max-width: 290px; }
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
.scale { margin: 16px 8px; }
.scale .bar { height: 20px; border-radius: 3px; }
.scale .labels { position: relative; height: 24px; margin-top: 4px; font-size: 0.875rem; }
.scale .labels span { position: absolute; transform: translateX(-50%); }
.legend { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; list-style: none; }
.legend li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border-radius: 6px;
    background: var(--panel);
}
.symbols { margin: 20px 0; padding: 0; list-style: none; }
.symbols li { display: flex; align-items: center; gap: 16px; padding: 8px 0; border-top: 1px solid var(--line); line-height: 1.4; }
#forecast svg.symbol { flex: none; width: 56px; height: 56px; margin: 0; border-radius: 10px; background: #000; }
.watches { columns: 11em; column-gap: 24px; margin: 8px 0 16px; padding-left: 20px; font-size: 0.875rem; }
.swatch { flex: none; width: 16px; height: 16px; border-radius: 3px; }
.dot { display: inline-block; width: 12px; height: 12px; margin-right: 8px; border-radius: 50%; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 10px 12px 10px 0; border-top: 1px solid var(--line); text-align: left; vertical-align: top; }
thead th { border: 0; color: var(--muted); font-weight: 500; }
tbody th { font-weight: 600; white-space: nowrap; }
footer { margin-top: 72px; padding-top: 20px; border-top: 1px solid var(--line); color: var(--muted); font-size: 0.875rem; }
@media (min-width: 800px) {
    body { padding: 32px 40px 80px; }
    section, footer { margin-top: 96px; }
    .hero { grid-template: "title face" auto "about face" auto / 1.15fr 1fr; gap: 20px 56px; margin-top: 48px; }
    .hero h1 { grid-area: title; align-self: end; }
    .hero figure { grid-area: face; align-self: center; }
    .hero .about { grid-area: about; }
    .hero svg { max-width: 420px; }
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

const locked = (color: string) =>
    icon(
        `<g fill="${color}"><rect x="-7" y="0" width="14" height="10" rx="2"/><path d="M-4.5 1V-4a4.5 4.5 0 0 1 9 0V1" fill="none" stroke="${color}" stroke-width="2.4"/></g>`,
    );
const unlocked = (color: string) =>
    icon(
        `<g fill="${color}"><rect x="-10" y="0" width="13" height="10" rx="2"/><path d="M0 1V-4a4.3 4.3 0 0 1 8.6 0V1" fill="none" stroke="${color}" stroke-width="2.4"/></g>`,
    );
const refresh = (color: string) =>
    icon(
        `<path d="M6.1 3.5A7 7 0 1 1 4.5-5.4" fill="none" stroke="${color}" stroke-width="3"/><path d="M8-9L1-2L10-1z" fill="${color}"/>`,
    );
const LOCKED_COLOR = "#00C950";
const UNLOCKED_COLOR = "#F00";
const STALE_LOCK_COLOR = "#555";

// The forecast symbols, with the same shapes and colors as drawWeather in source/Icons.mc.
const cloud = (x: number, y: number) =>
    `<g transform="translate(${x} ${y})" fill="#B0B8C0"><circle cx="-8" r="6"/><circle cy="-4" r="8"/><circle cx="9" cy="1" r="5"/><path d="M-8-1H9V6H-8z"/></g>`;
const sun = (x: number, y: number, radius: number) => {
    const rays = [0, 45, 90, 135, 180, 225, 270, 315].map(
        (angle) =>
            `<path d="M${radius + 3} 0H${radius + 7}" transform="rotate(${angle})"/>`,
    );
    return `<g transform="translate(${x} ${y})" fill="#FFD230" stroke="#FFD230" stroke-width="3"><circle r="${radius}" stroke="none"/>${rays.join("")}</g>`;
};
const drop = (x: number, y: number) =>
    `<path d="M${x + 2} ${y - 4}L${x - 2} ${y + 5}" stroke="#51A2FF" stroke-width="3"/>`;
const flake = (x: number, y: number) =>
    `<circle cx="${x}" cy="${y}" r="2.5" fill="#FFF"/>`;

const SYMBOLS = [
    { shapes: sun(0, 0, 8), name: "Sunny", when: "Mostly clear." },
    {
        shapes: `${sun(5, -5, 6)}<circle cx="-2" cy="1" r="10"/>${cloud(-2, 6)}`,
        name: "Partly cloudy",
        when: "Clouds, but the sun is seen at times.",
    },
    {
        shapes: cloud(0, 3),
        name: "Overcast",
        when: "Overcast or foggy for more than half of the time.",
    },
    {
        shapes: cloud(0, -4) + drop(-8, 9) + drop(0, 9) + drop(8, 9),
        name: "Rain",
        when: "At least one hour of rain or drizzle.",
    },
    {
        shapes: cloud(0, -4) + flake(-8, 8) + flake(0, 13) + flake(8, 8),
        name: "Snow",
        when: "At least one hour of snow.",
    },
    {
        shapes: cloud(0, -4) + drop(-6, 9) + flake(3, 13) + flake(8, 7),
        name: "Rain and snow",
        when: "Both during the day.",
    },
    {
        shapes: `${cloud(0, -4)}<path d="M-1-4H9L6 3H11L-5 19L-3 11H-9z"/><path d="M1-1H6L3 6H7L-3 17L-1 9H-5z" fill="#FFD230"/>`,
        name: "Thunder",
        when: "At least one hour. Shown instead of rain and snow.",
    },
    {
        shapes: `${cloud(0, -4)}<g fill="#51A2FF"><circle cy="8" r="3.5"/><path d="M0 2L3.5 7H-3.5z"/></g><rect x="-13" y="14" width="27" height="3" rx="1" fill="#A2F4FD"/>`,
        name: "Freezing rain",
        when: "At least one hour. Shown instead of everything else.",
    },
];
const symbols = SYMBOLS.map(
    ({ shapes, name, when }) =>
        `<li><svg class="symbol" viewBox="-22 -22 44 44" aria-hidden="true">${shapes}</svg><span><strong>${name}</strong><br>${when}</span></li>`,
).join("");

// Place on the price scale, which goes from 1 to 40 cents.
const pricePosition = (price: number) =>
    `${(((price - 1) / 39) * 100).toFixed(1)}%`;
const priceGradient = PRICE_STOPS.map(
    ({ price, color }) => `${color} ${pricePosition(price)}`,
).join(", ");
const priceLabels = [1, 10, 20, 30, 40]
    .map(
        (price) => `<span style="left:${pricePosition(price)}">${price}</span>`,
    )
    .join("");

// Those in manifest.xml, except the vívoactive 5.
const WATCHES = [
    "Approach S50",
    "Approach S70 42mm",
    "Descent G2",
    "Descent Mk3 / Mk3i 43mm",
    "epix Pro (Gen 2) 42mm",
    "Forerunner 70",
    "Forerunner 165 / 165 Music",
    "Forerunner 170 / 170 Music",
    "Forerunner 570 42mm",
    "MARQ (Gen 2)",
    "MARQ (Gen 2) Aviator",
    "Venu 3S",
    "Venu 4 41mm",
    "vívoactive 6",
];
const watches = WATCHES.map((name) => `<li>${name}</li>`).join("");

const REPOSITORY = "https://github.com/esamattis/emface";
const README = `${REPOSITORY}#readme`;
const CAR_API = `${REPOSITORY}#car-api`;
const DEPLOY_GUIDE = `${REPOSITORY}/blob/main/.agents/skills/deploy-worker/SKILL.md`;

const HEADING =
    "Garmin watch face with electricity spot prices and live weather";
const TITLE = `emface – ${HEADING}`;
const DESCRIPTION =
    "Garmin watch face for Finland, made for the vívoactive 5 and supporting similar round watches. Shows the next 12 hours of electricity spot prices, weather from the nearest of about 180 FMI and 530 Digitraffic stations, and the forecast.";

/** @param origin The address of the Worker. Link previews need absolute URLs. */
const page = (origin: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:type" content="website">
<meta property="og:url" content="${origin}/">
<meta property="og:image" content="${origin}/face.png">
<style>${STYLE}</style>
</head>
<body>
<main>
<header>
<p class="name">emface</p>
<div class="hero">
<h1>${HEADING}</h1>
<figure>
${faceSvg()}
<figcaption class="caption">Made-up data showing all price colors.</figcaption>
</figure>
<div class="about">
<p class="intro">Works only in Finland. Shows the next 12 hours of electricity spot prices as a ring, temperature and wind gusts from the nearest weather station, and the forecast for today and tomorrow. Covers about 180 <strong>FMI</strong> and 530 <strong>Digitraffic</strong> stations. Can also show the battery and lock of your car.</p>
<p><a href="${REPOSITORY}">Open source</a>. You compile the watch face yourself and host its data service on your own Cloudflare account.</p>
<p id="watches"><strong>Supported watches:</strong> vívoactive&nbsp;5, which it is made for. These should work too, but have only been tried in a simulator:</p>
<ul class="watches">${watches}</ul>
<p class="small">Personal project, not made by Garmin.</p>
</div>
</div>
</header>

<section id="read">
<h2>How to read it</h2>
<div class="reading">
<figure>
${numberedFaceSvg()}
</figure>
<ol class="parts">
<li><strong>Price ring.</strong> Next 12 hours in 15-minute segments, placed like an analog clock. The <a href="#prices">color</a> goes from green for cheap to red for expensive.</li>
<li><strong>White arrow.</strong> Current 15 minutes. Future prices go clockwise from here.</li>
<li><strong>Car battery.</strong> The thin ring at the edge. A full battery goes all the way around, and it drains back towards 12 o’clock. Same colors as the watch battery. Only shown if you <a href="${CAR_API}">send it</a>.</li>
<li><strong>Car lock.</strong> ${locked(LOCKED_COLOR)} Green when locked, ${unlocked(UNLOCKED_COLOR)} bright red and open when not. ${locked(STALE_LOCK_COLOR)} ${unlocked(STALE_LOCK_COLOR)} Dark gray when the state is over 35 minutes old, so it may have changed. Only shown if you <a href="${CAR_API}">send the state of your car</a>.</li>
<li><strong>Current price.</strong> Rounded to a whole number in c/kWh (one decimal if negative), with a <a href="#status">status dot</a>.</li>
<li><strong>Date.</strong></li>
<li><strong>Bell.</strong> Shown when an alarm is set. Garmin does not tell watch faces the alarm time.</li>
<li><strong>Watch battery.</strong> The line under the time gets shorter from both ends as the battery drains. Green is 50% or more, yellow 20–50%, orange 10–20% and red under 10%.</li>
<li><strong>Weather source.</strong> ${CLOUD} Finnish Meteorological Institute (FMI), ${ROAD} Fintraffic / Digitraffic road weather.</li>
<li><strong>Weather station.</strong> Nearest station to <a href="#location">your location</a>. A road number, as in “Jyväskylä vt9”, tells which road a road weather station is on if its name is only a town. Long names are cut.</li>
<li><strong>Temperature.</strong> Latest measurement in °C, rounded to a whole number.</li>
<li><strong>Wind gust.</strong> Latest gust in m/s, rounded to a whole number. Left out if the station does not measure wind.</li>
<li><strong>Reading age.</strong> Minutes since the measurement, with a <a href="#status">status dot</a>, and <a href="#problems">the reason</a> if updates do not work. The measurement is hidden after two hours.</li>
<li><strong>Distance to the station.</strong> In whole kilometers, from where the watch was at the latest update. The reason is shown instead if updates do not work.</li>
</ol>
</div>
</section>

<section id="forecast">
<h2>Forecast</h2>
<div class="details">
<figure>
${forecastSvg()}
</figure>
<div>
<p>Touch and hold the upper half of the face to switch between the current weather and the forecast. The current weather comes back after a minute.</p>
<p>Each row has the weekday, the weather, and the lowest (blue) and highest temperature in °C. The first row is today and the second is tomorrow.</p>
<p>The weather and the temperatures cover the hours between 7:00 and 22:00, for today only those that are left. After 22:00, today’s row covers all of them again.</p>
<ul class="symbols">${symbols}</ul>
<p>The forecast is from the Finnish Meteorological Institute. The name is a place near you, often a district or a village. It can be a few kilometers off, because your location is rounded.</p>
</div>
</div>
</section>

<section>
<h2>Colors</h2>
<div class="details">
<div id="prices">
<h3>Prices</h3>
<p>Cents per kWh, including VAT. The color changes gradually with the price: fully green at 1 cent or less and fully red at 40 or more.</p>
<div class="scale">
<div class="bar" style="background:linear-gradient(to right, ${priceGradient})"></div>
<div class="labels">${priceLabels}</div>
</div>
<ul class="legend"><li>${swatch(PAST_PRICE_COLOR)}dimmed: past price</li><li>${swatch(NO_PRICE_COLOR)}not known</li></ul>
<p>Next-day prices are published around 14:00. When a future segment is not known yet, it shows the price from 12 hours earlier, dimmed.</p>
</div>
<div id="status">
<h3>Status dots</h3>
<table>
<thead><tr><th scope="col">Dot</th><th scope="col">Price</th><th scope="col">Station</th></tr></thead>
<tbody>
${statusRow(STATUS_COLORS.current, "Green", "Up to date", "Up to date")}
${statusRow(STATUS_COLORS.stale, "Yellow", "Tomorrow’s prices missing after 14:15", "Last update failed, or reading over 40 min old")}
${statusRow(STATUS_COLORS.missing, "Red", "No current price", "No recent reading")}
${statusRow(STATUS_COLORS.waiting, "Gray", "Not fetched yet", "Not fetched yet, or location unknown")}
</tbody>
</table>
<p id="problems">When the station’s dot is yellow or red because updates do not work, the reason is next to it:</p>
<ul>
<li><strong>no phone</strong>: the watch is not connected to the phone</li>
<li><strong>retrying</strong>: the phone was away during the last update but is connected again, so a new try comes within minutes</li>
<li><strong>no fetch</strong>: the watch has not tried to update for over 30 minutes</li>
<li><strong>no reply</strong>: the update started but never finished</li>
<li><strong>no data</strong>: the update worked, but there was no recent reading</li>
<li><strong>error</strong> and a number: the update failed with that Garmin or HTTP error code</li>
</ul>
</div>
</div>
</section>

<section>
<h2>How it works</h2>
<div class="details">
<div>
<h3>Updates</h3>
<p>The watch fetches data through Garmin Connect on your phone. Prices update daily at 14:15, or within about an hour of tomorrow’s prices being ready if they are late. Weather, the forecast and the car update about every 15 minutes. If the forecast cannot be fetched, the last one stays until its day is over.</p>
<p>To update sooner, touch and hold the lower half of the face. Garmin allows an update every 5 minutes, so you may see how long it takes until the next one, such as <strong>Fetch in 3 min</strong>, in place of the date.</p>
<p>A symbol next to the car lock shows the update you asked for: ${refresh("#FFF")} white while it waits for its turn, ${refresh(STATUS_COLORS.stale)} yellow while it is running, and ${refresh(STATUS_COLORS.current)} green for 15 seconds when it has worked. If it failed, it is ${refresh(STATUS_COLORS.missing)} red until a later update works.</p>
<p>In always-on mode, only the dimmed time is shown.</p>
</div>
<div id="location">
<h3>Location</h3>
<p>Watch faces cannot turn on GPS, so emface uses the last GPS fix or Garmin’s weather location. It is sent only to your own service, which does not store it. Fintraffic does not receive it, and FMI gets it only rounded to about 10 km for the forecast.</p>
<p>If there is no weather station within 100 km, the face says “No station within 100 km” in place of the weather. The forecast still works in the Nordic countries.</p>
</div>
</div>
</section>

<section id="install">
<h2>Get your own</h2>
<p>emface is open source and is not in the Garmin store. You compile it yourself, copy it to the watch over USB, and host the small service that fetches its data on your own Cloudflare account. The one at this address is private and only serves the author’s watch.</p>
<ul>
<li><a href="${README}">Source code and technical details</a></li>
<li><a href="${DEPLOY_GUIDE}">How to deploy the service to Cloudflare</a></li>
<li><a href="${CAR_API}">How to show the lock and battery of your car</a></li>
</ul>
</section>

<footer>
<p>Prices from <a href="https://porssisahko.net/">porssisahko.net</a>. Forecast and weather from the <a href="https://en.ilmatieteenlaitos.fi/open-data">Finnish Meteorological Institute</a>, and road weather from <a href="https://www.digitraffic.fi/en/">Fintraffic / digitraffic.fi</a>. All weather data is <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, and rounded or summarized for the watch.</p>
</footer>
</main>
</body>
</html>
`;

export function frontPage(origin: string): Response {
    return new Response(page(origin), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "public, max-age=300",
            "content-security-policy":
                "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
            "x-content-type-options": "nosniff",
        },
    });
}
