import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;

// Prices of the next 12 hours inside the battery ring of the car, placed like on an analog clock.
// Where a future price is not known, the price 12 hours earlier has the same place and is dimmed.
class PriceRing {
    private const SEGMENTS = 48;
    private const WIDTH = 8;
    // From the edge of the screen. Leaves room for the battery ring of the car.
    private const MARGIN = 7;
    private const GAP_DEGREES = 1.2;
    static const NO_PRICE = 0x333333;
    // Prices in c/kWh with VAT and their colors. The ends are used for all prices beyond them.
    // The prices are floats, so that whole prices are not divided as integers.
    private static const STOPS = [
        [1.0, 0x00C950], // green
        [7.5, 0x9AE600], // lime
        [15.0, 0xFDC700], // yellow
        [27.5, 0xFF6900], // orange
        [40.0, 0xFB2C36] // red
    ] as Array<Array<Numeric> >;

    private var _segments as Array<Array<Graphics.Point2D> > = [];
    // Arrowheads inside the ring that point at the segments.
    private var _markers as Array<Array<Graphics.Point2D> > = [];

    function initialize(dc as Dc) {
        // The middle of the pixel that is the center of the battery ring, so that the gap between them is even.
        var center = dc.getWidth() / 2 + 0.5;
        var outer = center - MARGIN;
        var inner = outer - WIDTH;
        var step = 360.0 / SEGMENTS;
        for (var i = 0; i < SEGMENTS; i++) {
            var from = i * step + GAP_DEGREES / 2;
            var to = (i + 1) * step - GAP_DEGREES / 2;
            var middle = (i + 0.5) * step;
            _segments.add([
                point(center, outer, from), point(center, outer, middle), point(center, outer, to),
                point(center, inner, to), point(center, inner, from)
            ]);
            _markers.add([
                point(center, inner - 2, middle), point(center, inner - 20, middle + 3.4),
                point(center, inner - 15, middle), point(center, inner - 20, middle - 3.4)
            ]);
        }
    }

    // Clockwise angle from 12 o'clock.
    private function point(center as Float, radius as Numeric, degrees as Numeric) as Graphics.Point2D {
        var angle = Math.toRadians(degrees);
        return [center + radius * Math.sin(angle), center - radius * Math.cos(angle)];
    }

    // The colors between the stops are blended.
    static function color(price as Numeric?) as Number {
        if (price == null) {
            return NO_PRICE;
        }
        var previous = STOPS[0];
        for (var i = 0; i < STOPS.size(); i++) {
            var next = STOPS[i];
            if (price <= next[0]) {
                return i == 0 ? next[1] as Number
                    : blend(previous[1] as Number, next[1] as Number, (price - previous[0]) / (next[0] - previous[0]));
            }
            previous = next;
        }
        return previous[1] as Number;
    }

    // From the first color at 0 to the second at 1.
    private static function blend(from as Number, to as Number, amount as Numeric) as Number {
        var result = 0;
        for (var shift = 16; shift >= 0; shift -= 8) {
            var start = from >> shift & 0xFF;
            var end = to >> shift & 0xFF;
            result |= (start + (end - start) * amount + 0.5).toNumber() << shift;
        }
        return result;
    }

    static function segmentColor(future as Numeric?, past as Numeric?) as Number {
        if (future == null && past != null) {
            return dim(color(past));
        }
        return color(future);
    }

    // A third of the brightness.
    static function dim(color as Number) as Number {
        var red = (color >> 16 & 0xFF) / 3;
        var green = (color >> 8 & 0xFF) / 3;
        var blue = (color & 0xFF) / 3;
        return red << 16 | green << 8 | blue;
    }

    // Position on the dial: 0 starts at 12 o'clock, 12 at 3 o'clock.
    static function position(slot as Number, offset as Number) as Number {
        return (slot + offset / PriceData.SLOT_SECONDS) % 48;
    }

    function draw(dc as Dc, prices as PriceStore) as Void {
        var offset = System.getClockTime().timeZoneOffset;
        var current = Time.now().value() / PriceData.SLOT_SECONDS;
        for (var i = 0; i < SEGMENTS; i++) {
            var slot = current + i;
            dc.setColor(segmentColor(prices.get(slot), prices.get(slot - SEGMENTS)), Graphics.COLOR_TRANSPARENT);
            dc.fillPolygon(_segments[position(current + i, offset)]);
        }
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.fillPolygon(_markers[position(current, offset)]);
    }
}
