import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Time;
import Toybox.Time.Gregorian;

// The forecast for today and tomorrow. Used only by the foreground process. Each day has "date",
// "weather" (the name of the icon), "min" and "max". Some also have "symbol", a more exact icon, and
// "place", the name of the municipality that the forecast is for.
class ForecastStore {
    private var _days as Array = [];

    function initialize() {
        load();
    }

    (:live)
    private function load() as Void {
        use(Storage.getValue("forecast"));
    }

    (:demo)
    private function load() as Void {
        use([
            { "date" => dateText(noon(Time.today(), 0)), "weather" => "snow", "min" => -15.2, "max" => -8.4,
                "place" => "Helsinki" },
            { "date" => dateText(noon(Time.today(), 1)), "weather" => "cloud", "symbol" => "overcast",
                "min" => -11.3, "max" => -3.8 }
        ]);
    }

    private function use(data as Object?) as Boolean {
        if (!isValid(data)) {
            return false;
        }
        _days = data as Array;
        return true;
    }

    static function isValid(data as Object?) as Boolean {
        if (!(data instanceof Array) || data.size() == 0) {
            return false;
        }
        for (var i = 0; i < data.size(); i++) {
            var day = data[i] as Object?;
            if (!(day instanceof Dictionary)
                || !(day["date"] instanceof String)
                || !(day["weather"] instanceof String)
                || !TemperatureStore.isNumeric(day["min"] as Object?)
                || !TemperatureStore.isNumeric(day["max"] as Object?)) {
                return false;
            }
        }
        return true;
    }

    // Noon, so that the date is right also when the clocks change at night.
    static function noon(midnight as Time.Moment, days as Number) as Time.Moment {
        return midnight.add(new Time.Duration(days * 86400 + 12 * 3600));
    }

    // "2026-12-27"
    static function dateText(moment as Time.Moment) as String {
        var date = Gregorian.info(moment, Time.FORMAT_SHORT);
        return Lang.format("$1$-$2$-$3$", [date.year, (date.month as Number).format("%02d"), date.day.format("%02d")]);
    }

    static function find(days as Array, date as String) as Dictionary? {
        for (var i = 0; i < days.size(); i++) {
            var day = days[i] as Dictionary;
            if (date.equals(day["date"] as String)) {
                return day;
            }
        }
        return null;
    }

    // The name of the icon. "symbol" is missing if there is nothing to add to "weather", or if the
    // forecast was cached by an older version. A newer Worker may also send names that are not known here.
    static function icon(day as Dictionary) as String {
        var symbol = day["symbol"] as Object?;
        return symbol instanceof String && Icons.isSymbol(symbol) ? symbol : day["weather"] as String;
    }

    // Null if the forecast was cached by an older version.
    static function place(day as Dictionary) as String? {
        var place = day["place"] as Object?;
        return place instanceof String ? place : null;
    }

    // The forecast for today (0) or tomorrow (1), or null if it is not known.
    function get(offset as Number) as Dictionary? {
        return find(_days, dateText(noon(Time.today(), offset)));
    }

    // data is null if the fetch failed. The old forecast stays in use then.
    function onFetched(data as Object?) as Void {
        if (use(data)) {
            Storage.setValue("forecast", data as Array<Storage.ValueType>);
        }
    }
}
