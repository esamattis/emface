import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Time;

// The battery and lock of the car. Used only by the foreground process. There is no status for it: the
// car is silently hidden when it is not known, because most users do not have one here.
class CarStore {
    // The Worker forgets the car after the same time. This is for when the fetches fail.
    private const MAX_AGE = 2 * 3600;
    // When the lock is shown as stale, in seconds since the car was measured. Allows for the time between
    // the fetches and one that is missed.
    private const STALE_AGE = 35 * 60;
    // The clocks of the watch and the Worker may differ a little.
    private const MAX_AHEAD = 5 * 60;

    private var _car as Dictionary?;

    function initialize() {
        load();
    }

    (:live)
    private function load() as Void {
        use(Storage.getValue("car"));
    }

    (:demo)
    private function load() as Void {
        use({ "battery" => 45, "locked" => true, "time" => Time.now().value() });
    }

    private function use(data as Object?) as Void {
        _car = isValid(data) ? data as Dictionary : null;
    }

    static function isValid(data as Object?) as Boolean {
        return data instanceof Dictionary
            && TemperatureStore.isNumeric(data["battery"] as Object?)
            && (data["locked"] as Object?) instanceof Boolean
            && (data["time"] as Object?) instanceof Number;
    }

    private function current() as Dictionary? {
        var car = _car;
        if (car == null) {
            return null;
        }
        var age = Time.now().value() - (car["time"] as Number);
        return age <= MAX_AGE && age >= -MAX_AHEAD ? car : null;
    }

    // Percent, or null if not known.
    function battery() as Float? {
        var car = current();
        return car != null ? (car["battery"] as Numeric).toFloat() : null;
    }

    // Null if not known.
    function isLocked() as Boolean? {
        var car = current();
        return car != null ? car["locked"] as Boolean : null;
    }

    // True if the car was measured so long ago that the lock may have changed. The battery is not that urgent.
    function isStale() as Boolean {
        var car = current();
        if (car == null) {
            return false;
        }
        // Missing in data from an old Worker.
        var measured = car["measuredAt"] as Object?;
        var time = measured instanceof Number ? measured : car["time"] as Number;
        return Time.now().value() - time > STALE_AGE;
    }

    // Only for successful fetches. data is null if the Worker does not know the car, which hides it.
    function onFetched(data as Object?) as Void {
        use(data);
        if (_car != null) {
            Storage.setValue("car", data as Dictionary<Storage.KeyType, Storage.ValueType>);
        } else {
            Storage.deleteValue("car");
        }
    }
}
