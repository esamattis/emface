import Toybox.Application;
import Toybox.Application.Storage;
import Toybox.Background;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;

// Schedules the background fetches and passes their results to the stores.
class Fetcher {
    var prices as PriceStore = new PriceStore();
    var temperature as TemperatureStore = new TemperatureStore();
    var forecast as ForecastStore = new ForecastStore();
    var car as CarStore = new CarStore();

    private var _location as String?;
    private var _updatedMinute as Number = 0;
    // The user asked for a fetch that has not ended yet.
    private var _isForced as Boolean = false;
    // When the user last asked for a fetch, and when it starts. Null if it does not.
    private var _requested as Number = 0;
    private var _requestDue as Number?;
    // When the requested fetch, or a later one if it failed, succeeded. Null if none has.
    private var _requestEnded as Number?;
    private var _hasRequestFailed as Boolean = false;
    // Why the requested fetch was not made.
    private var _refusal as String?;

    function initialize() {
        _location = Storage.getValue("location") as String?;
    }

    // Call on every screen update.
    (:live)
    function update() as Void {
        var now = Time.now().value();
        if (now / 60 == _updatedMinute) {
            return;
        }
        _updatedMinute = now / 60;

        var hadLocation = _location != null;
        updateLocation();
        var registered = Background.getTemporalEventRegisteredTime();
        if (registered instanceof Time.Moment && (FetchSchedule.isOverdue(now, registered.value())
                || FetchSchedule.isTooFar(now, registered.value(), _location != null))) {
            // Nothing would be fetched for a long time, or ever, without this.
            System.println("rescheduling a fetch that is " + (now - registered.value()) + " s late");
            Background.deleteTemporalEvent();
            registered = null;
        }
        if (registered == null) {
            onNothingScheduled(now);
        } else if (!hadLocation && _location != null) {
            schedule();
        } else if (hasReconnected() && registered instanceof Time.Moment
                && registered.value() - now > FetchSchedule.RECONNECTED_INTERVAL) {
            // Scheduled when the phone was still away.
            schedule();
        }
    }

    (:demo)
    function update() as Void {
    }

    // Fetches the weather and the car as soon as the system allows, and the prices if they are late.
    (:live)
    function request() as Void {
        var now = Time.now().value();
        var event = Background.getLastTemporalEventTime();
        var last = event != null ? event.value() : null;
        _requested = now;
        _requestDue = null;
        _requestEnded = null;
        _hasRequestFailed = false;
        _refusal = null;
        if (!System.getDeviceSettings().phoneConnected) {
            // It would only fail and delay the next one.
            _refusal = "No phone";
        } else if (last != null && now - last < FetchSchedule.RUNNING_SECONDS
                && FetchSchedule.isUnreported(now, last, latestAttempt(now))) {
            _requestDue = now;
        } else if (_location == null
                && FetchSchedule.isFresh(now, System.getClockTime().timeZoneOffset, prices.end())) {
            _refusal = "No location";
        } else {
            _isForced = true;
            schedule();
        }
    }

    (:demo)
    function request() as Void {
    }

    // What to tell about the requested fetch, or null if nothing.
    function notice(now as Number) as String? {
        var due = _requestDue;
        if (due != null) {
            return FetchSchedule.requestNotice(now, _requested, due);
        }
        return now >= _requested && now - _requested < FetchSchedule.NOTICE_SECONDS ? _refusal : null;
    }

    // For the refresh symbol. Null if there is nothing to show.
    (:live)
    function requestStatus(now as Number) as FetchStatus.Status? {
        var due = _requestDue;
        return due != null ? FetchSchedule.requestStatus(now, due, _requestEnded, _hasRequestFailed) : null;
    }

    (:demo)
    function requestStatus(now as Number) as FetchStatus.Status? {
        return FetchStatus.CURRENT;
    }

    private function onRequestEnded(isOk as Boolean) as Void {
        var now = Time.now().value();
        var due = _requestDue;
        // The system may start the event slightly early. A result before that is from an earlier fetch.
        if (due == null || _requestEnded != null || now < due - 30) {
            return;
        }
        _isForced = false;
        _hasRequestFailed = !isOk;
        if (isOk) {
            _requestEnded = now;
        }
    }

    private function latestAttempt(now as Number) as Number {
        return FetchSchedule.latestAttempt(now, prices.lastAttempt, temperature.lastAttempt);
    }

    // The latest fetch failed because the phone was away, but now it is connected.
    private function hasReconnected() as Boolean {
        return temperature.wasPhoneAway() && System.getDeviceSettings().phoneConnected;
    }

    private function updateLocation() as Void {
        var location = Location.current();
        if (location != null && !location.equals(_location)) {
            _location = location;
            Storage.setValue("location", location);
        }
    }

    private function onNothingScheduled(now as Number) as Void {
        var event = Background.getLastTemporalEventTime();
        if (event != null && FetchSchedule.isUnreported(now, event.value(), latestAttempt(now))) {
            // The latest fetch has not reported back. Give it time to finish, then count it as
            // failed, as the background process may have been killed.
            if (now - event.value() < FetchSchedule.RUNNING_SECONDS) {
                return;
            }
            store(unreported(event.value()));
        }
        schedule();
    }

    // The result of a fetch that failed without telling what it asked for.
    private function unreported(time as Number) as Dictionary {
        var result = { "time" => time } as Dictionary;
        if (DueTimes.isDue("temperatureDue", time)) {
            result["temperature"] = null;
        }
        if (DueTimes.isDue("pricesDue", time)) {
            result["prices"] = null;
        }
        return result;
    }

    // Takes the result of FetchService.
    (:live)
    function onFetched(result as PersistableType) as Void {
        if (result instanceof Dictionary) {
            store(result as Dictionary);
            System.println(Lang.format("fetch: $1$, prices until $2$ ($3$ failures), temperature $4$", [
                result["code"], prices.end(), prices.failures, temperature.get()
            ]));
        }
        schedule();
    }

    // A fetch may be left over from the live build in the simulator.
    (:demo)
    function onFetched(result as PersistableType) as Void {
    }

    // Uses the start time of the fetch, because the result may arrive much later.
    function store(result as Dictionary) as Void {
        var time = result["time"] as Number;
        var code = result["code"] as Object?;
        onRequestEnded(code instanceof Number && code == 200);
        if (result.hasKey("temperature")) {
            temperature.onFetched(result["temperature"] as Object?, result["noStation"] as Object?,
                result["code"] as Object?, time);
        }
        // Comes with the temperature.
        if (result.hasKey("forecast")) {
            forecast.onFetched(result["forecast"] as Object?);
        }
        // Missing if the fetch failed.
        if (result.hasKey("car")) {
            car.onFetched(result["car"] as Object?);
        }
        if (result.hasKey("prices")) {
            prices.onFetched(result["prices"] as Object?, time, System.getClockTime().timeZoneOffset);
        }
    }

    private function schedule() as Void {
        var now = Time.now().value();
        var last = Background.getLastTemporalEventTime();
        var earliest = FetchSchedule.earliest(now, last != null ? last.value() : null);

        var pricesDue = FetchSchedule.nextPrices(now, System.getClockTime().timeZoneOffset, prices.end(),
            prices.failures, prices.lastAttempt);
        if (_isForced
                && !FetchSchedule.isFresh(now, System.getClockTime().timeZoneOffset, prices.end())) {
            // Do not wait for the next retry.
            pricesDue = now;
        }
        var next = pricesDue;
        Storage.setValue("pricesDue", pricesDue);
        if (_location != null) {
            var temperatureDue = FetchSchedule.nextTemperature(earliest, temperature.lastAttempt, pricesDue,
                hasReconnected() ? FetchSchedule.RECONNECTED_INTERVAL : FetchSchedule.TEMPERATURE_INTERVAL);
            if (_isForced) {
                temperatureDue = earliest;
            }
            Storage.setValue("temperatureDue", temperatureDue);
            if (temperatureDue < next) {
                next = temperatureDue;
            }
        } else {
            Storage.deleteValue("temperatureDue");
        }
        if (next < earliest) {
            next = earliest;
        }
        if (_isForced) {
            _requestDue = next;
        }

        try {
            Background.registerForTemporalEvent(new Time.Moment(next));
            System.println("next fetch in " + (next - now) + " s, prices in " + (pricesDue - now) + " s");
        } catch (e instanceof Background.InvalidBackgroundTimeException) {
            // update() tries again after a minute.
            System.println("scheduling failed");
        }
    }
}
