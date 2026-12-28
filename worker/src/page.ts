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
.swatch { flex: none; width: 16px; height: 16px; border-radius: 3px; }
.dot { display: inline-block; width: 12px; height: 12px; margin-right: 8px; border-radius: 50%; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 10px 12px 10px 0; border-top: 1px solid var(--line); text-align: left; vertical-align: top; }
thead th { border: 0; color: var(--muted); font-weight: 500; }
tbody th { font-weight: 600; white-space: nowrap; }
pre { overflow-x: auto; margin: 16px 0; padding: 16px; border-radius: 6px; background: var(--panel); font-size: 0.8125rem; line-height: 1.5; }
code { font-family: ui-monospace, monospace; }
#car h3:not(:first-child) { margin-top: 24px; }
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

const LOCKED = icon(
    '<g fill="#AAA"><rect x="-7" y="0" width="14" height="10" rx="2"/><path d="M-4.5 1V-4a4.5 4.5 0 0 1 9 0V1" fill="none" stroke="#AAA" stroke-width="2.4"/></g>',
);
const UNLOCKED = icon(
    '<g fill="#F00"><rect x="-10" y="0" width="13" height="10" rx="2"/><path d="M0 1V-4a4.3 4.3 0 0 1 8.6 0V1" fill="none" stroke="#F00" stroke-width="2.4"/></g>',
);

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

const REPOSITORY = "https://github.com/esamattis/emface";
const DEPLOY_GUIDE = `${REPOSITORY}/blob/main/.agents/skills/deploy-worker/SKILL.md`;

const CURL_EXAMPLE = `curl https://emface.your-subdomain.workers.dev/car \\
    -H "Authorization: Bearer $CAR_TOKEN" \\
    --json '{"battery": 72, "locked": true}'`;

const HOME_ASSISTANT_EXAMPLE = `rest_command:
  emface_car:
    url: https://emface.your-subdomain.workers.dev/car
    method: post
    headers:
      authorization: !secret emface_car_authorization
    content_type: application/json
    payload: >-
      {{ {"battery": states("sensor.car_battery") | float,
          "locked": is_state("lock.car", "locked")} | to_json }}

automation:
  - alias: Send the car to emface
    triggers:
      - trigger: state
        entity_id: [sensor.car_battery, lock.car]
        to:
      - trigger: time_pattern
        minutes: /15
    conditions:
      - "{{ is_number(states('sensor.car_battery')) }}"
      - "{{ states('lock.car') not in ['unavailable', 'unknown'] }}"
    actions:
      - action: rest_command.emface_car`;

const TITLE = "emface – Garmin watch face for Finland";
const DESCRIPTION =
    "Garmin vívoactive 5 watch face for Finland. Shows the next 12 hours of electricity spot prices, weather from the nearest of about 180 FMI and 530 Digitraffic stations, and the forecast.";

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<meta property="og:title" content="${TITLE}">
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
<h1>Garmin vívoactive&nbsp;5 watch face for Finland</h1>
<figure>
${faceSvg()}
<figcaption class="caption">Made-up data showing all price colors.</figcaption>
</figure>
<div class="about">
<p class="intro">Shows the next 12 hours of electricity spot prices as a ring, temperature and wind gusts from the nearest weather station, and the forecast for today and tomorrow. Covers about 180 <strong>FMI</strong> and 530 <strong>Digitraffic</strong> stations.</p>
<p><a href="${REPOSITORY}">Open source</a>. You compile the watch face yourself and host its data service on your own Cloudflare account. <a href="#install">How to get it</a></p>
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
<li><strong>Car lock.</strong> ${LOCKED} Gray when locked, ${UNLOCKED} bright red and open when not. Only shown if you <a href="#car">send the state of your car</a>.</li>
<li><strong>Current price.</strong> Rounded to a whole number in c/kWh (one decimal if negative), with a <a href="#status">status dot</a>.</li>
<li><strong>Date.</strong></li>
<li><strong>Bell.</strong> Shown when an alarm is set. Garmin does not tell watch faces the alarm time.</li>
<li><strong>Car battery.</strong> Works like the line of the watch battery. Only shown if you <a href="#car">send it</a>.</li>
<li><strong>Watch battery.</strong> The line under the time gets shorter from both ends as the battery drains. Green is 50% or more, yellow 20–50%, orange 10–20% and red under 10%.</li>
<li><strong>Weather source.</strong> ${CLOUD} Finnish Meteorological Institute (FMI), ${ROAD} Fintraffic / Digitraffic road weather.</li>
<li><strong>Weather station.</strong> Nearest station to <a href="#location">your location</a>. Long names are cut.</li>
<li><strong>Temperature.</strong> Latest measurement in °C, rounded to a whole number.</li>
<li><strong>Wind gust.</strong> Latest gust in m/s, rounded to a whole number. Left out if the station does not measure wind.</li>
<li><strong>Reading age.</strong> Minutes since the measurement, with a <a href="#status">status dot</a>, and <a href="#problems">the reason</a> if updates do not work. The measurement is hidden after two hours.</li>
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
<p>Touch and hold the lower half of the face to switch between the current weather and the forecast. The current weather comes back after a minute.</p>
<p>Each row has the weekday, the weather, and the lowest (blue) and highest temperature in °C. The first row is today and the second is tomorrow.</p>
<p>The weather and the temperatures cover the hours between 7:00 and 22:00, for today only those that are left. After 22:00, today’s row covers all of them again.</p>
<ul class="symbols">${symbols}</ul>
<p>The name is the nearest weather station, but the forecast is from Open-Meteo.</p>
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
<p>The watch fetches data through Garmin Connect on your phone. Prices update daily at 14:15, and retry until tomorrow’s prices are ready (after 5 minutes at first, later once an hour). Weather and the forecast update together, at most every 15 minutes. If the watch skips an update, the face schedules it again after 5 minutes. If the forecast cannot be fetched, the last one stays until its day is over. The car comes with every update.</p>
<p>In always-on mode, only the dimmed time is shown.</p>
</div>
<div id="location">
<h3>Location</h3>
<p>Watch faces cannot turn on GPS, so emface uses the last GPS fix or Garmin’s weather location. Coordinates are rounded to about 1 km before leaving the watch.</p>
<p>This service checks up to eight of the nearest FMI and Fintraffic stations within 100 km. It returns the closest reading from the past 40 minutes, or if there is none, the closest from the past hour. If there is no station in that range, the face says “No station within 100 km” in place of the weather, and the forecast still works. Your location is not stored, and FMI and Fintraffic do not receive it.</p>
<p>For the forecast, Open-Meteo gets the location rounded to about 10 km.</p>
</div>
</div>
</section>

<section id="install">
<h2>Get your own</h2>
<div class="details">
<div>
<h3>Watch face</h3>
<p>emface is open source and is not in the Garmin store. You <a href="${REPOSITORY}">compile it from the source code</a> and copy it to the watch over USB. The address of your own service and its token are compiled into the face, so do not share your build.</p>
</div>
<div>
<h3>Data service</h3>
<p>The watch gets its data from a small Cloudflare Worker, which you host on your own account. The one at this address is private and only serves the author’s watch.</p>
<p><a href="${DEPLOY_GUIDE}">How to deploy the Worker to Cloudflare</a>. The guide is also a skill for coding agents, so you can ask one to do it.</p>
</div>
</div>
</section>

<section id="car">
<h2>Car API</h2>
<div class="details">
<div>
<p>One request updates both the lock and the battery of the car. Send it from your own system, such as Home Assistant. It works with any car. Replace the address with that of <a href="#install">your own Worker</a>.</p>
<pre tabindex="0"><code>${CURL_EXAMPLE}</code></pre>
<table>
<tbody>
<tr><th scope="row">battery</th><td>Percent, a number from 0 to 100</td></tr>
<tr><th scope="row">locked</th><td><code>true</code> or <code>false</code></td></tr>
</tbody>
</table>
<p>Both are required. The response is 204 when saved, 400 if the data is not valid and 401 if the token is wrong.</p>
<p>Only the latest update is kept, and it is deleted after two hours. Send it when something changes, and also at least once an hour. Without updates the watch hides the lock and the battery.</p>
<p>The watch gets updates about every 15 minutes, so the lock may have changed after that.</p>
<h3>Access</h3>
<p>Everything except the front page of the Worker needs a token. The watch and the car have separate tokens, and the Worker stores only their checksums.</p>
</div>
<div>
<h3>Home Assistant</h3>
<p>Change the names of the sensor and the lock. In <code>secrets.yaml</code>, set <code>emface_car_authorization</code> to <code>Bearer</code>, a space and the token.</p>
<pre tabindex="0"><code>${HOME_ASSISTANT_EXAMPLE}</code></pre>
</div>
</div>
</section>

<footer>
<p>Prices from <a href="https://porssisahko.net/">porssisahko.net</a>. Weather from <a href="https://en.ilmatieteenlaitos.fi/open-data">Finnish Meteorological Institute</a> and <a href="https://www.digitraffic.fi/en/">Fintraffic / digitraffic.fi</a>. Forecast from <a href="https://open-meteo.com/">Open-Meteo</a>. All weather data is <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, and rounded or summarized for the watch.</p>
</footer>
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
