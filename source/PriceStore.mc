import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;

// Cached prices and the state of fetching them. Used only by the foreground process.
class PriceStore {
    private var _start as Number = 0;
    private var _prices as Array = [];
    var failures as Number = 0;
    var lastAttempt as Number = 0;

    function initialize() {
        load();
        failures = numberOrZero(Storage.getValue("failures"));
        lastAttempt = numberOrZero(Storage.getValue("lastAttempt"));
    }

    private function numberOrZero(value as Object?) as Number {
        return value instanceof Number ? value : 0;
    }

    (:live)
    private function load() as Void {
        use(Storage.getValue("prices"));
    }

    // Goes through all colors of the ring. The last three hours are not known, so
    // the past ones are shown there.
    (:demo)
    private function load() as Void {
        var demo = [12.4, 16.0, 19.9, 20.0, 28.0, 34.9, 35.0, 60.0, 42.0, 30.0,
            22.0, 16.0, 11.0, 9.0, 6.0, 3.0, 1.0, 4.9, 5.0, 8.0];
        var prices = new [48];
        for (var i = 0; i < prices.size(); i++) {
            prices[i] = demo[(i + 8) % demo.size()];
        }
        _start = Time.now().value() / PriceData.SLOT_SECONDS - 12;
        _prices = prices;
    }

    private function use(data as Object?) as Boolean {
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

    // Price of the current 15 minutes.
    function current() as Numeric? {
        return get(Time.now().value() / PriceData.SLOT_SECONDS);
    }

    // Current means that the prices that should be published by now are cached.
    function status() as FetchStatus.Status {
        var isFresh = FetchSchedule.isFresh(Time.now().value(), System.getClockTime().timeZoneOffset, end());
        return FetchStatus.resolve(current() != null, isFresh, lastAttempt > 0);
    }

    // Unix time at which the cached prices run out.
    function end() as Number {
        return (_start + _prices.size()) * PriceData.SLOT_SECONDS;
    }

    // data is null if the fetch failed. The old prices stay in use then. time is when it started.
    function onFetched(data as Object?, time as Number, offset as Number) as Void {
        if (use(data)) {
            Storage.setValue("prices", data as Dictionary<Storage.KeyType, Storage.ValueType>);
        }
        // A response without tomorrow's prices is a failure too: they may be published late.
        failures = FetchSchedule.isFresh(time, offset, end()) ? 0 : failures + 1;
        lastAttempt = time;
        Storage.setValue("failures", failures);
        Storage.setValue("lastAttempt", time);
    }
}
