import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.WatchUi;

class EmfaceView extends WatchUi.WatchFace {
    // Fits between the price ring and its marker at the height of the station name, with the icon.
    private const STATION_WIDTH = 270;
    private const ICON_GAP = 8;
    private const MIN_COLOR = 0x8EC5FF;
    private const BATTERY_WIDTH = 200;
    private const BATTERY_HEIGHT = 4;
    static const BATTERY_MIN_WIDTH = 8;
    static const BATTERY_MIN_DEGREES = 3;
    // How long the forecast is shown, in seconds.
    static const FORECAST_TIME = 60;

    private var _lowPower as Boolean = false;
    private var _fetcher as Fetcher;
    private var _ring as PriceRing?;
    private var _smallFont as FontType = Graphics.FONT_XTINY;
    // When the forecast was opened. Null shows the current weather.
    private var _forecastOpened as Number?;

    function initialize(fetcher as Fetcher) {
        WatchFace.initialize();
        _fetcher = fetcher;
    }

    function onLayout(dc as Dc) as Void {
        _ring = new PriceRing(dc);
        _smallFont = WatchUi.loadResource(Rez.Fonts.Small) as FontType;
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
        dc.drawText(x, y - 21, Graphics.FONT_NUMBER_HOT, time, center);
        drawBattery(dc, x, y + 24, batteryLevel());
        drawCar(dc, x, y);
        drawRequest(dc, x, y);
        drawPrice(dc, x, y);
        var notice = _fetcher.notice(Time.now().value());
        if (notice != null) {
            drawNotice(dc, x, y, notice);
        } else {
            drawDate(dc, x, y);
        }
        if (isForecastOpen(_forecastOpened, Time.now().value())) {
            drawForecast(dc, x, y);
        } else {
            drawTemperature(dc, x, y);
        }
    }

    // Fetches as soon as the system allows.
    function requestFetch() as Void {
        _fetcher.request();
        WatchUi.requestUpdate();
    }

    // Switches between the current weather and the forecast.
    function toggleForecast() as Void {
        var now = Time.now().value();
        _forecastOpened = isForecastOpen(_forecastOpened, now) ? null : now;
        WatchUi.requestUpdate();
    }

    static function isForecastOpen(opened as Number?, now as Number) as Boolean {
        // The clock may be set back.
        return opened != null && now >= opened && now - opened < FORECAST_TIME;
    }

    // The lock at the top and the battery around the edge. Nothing if the car is not known.
    private function drawCar(dc as Dc, x as Number, y as Number) as Void {
        var isLocked = _fetcher.car.isLocked();
        if (isLocked != null) {
            Icons.drawLock(dc, x, y - 148, isLocked, _fetcher.car.isStale());
        }
        var battery = _fetcher.car.battery();
        if (battery != null) {
            drawBatteryRing(dc, x, y, battery);
        }
    }

    // Next to the lock, or in its place if the car is not known: white while a fetch that was requested by
    // hand waits for its turn, yellow while it runs, and then green for a moment, or red if it failed.
    private function drawRequest(dc as Dc, x as Number, y as Number) as Void {
        var status = _fetcher.requestStatus(Time.now().value());
        if (status != null) {
            dc.setColor(status == FetchStatus.WAITING ? Graphics.COLOR_WHITE : FetchStatus.color(status),
                Graphics.COLOR_TRANSPARENT);
            Icons.drawRefresh(dc, _fetcher.car.isLocked() != null ? x + 32 : x, y - 146);
        }
    }

    // Clockwise from 12 o'clock at the edge of the screen, outside the price ring.
    private function drawBatteryRing(dc as Dc, x as Number, y as Number, level as Float) as Void {
        var radius = x - 1 - BATTERY_HEIGHT / 2;
        var degrees = batteryDegrees(level);
        dc.setPenWidth(BATTERY_HEIGHT);
        dc.setColor(0x333333, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(x, y, radius);
        dc.setColor(batteryColor(level), Graphics.COLOR_TRANSPARENT);
        if (degrees == 360) {
            // An arc would start and end at the same angle.
            dc.drawCircle(x, y, radius);
        } else {
            // The angles of arcs start at 3 o'clock and grow counterclockwise.
            dc.drawArc(x, y, radius, Graphics.ARC_CLOCKWISE, 90, (450 - degrees) % 360);
        }
        dc.setPenWidth(1);
    }

    // A bit is left also when the battery is empty.
    static function batteryDegrees(level as Float) as Number {
        var degrees = Math.round(level * 3.6).toNumber();
        if (degrees > 360) {
            return 360;
        }
        return degrees < BATTERY_MIN_DEGREES ? BATTERY_MIN_DEGREES : degrees;
    }

    // The battery of the watch: a line under the time that shrinks towards its center as it drains.
    private function drawBattery(dc as Dc, x as Number, y as Number, level as Float) as Void {
        var width = batteryWidth(level, BATTERY_WIDTH);
        var radius = BATTERY_HEIGHT / 2;
        dc.setColor(0x333333, Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(x - BATTERY_WIDTH / 2, y, BATTERY_WIDTH, BATTERY_HEIGHT, radius);
        dc.setColor(batteryColor(level), Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(x - width / 2, y, width, BATTERY_HEIGHT, radius);
    }

    // Even, so that it stays symmetric. A few pixels are left also when the battery is empty.
    static function batteryWidth(level as Float, full as Number) as Number {
        var width = 2 * Math.round(full * level / 200).toNumber();
        return width < BATTERY_MIN_WIDTH ? BATTERY_MIN_WIDTH : width;
    }

    static function batteryColor(level as Float) as Number {
        if (level >= 50) {
            return 0x00C950;
        }
        if (level >= 20) {
            return 0xFDC700;
        }
        return level >= 10 ? 0xFF6900 : 0xFB2C36;
    }

    // Percent of the battery that is left.
    (:live)
    private function batteryLevel() as Float {
        return System.getSystemStats().battery;
    }

    (:demo)
    private function batteryLevel() as Float {
        return 70.0;
    }

    // Current price in c/kWh, in the same color as on the ring.
    private function drawPrice(dc as Dc, x as Number, y as Number) as Void {
        var price = _fetcher.prices.current();
        var text = price != null ? priceText(price) + " c/kWh" : "";
        drawWithStatus(dc, x, y - 119, text, PriceRing.color(price), Graphics.FONT_XTINY,
            _fetcher.prices.status());
    }

    // Rounded to the nearest integer, but negative prices keep a decimal.
    static function priceText(price as Numeric) as String {
        return price < 0 ? price.format("%.1f") : whole(price);
    }

    // Text with a dot that tells the state of the data, centered together.
    private function drawWithStatus(dc as Dc, x as Number, y as Number, text as String, color as Number,
            font as FontType, status as FetchStatus.Status) as Void {
        var radius = 5;
        var gap = text.length() > 0 ? 9 : 0;
        var width = 2 * radius + gap + dc.getTextWidthInPixels(text, font);
        var start = x - width / 2;

        dc.setColor(FetchStatus.color(status), Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(start + radius, y + 1, radius);
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(start + 2 * radius + gap, y, font, text,
            Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // Tells about a requested fetch in place of the date.
    private function drawNotice(dc as Dc, x as Number, y as Number, text as String) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y - 89, Graphics.FONT_XTINY, text,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // "Sun 27 Dec", in the language of the watch, and a bell if there are alarms. Watch faces can't
    // get the time of the alarm.
    private function drawDate(dc as Dc, x as Number, y as Number) as Void {
        var date = Gregorian.info(Time.now(), Time.FORMAT_MEDIUM);
        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        var text = Lang.format("$1$ $2$ $3$", [date.day_of_week, date.day, date.month]);
        var width = dc.getTextWidthInPixels(text, Graphics.FONT_XTINY);
        var hasAlarm = alarmCount() > 0;
        var start = x - (width + (hasAlarm ? ICON_GAP + Icons.SIZE : 0)) / 2;
        dc.drawText(start, y - 89, Graphics.FONT_XTINY, text, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
        if (hasAlarm) {
            Icons.drawBell(dc, start + width + ICON_GAP + Icons.SIZE / 2, y - 88);
        }
    }

    (:live)
    private function alarmCount() as Number {
        return System.getDeviceSettings().alarmCount;
    }

    (:demo)
    private function alarmCount() as Number {
        return 1;
    }

    // Source and station name, temperature with the gust, and the age of the observation below each other.
    // The distance to the station is after the age, or the reason if the fetches do not work. Both do not fit.
    private function drawTemperature(dc as Dc, x as Number, y as Number) as Void {
        var store = _fetcher.temperature;
        if (store.isOutOfRange()) {
            drawNoStation(dc, x, y);
            return;
        }
        var temperature = store.get();
        var ageText = temperature != null ? store.age() + " min" : "";
        var problem = store.problem(System.getDeviceSettings().phoneConnected);
        var distance = store.distance();
        if (problem != null) {
            ageText = ageText.length() > 0 ? ageText + ", " + problem : problem;
        } else if (temperature != null && distance != null) {
            ageText += ", " + distanceText(distance);
        }
        drawWithStatus(dc, x, y + 120, ageText, Graphics.COLOR_LT_GRAY, _smallFont, store.status());
        if (temperature == null) {
            return;
        }
        drawStation(dc, x, y + 45, store.station(), store.source());
        drawReadings(dc, x, y + 82, whole(temperature) + "°", store.gust());
    }

    // Whole kilometers.
    static function distanceText(distance as Numeric) as String {
        return distance < 1 ? "<1 km" : whole(distance) + " km";
    }

    // Without a status dot, because nothing is wrong. The distance is MAX_DISTANCE_KM of the Worker.
    private function drawNoStation(dc as Dc, x as Number, y as Number) as Void {
        var center = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y + 67, Graphics.FONT_XTINY, "No station", center);
        dc.drawText(x, y + 98, Graphics.FONT_XTINY, "within 100 km", center);
    }

    // Name of the municipality, and today and tomorrow below each other.
    private function drawForecast(dc as Dc, x as Number, y as Number) as Void {
        var today = _fetcher.forecast.get(0);
        var tomorrow = _fetcher.forecast.get(1);
        if (today == null && tomorrow == null) {
            dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
            dc.drawText(x, y + 81, Graphics.FONT_XTINY, "No forecast",
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
            return;
        }
        // The same for both days.
        var place = ForecastStore.place((today != null ? today : tomorrow) as Dictionary);
        if (place != null) {
            // Without the icon, because this is not a station.
            drawStation(dc, x, y + 45, place, null);
        }
        drawForecastDay(dc, x, y + 81, 0, today);
        drawForecastDay(dc, x, y + 118, 1, tomorrow);
    }

    // Weekday, icon, and the lowest and highest temperature in columns.
    private function drawForecastDay(dc as Dc, x as Number, y as Number, offset as Number,
            forecast as Dictionary?) as Void {
        if (forecast == null) {
            return;
        }
        var font = Graphics.FONT_XTINY;
        var right = Graphics.TEXT_JUSTIFY_RIGHT | Graphics.TEXT_JUSTIFY_VCENTER;
        var weekday = Gregorian.info(ForecastStore.noon(Time.today(), offset), Time.FORMAT_MEDIUM).day_of_week as String;

        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x - 103, y, font, weekday, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
        Icons.drawWeather(dc, x - 27, y, ForecastStore.icon(forecast));
        dc.setColor(MIN_COLOR, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x + 50, y, font, whole(forecast["min"] as Numeric) + "°", right);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x + 103, y, font, whole(forecast["max"] as Numeric) + "°", right);
    }

    // The icon of the source and the name of the station or municipality, centered together.
    private function drawStation(dc as Dc, x as Number, y as Number, name as String, source as String?) as Void {
        var iconWidth = source != null ? Icons.SIZE + ICON_GAP : 0;
        var station = cut(dc, name, Graphics.FONT_XTINY, STATION_WIDTH - iconWidth);
        var start = x - (iconWidth + dc.getTextWidthInPixels(station, Graphics.FONT_XTINY)) / 2;

        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(start + iconWidth, y, Graphics.FONT_XTINY, station,
            Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
        if (source != null) {
            Icons.drawSource(dc, start + Icons.SIZE / 2, y + 1, source);
        }
    }

    // Rounded to the nearest integer. Never "-0".
    static function whole(value as Numeric) as String {
        return Math.round(value).toNumber().toString();
    }

    // The temperature and the gust side by side, centered together.
    private function drawReadings(dc as Dc, x as Number, y as Number, temperature as String, gust as Numeric?) as Void {
        var left = Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER;
        var gustText = gust != null ? whole(gust) + " m/s" : "";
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
