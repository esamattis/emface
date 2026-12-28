import Toybox.Application.Storage;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.Time;

// The latest temperature and gust of the nearest weather station. Used only by the foreground process.
class TemperatureStore {
    // Do not show older observations than this.
    private const MAX_AGE = 2 * 3600;
    // Stations report every 10 minutes and the watch fetches every 15 minutes, so an older
    // observation means that something is late.
    private const LATE_MINUTES = 40;

    private var _value as Numeric?;
    private var _time as Number = 0;
    private var _station as String = "";
    private var _gust as Numeric?;
    private var _distance as Numeric?;
    private var _source as String?;
    // When the Worker last told that there is no station nearby. Zero if there is one.
    private var _noStationTime as Number = 0;
    private var _hasFailed as Boolean = false;
    // Response code of the latest fetch. Null if it was made by an older version.
    private var _code as Number?;
    var lastAttempt as Number = 0;

    function initialize() {
        load();
        var attempt = Storage.getValue("temperatureAttempt");
        if (attempt instanceof Number) {
            lastAttempt = attempt;
        }
        var hasFailed = Storage.getValue("temperatureFailed");
        _hasFailed = hasFailed instanceof Boolean && hasFailed;
        var code = Storage.getValue("temperatureCode");
        _code = code instanceof Number ? code : null;
    }

    (:live)
    private function load() as Void {
        use(Storage.getValue("temperature"));
        var noStationTime = Storage.getValue("noStationTime");
        if (noStationTime instanceof Number) {
            _noStationTime = noStationTime;
        }
    }

    (:demo)
    private function load() as Void {
        use({
            "temperature" => -12.3,
            "time" => Time.now().value() - 55 * 60,
            "gust" => 12.4,
            "distance" => 3.2,
            "station" => "Helsinki Kaisaniemi",
            "source" => "fmi"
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
        // Not all stations measure wind.
        var gust = (data as Dictionary)["gust"] as Object?;
        _gust = isNumeric(gust) ? gust as Numeric : null;
        // These are missing from data that was cached by an older version.
        var distance = (data as Dictionary)["distance"] as Object?;
        _distance = isNumeric(distance) ? distance as Numeric : null;
        var source = (data as Dictionary)["source"] as Object?;
        _source = source instanceof String ? source : null;
        return true;
    }

    static function isValid(data as Object?) as Boolean {
        if (!(data instanceof Dictionary)) {
            return false;
        }
        var value = data["temperature"] as Object?;
        var time = data["time"] as Object?;
        return time instanceof Number
            && isNumeric(value);
    }

    static function isNumeric(value as Object?) as Boolean {
        return value instanceof Number || value instanceof Float || value instanceof Double;
    }

    // m/s, or null if the station does not measure it.
    function gust() as Numeric? {
        return _gust;
    }

    // Kilometers to the station when the temperature was fetched, or null if not known.
    function distance() as Numeric? {
        return _distance;
    }

    // "fmi", "road" (Digitraffic), or null if not known.
    function source() as String? {
        return _source;
    }

    // There is no station near the watch. Not trusted for long if the fetches fail after that.
    function isOutOfRange() as Boolean {
        return Time.now().value() - _noStationTime <= MAX_AGE;
    }

    // Null if not known or too old, or if the watch has moved away from the stations.
    function get() as Numeric? {
        if (isOutOfRange()) {
            return null;
        }
        return Time.now().value() - _time <= MAX_AGE ? _value : null;
    }

    function status() as FetchStatus.Status {
        return FetchStatus.resolve(get() != null, !_hasFailed && age() <= LATE_MINUTES, lastAttempt > 0);
    }

    // The latest fetch failed because the phone was away.
    function wasPhoneAway() as Boolean {
        return _hasFailed && _code == Communications.BLE_CONNECTION_UNAVAILABLE;
    }

    // Why the temperature is late or missing. Null if it is not, or if the fetches work.
    (:live)
    function problem(isPhoneConnected as Boolean) as String? {
        var current = status();
        if (current != FetchStatus.STALE && current != FetchStatus.MISSING) {
            return null;
        }
        return FetchStatus.problem(_code, _hasFailed, isPhoneConnected, Time.now().value() - lastAttempt);
    }

    (:demo)
    function problem(isPhoneConnected as Boolean) as String? {
        return null;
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

    // data is null if the fetch failed. The old temperature stays in use then. noStation is null if
    // it is not known whether there are stations nearby. code is the response code,
    // or null if the fetch did not report back. time is when the fetch started.
    function onFetched(data as Object?, noStation as Object?, code as Object?, time as Number) as Void {
        if (noStation instanceof Boolean) {
            _noStationTime = noStation ? time : 0;
            Storage.setValue("noStationTime", _noStationTime);
        }
        lastAttempt = time;
        Storage.setValue("temperatureAttempt", time);
        _code = code instanceof Number ? code : FetchStatus.NO_REPLY;
        Storage.setValue("temperatureCode", _code);
        _hasFailed = !use(data);
        Storage.setValue("temperatureFailed", _hasFailed);
        if (!_hasFailed) {
            Storage.setValue("temperature", data as Dictionary<Storage.KeyType, Storage.ValueType>);
        }
    }
}
