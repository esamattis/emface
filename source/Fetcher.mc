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

    private var _location as String?;
    private var _updatedMinute as Number = 0;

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
        if (Background.getTemporalEventRegisteredTime() == null) {
            onNothingScheduled(now);
        } else if (!hadLocation && _location != null) {
            schedule();
        }
    }

    (:demo)
    function update() as Void {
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
        var reported = prices.lastAttempt > temperature.lastAttempt ? prices.lastAttempt : temperature.lastAttempt;
        if (event != null && event.value() > reported) {
            // The latest fetch has not reported back. Give it time to finish, then count it as
            // failed, as the background process may have been killed.
            if (now - event.value() < 120) {
                return;
            }
            handleResult(null, event.value(), event.value());
        }
        schedule();
    }

    // Takes the result of FetchService.
    function onFetched(result as PersistableType) as Void {
        var now = Time.now().value();
        var event = Background.getLastTemporalEventTime();
        handleResult(result instanceof Dictionary ? result : null, event != null ? event.value() : now, now);
        System.println(Lang.format("fetch: $1$, prices until $2$ ($3$ failures), temperature $4$", [
            result instanceof Dictionary ? "ok" : "error " + result, prices.end(), prices.failures, temperature.get()
        ]));
        schedule();
    }

    // requested is the time when the fetch started. It tells what was due then.
    private function handleResult(data as Dictionary?, requested as Number, now as Number) as Void {
        if (DueTimes.isDue("temperatureDue", requested)) {
            temperature.onFetched(data != null ? data["temperature"] as Object? : null, now);
        }
        if (DueTimes.isDue("pricesDue", requested)) {
            prices.onFetched(data != null ? data["prices"] as Object? : null, now, System.getClockTime().timeZoneOffset);
        }
    }

    private function schedule() as Void {
        var now = Time.now().value();
        // The system does not allow background events less than five minutes apart.
        var earliest = now;
        var last = Background.getLastTemporalEventTime();
        if (last != null && last.value() + 300 > now) {
            earliest = last.value() + 300;
        }

        var pricesDue = FetchSchedule.nextPrices(now, System.getClockTime().timeZoneOffset, prices.end(),
            prices.failures, prices.lastAttempt);
        var next = pricesDue;
        Storage.setValue("pricesDue", pricesDue);
        if (_location != null) {
            var temperatureDue = FetchSchedule.nextTemperature(now, temperature.lastAttempt, pricesDue);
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

        try {
            Background.registerForTemporalEvent(new Time.Moment(next));
            System.println("next fetch in " + (next - now) + " s, prices in " + (pricesDue - now) + " s");
        } catch (e instanceof Background.InvalidBackgroundTimeException) {
            // update() tries again after a minute.
            System.println("scheduling failed");
        }
    }
}
