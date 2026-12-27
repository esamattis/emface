import Toybox.Application;
import Toybox.Application.Storage;
import Toybox.Background;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;

// Cached prices and the fetch state. Used only by the foreground process.
class PriceStore {
    private var _start as Number = 0;
    private var _prices as Array = [];
    private var _failures as Number = 0;
    private var _lastAttempt as Number = 0;

    function initialize() {
        load();
        _failures = numberOrZero(Storage.getValue("failures"));
        _lastAttempt = numberOrZero(Storage.getValue("lastAttempt"));
    }

    private function numberOrZero(value as Object?) as Number {
        return value instanceof Number ? value : 0;
    }

    (:live)
    private function load() as Void {
        usePrices(Storage.getValue("prices"));
    }

    // Goes through all color bands, a negative price and missing prices.
    (:demo)
    private function load() as Void {
        var demo = [-1.0, 2.0, 4.9, 5.0, 8.0, 12.0, 19.9, 20.0, 28.0, 34.9, 35.0, 60.0,
            42.0, 30.0, 22.0, 16.0, 11.0, 9.0, 6.0, 3.0];
        var prices = new [44];
        for (var i = 0; i < prices.size(); i++) {
            prices[i] = demo[i % demo.size()];
        }
        _start = Time.now().value() / PriceData.SLOT_SECONDS;
        _prices = prices;
    }

    private function usePrices(data as Object?) as Boolean {
        if (!PriceData.isValid(data)) {
            return false;
        }
        _start = (data as Dictionary)["start"] as Number;
        _prices = (data as Dictionary)["prices"] as Array;
        return true;
    }

    // Price in c/kWh, or null if it is not known.
    function get(slot as Number) as Numeric? {
        var i = slot - _start;
        return i >= 0 && i < _prices.size() ? _prices[i] as Numeric? : null;
    }

    private function pricesEnd() as Number {
        return (_start + _prices.size()) * PriceData.SLOT_SECONDS;
    }

    // Takes the result of PriceService.
    function onFetched(data as PersistableType) as Void {
        var now = Time.now().value();
        // Old prices stay in use if the fetch failed.
        if (usePrices(data)) {
            Storage.setValue("prices", data as Dictionary<Storage.KeyType, Storage.ValueType>);
        }
        // A response without tomorrow's prices is a failure too: they may be published late.
        if (FetchSchedule.isFresh(now, System.getClockTime().timeZoneOffset, pricesEnd())) {
            saveState(0, now);
        } else {
            saveState(_failures + 1, now);
        }
        System.println(Lang.format("fetch: $1$, $2$ prices, $3$ failures",
            [data instanceof Dictionary ? "ok" : "error " + data, _prices.size(), _failures]));
        schedule();
    }

    private function saveState(failures as Number, lastAttempt as Number) as Void {
        _failures = failures;
        _lastAttempt = lastAttempt;
        Storage.setValue("failures", failures);
        Storage.setValue("lastAttempt", lastAttempt);
    }

    // Schedules the next fetch if none is scheduled. Cheap enough to call on every update.
    (:live)
    function ensureScheduled() as Void {
        if (Background.getTemporalEventRegisteredTime() != null) {
            return;
        }
        var last = Background.getLastTemporalEventTime();
        if (last != null && last.value() > _lastAttempt) {
            // The latest fetch has not reported back. Give it time to finish, then count it as
            // failed, as the background process may have been killed.
            if (Time.now().value() - last.value() < 120) {
                return;
            }
            saveState(_failures + 1, last.value());
        }
        schedule();
    }

    (:demo)
    function ensureScheduled() as Void {
    }

    private function schedule() as Void {
        var now = Time.now().value();
        var next = FetchSchedule.nextFetch(now, System.getClockTime().timeZoneOffset, pricesEnd(),
            _failures, _lastAttempt);
        // The system does not allow background events less than five minutes apart.
        var last = Background.getLastTemporalEventTime();
        if (last != null && next < last.value() + 300) {
            next = last.value() + 300;
        }
        try {
            Background.registerForTemporalEvent(new Time.Moment(next));
            System.println("next fetch in " + (next - now) + " s");
        } catch (e instanceof Background.InvalidBackgroundTimeException) {
            // ensureScheduled() tries again on the next update.
            System.println("scheduling failed");
        }
    }
}
