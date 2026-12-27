import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.WatchUi;

class EmfaceView extends WatchUi.WatchFace {
    // Fits between the price ring and its marker at the height of the station name.
    private const STATION_WIDTH = 270;

    private var _lowPower as Boolean = false;
    private var _fetcher as Fetcher;
    private var _ring as PriceRing?;

    function initialize(fetcher as Fetcher) {
        WatchFace.initialize();
        _fetcher = fetcher;
    }

    function onLayout(dc as Dc) as Void {
        _ring = new PriceRing(dc);
    }

    // Called every second while the watch is active, once a minute in low power mode.
    function onUpdate(dc as Dc) as Void {
        var clock = System.getClockTime();
        var time = Lang.format("$1$:$2$", [clock.hour.format("%02d"), clock.min.format("%02d")]);
        var x = dc.getWidth() / 2;
        var y = dc.getHeight() / 2;
        var center = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;

        _fetcher.update();

        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();

        if (_lowPower) {
            // AMOLED always-on: keep few pixels lit and move them every minute to avoid burn-in.
            dc.setColor(Graphics.COLOR_DK_GRAY, Graphics.COLOR_TRANSPARENT);
            dc.drawText(x, y + (clock.min % 5 - 2) * 12, Graphics.FONT_LARGE, time, center);
            return;
        }

        dc.setAntiAlias(true);
        if (_ring != null) {
            _ring.draw(dc, _fetcher.prices);
        }
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y - 35, Graphics.FONT_NUMBER_HOT, time, center);
        drawPrice(dc, x, y);
        drawDate(dc, x, y);
        drawTemperature(dc, x, y);
    }

    // Current price in c/kWh, in the same color as on the ring.
    private function drawPrice(dc as Dc, x as Number, y as Number) as Void {
        var price = _fetcher.prices.current();
        var text = price != null ? price.format("%.1f") + " c/kWh" : "";
        drawWithStatus(dc, x, y - 128, text, PriceRing.color(price), _fetcher.prices.status());
    }

    // Text with a dot that tells the state of the data, centered together.
    private function drawWithStatus(dc as Dc, x as Number, y as Number, text as String, color as Number,
            status as FetchStatus.Status) as Void {
        var radius = 5;
        var gap = text.length() > 0 ? 9 : 0;
        var width = 2 * radius + gap + dc.getTextWidthInPixels(text, Graphics.FONT_XTINY);
        var start = x - width / 2;

        dc.setColor(FetchStatus.color(status), Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(start + radius, y + 1, radius);
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(start + 2 * radius + gap, y, Graphics.FONT_XTINY, text,
            Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // "Sun 27 Dec", in the language of the watch.
    private function drawDate(dc as Dc, x as Number, y as Number) as Void {
        var date = Gregorian.info(Time.now(), Time.FORMAT_MEDIUM);
        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y - 96, Graphics.FONT_XTINY, Lang.format("$1$ $2$ $3$", [date.day_of_week, date.day, date.month]),
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // Station name, temperature with the gust, and the age of the observation below each other.
    private function drawTemperature(dc as Dc, x as Number, y as Number) as Void {
        var store = _fetcher.temperature;
        var temperature = store.get();
        var ageText = temperature != null ? store.age() + " min" : "";
        drawWithStatus(dc, x, y + 114, ageText, Graphics.COLOR_LT_GRAY, store.status());
        if (temperature == null) {
            return;
        }
        var center = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        var station = cut(dc, store.station(), Graphics.FONT_XTINY, STATION_WIDTH);

        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y + 33, Graphics.FONT_XTINY, station, center);
        drawReadings(dc, x, y + 74, temperature.format("%.1f") + "°", store.gust());
    }

    // The temperature and the gust side by side, centered together.
    private function drawReadings(dc as Dc, x as Number, y as Number, temperature as String, gust as Numeric?) as Void {
        var left = Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER;
        var gustText = gust != null ? gust.format("%.1f") + " m/s" : "";
        var gap = gust != null ? 14 : 0;
        var temperatureWidth = dc.getTextWidthInPixels(temperature, Graphics.FONT_MEDIUM);
        var gustWidth = dc.getTextWidthInPixels(gustText, Graphics.FONT_XTINY);
        var start = x - (temperatureWidth + gap + gustWidth) / 2;

        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(start, y, Graphics.FONT_MEDIUM, temperature, left);
        dc.drawText(start + temperatureWidth + gap, y, Graphics.FONT_XTINY, gustText, left);
    }

    // Drops characters from the end until the text fits.
    static function cut(dc as Dc, text as String, font as Graphics.FontType, width as Number) as String {
        while (text.length() > 1 && dc.getTextWidthInPixels(text, font) > width) {
            text = text.substring(0, text.length() - 1) as String;
        }
        return text;
    }

    function onEnterSleep() as Void {
        _lowPower = true;
        WatchUi.requestUpdate();
    }

    function onExitSleep() as Void {
        _lowPower = false;
        WatchUi.requestUpdate();
    }
}
