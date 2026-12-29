// The screenshots on the front page. They are made with
// scripts/update-page-screenshot.mts, and the coordinates are those of the
// 390x390 screen in source/EmfaceView.mc.
const CENTER = 195;

/** The arrow moves a step every 15 minutes. It is always 13 in the screenshot. */
const SCREENSHOT_MINUTE = 46;

function currentArrow() {
    const slot = 4 + Math.floor(SCREENSHOT_MINUTE / 15);
    const angle = ((slot + 0.5) * 7.5 * Math.PI) / 180;
    return {
        x: Math.round(CENTER + 169 * Math.sin(angle)),
        y: Math.round(CENTER - 169 * Math.cos(angle)),
    };
}

interface Callout {
    side: "left" | "right";
    /** Where the line ends on the face. */
    x: number;
    y: number;
    /** Height of the number. */
    labelY: number;
}

const arrow = currentArrow();

// In the order of the explanations on the page.
const CALLOUTS: Callout[] = [
    { side: "right", x: 376, y: 165, labelY: 160 },
    { side: "right", x: arrow.x + 8, y: arrow.y - 2, labelY: 48 },
    { side: "right", x: 318, y: 342, labelY: 378 },
    { side: "left", x: 182, y: 49, labelY: 10 },
    { side: "right", x: 239, y: 45, labelY: 8 },
    { side: "left", x: 125, y: 77, labelY: 52 },
    { side: "left", x: 107, y: 107, labelY: 94 },
    { side: "right", x: 282, y: 109, labelY: 114 },
    { side: "left", x: 93, y: 221, labelY: 178 },
    { side: "left", x: 58, y: 241, labelY: 228 },
    { side: "right", x: 334, y: 241, labelY: 218 },
    { side: "left", x: 102, y: 279, labelY: 292 },
    { side: "right", x: 291, y: 279, labelY: 274 },
    { side: "left", x: 124, y: 317, labelY: 336 },
    { side: "right", x: 275, y: 317, labelY: 330 },
];

function callouts(): string {
    return CALLOUTS.map(({ side, x, y, labelY }, index) => {
        const labelX = side === "left" ? -38 : 428;
        return `<path d="M${labelX} ${labelY}L${x} ${y}" class="line"/>
<circle cx="${labelX}" cy="${labelY}" r="17" class="badge"/>
<text x="${labelX}" y="${labelY}" class="number">${index + 1}</text>`;
    }).join("\n");
}

/** The round screen in its case. All pictures are on the same page, so the clip path needs an id. */
function watch(clipId: string, image = "/face.png"): string {
    return `<clipPath id="${clipId}"><circle cx="${CENTER}" cy="${CENTER}" r="194"/></clipPath>
<circle cx="${CENTER}" cy="${CENTER}" r="203" fill="#000" stroke="#3f4650" stroke-width="4"/>
<image href="${image}" width="390" height="390" clip-path="url(#${clipId})"/>`;
}

export function faceSvg(): string {
    return `<svg viewBox="-12 -12 414 414" role="img" aria-label="The watch face: a ring of colored price segments around the time, date, electricity price and weather">
${watch("screen")}
</svg>`;
}

export function forecastSvg(): string {
    return `<svg viewBox="-12 -12 414 414" role="img" aria-label="The forecast on the watch face: weekday, weather icon, lowest and highest temperature for today and tomorrow">
${watch("forecast-screen", "/forecast.png")}
</svg>`;
}

export function numberedFaceSvg(): string {
    return `<svg viewBox="-60 -12 510 414" role="img" aria-label="Screenshot of the watch face with numbered parts">
${watch("numbered-screen")}
${callouts()}
</svg>`;
}
