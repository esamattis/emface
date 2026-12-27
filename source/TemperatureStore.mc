import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Time;

// The latest temperature of the nearest weather station. Used only by the foreground process.
class TemperatureStore {
    // Do not show older observations than this.
    private const MAX_AGE = 2 * 3600;

    private var _value as Numeric?;
    private var _time as Number = 0;
    private var _station as String = "";
    var lastAttempt as Number = 0;

    function initialize() {
        load();
        var attempt = Storage.getValue("temperatureAttempt");
        if (attempt instanceof Number) {
            lastAttempt = attempt;
        }
    }

    (:live)
    private function load() as Void {
        use(Storage.getValue("temperature"));
    }

    (:demo)
    private function load() as Void {
        use({
            "temperature" => -12.3,
            "time" => Time.now().value() - 7 * 60,
            "station" => "Savonlinna Punkaharju Laukansaari"
        });
    }

    private function use(data as Object?) as Boolean {
        if (!isValid(data)) {
            return false;
        }
        _value = (data as Dictionary)["temperature"] as Numeric;
        _time = (data as Dictionary)["time"] as Number;
        var station = (data as Dictionary)["station"] as Object?;
        _station = station instanceof String ? station : "";
        return true;
    }

    static function isValid(data as Object?) as Boolean {
        if (!(data instanceof Dictionary)) {
            return false;
        }
        var value = data["temperature"] as Object?;
        var time = data["time"] as Object?;
        return time instanceof Number
            && (value instanceof Number || value instanceof Float || value instanceof Double);
    }

    // Null if not known or too old.
    function get() as Numeric? {
        return Time.now().value() - _time <= MAX_AGE ? _value : null;
    }

    function station() as String {
        return _station;
    }

    // Age of the observation in minutes.
    function age() as Number {
        var age = (Time.now().value() - _time) / 60;
        // The clocks of the watch and the station may differ a little.
        return age > 0 ? age : 0;
    }

    // data is null if the fetch failed. The old temperature stays in use then.
    function onFetched(data as Object?, now as Number) as Void {
        lastAttempt = now;
        Storage.setValue("temperatureAttempt", now);
        if (use(data)) {
            Storage.setValue("temperature", data as Dictionary<Storage.KeyType, Storage.ValueType>);
        }
    }
}
