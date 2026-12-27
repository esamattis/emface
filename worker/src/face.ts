// The numbered screenshot on the front page. public/face.png is made with
// scripts/update-page-screenshot.sh, and its coordinates are those of the
// 390x390 screen in source/EmfaceView.mc.
const CENTER = 195;

/** The arrow moves a step every 15 minutes. It is always 13 in the screenshot. */
const SCREENSHOT_MINUTE = 23;

function currentArrow() {
    const slot = 4 + Math.floor(SCREENSHOT_MINUTE / 15);
    const angle = ((slot + 0.5) * 7.5 * Math.PI) / 180;
    return {
        x: Math.round(CENTER + 161 * Math.sin(angle)),
        y: Math.round(CENTER - 161 * Math.cos(angle)),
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
    { side: "left", x: 125, y: 68, labelY: 48 },
    { side: "left", x: 107, y: 100, labelY: 118 },
    { side: "right", x: 282, y: 100, labelY: 104 },
    { side: "left", x: 62, y: 229, labelY: 218 },
    { side: "right", x: 332, y: 229, labelY: 218 },
    { side: "left", x: 102, y: 271, labelY: 288 },
    { side: "right", x: 291, y: 271, labelY: 274 },
    { side: "right", x: 252, y: 311, labelY: 330 },
];

function callouts(): string {
    return CALLOUTS.map(({ side, x, y, labelY }, index) => {
        const labelX = side === "left" ? -38 : 428;
        return `<path d="M${labelX} ${labelY}L${x} ${y}" class="line"/>
<circle cx="${labelX}" cy="${labelY}" r="17" class="badge"/>
<text x="${labelX}" y="${labelY}" class="number">${index + 1}</text>`;
    }).join("\n");
}

export function faceSvg(): string {
    return `<svg viewBox="-60 -12 510 414" role="img" aria-label="Screenshot of the watch face with numbered parts">
<clipPath id="screen"><circle cx="${CENTER}" cy="${CENTER}" r="194"/></clipPath>
<circle cx="${CENTER}" cy="${CENTER}" r="203" fill="#000" stroke="#3f4650" stroke-width="4"/>
<image href="/face.png" width="390" height="390" clip-path="url(#screen)"/>
${callouts()}
</svg>`;
}
