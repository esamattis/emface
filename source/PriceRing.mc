import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;

// Prices of the next 12 hours around the edge of the screen, placed like on an analog clock.
// Where a future price is not known, the price 12 hours earlier has the same place and is dimmed.
class PriceRing {
    private const SEGMENTS = 48;
    private const WIDTH = 20;
    private const GAP_DEGREES = 1.2;
    static const NO_PRICE = 0x333333;

    private var _segments as Array<Array<Graphics.Point2D> > = [];
    // Arrowheads inside the ring that point at the segments.
    private var _markers as Array<Array<Graphics.Point2D> > = [];

    function initialize(dc as Dc) {
        var center = dc.getWidth() / 2.0;
        var outer = center - 2;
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
                point(center, inner - 3, middle), point(center, inner - 21, middle + 3.4),
                point(center, inner - 16, middle), point(center, inner - 21, middle - 3.4)
            ]);
        }
    }

    // Clockwise angle from 12 o'clock.
    private function point(center as Float, radius as Numeric, degrees as Numeric) as Graphics.Point2D {
        var angle = Math.toRadians(degrees);
        return [center + radius * Math.sin(angle), center - radius * Math.cos(angle)];
    }

    // Same bands as PRICE_BANDS in emdash (price-bar-chart.tsx), in c/kWh with VAT.
    static function color(price as Numeric?) as Number {
        if (price == null) {
            return NO_PRICE;
        } else if (price < 5) {
            return 0x00C950; // green-500
        } else if (price < 10) {
            return 0x9AE600; // lime-400
        } else if (price < 20) {
            return 0xFDC700; // yellow-400
        } else if (price < 35) {
            return 0xFF6900; // orange-500
        }
        return 0xFB2C36; // red-500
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
