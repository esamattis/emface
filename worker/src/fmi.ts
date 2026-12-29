export interface Reading {
    value: number;
    /** Unix seconds */
    time: number;
}

const XML_ENTITIES: Record<string, string> = {
    "&amp;": "&",
    "&apos;": "'",
    "&quot;": '"',
    "&lt;": "<",
    "&gt;": ">",
};

/** Name of the place that a forecast is for, such as a district or a village. */
export function parseFmiPlace(xml: string): string | undefined {
    return /locationcode\/name">([^<]+)</
        .exec(xml)?.[1]
        ?.replace(/&\w+;/g, (entity) => XML_ENTITIES[entity] ?? entity)
        .trim();
}

/** Valid values of a parameter in a "timevaluepair" response of FMI. */
export function parseFmiSeries(xml: string, parameter: string): Reading[] {
    // The id is like "obs-obs-1-1-t2m" in observations and "mts-1-1-Temperature" in forecasts.
    const [, series = ""] = xml.split(
        new RegExp(
            `MeasurementTimeseries gml:id="[a-z-]+-1-1-${parameter}"`,
            "u",
        ),
    );
    const [points = ""] = series.split("</wml2:MeasurementTimeseries>");
    const matches = points.matchAll(
        /<wml2:time>([^<]+)<\/wml2:time>\s*<wml2:value>([^<]+)<\/wml2:value>/g,
    );
    return (
        [...matches]
            .map(([, time = "", value = ""]) => ({
                value: Number(value),
                time: Date.parse(time) / 1000,
            }))
            // Missing values are "NaN".
            .filter(
                ({ value, time }) =>
                    Number.isFinite(value) && Number.isFinite(time),
            )
    );
}
