import Toybox.Lang;

// Decides when to fetch. All times are Unix seconds; offset is the local UTC offset in seconds.
module FetchSchedule {
    const DAY = 86400;
    const TEMPERATURE_INTERVAL = 15 * 60;
    // Tomorrow's prices are published at around 14:00.
    const FETCH_TIME = 14 * 3600 + 15 * 60;
    // Minutes to wait after each failed attempt. The last one repeats until a fetch succeeds.
    const RETRY_MINUTES = [5, 5, 10, 15, 30, 60];

    // A fetch takes less than a minute, so an event this late is not going to run.
    const OVERDUE_SECONDS = 5 * 60;

    // True if the system still has the event registered but did not run it. registered is when it should have run.
    function isOverdue(now as Number, registered as Number) as Boolean {
        return now - registered >= OVERDUE_SECONDS;
    }

    // The latest 14:15 that is not in the future.
    function lastFetchTime(now as Number, offset as Number) as Number {
        var local = now + offset;
        var due = local - local % DAY + FETCH_TIME;
        if (due > local) {
            due -= DAY;
        }
        return due - offset;
    }

    // True if the prices reach the end of the day after the latest 14:15. The slack covers time
    // zones and daylight saving changes, because price days follow Central European time.
    function isFresh(now as Number, offset as Number, pricesEnd as Number) as Boolean {
        var due = lastFetchTime(now, offset);
        return pricesEnd >= due - FETCH_TIME + 2 * DAY - 3 * 3600;
    }

    // failures counts failed attempts in a row and lastAttempt is the time of the last one.
    function nextPrices(now as Number, offset as Number, pricesEnd as Number,
            failures as Number, lastAttempt as Number) as Number {
        if (isFresh(now, offset, pricesEnd)) {
            return lastFetchTime(now, offset) + DAY;
        }
        if (failures <= 0) {
            return now;
        }
        var index = failures - 1;
        if (index >= RETRY_MINUTES.size()) {
            index = RETRY_MINUTES.size() - 1;
        }
        var next = lastAttempt + RETRY_MINUTES[index] * 60;
        return next > now ? next : now;
    }

    // At most every 15 minutes, also after failures. earliest is when the next fetch is possible.
    function nextTemperature(earliest as Number, lastAttempt as Number, pricesDue as Number) as Number {
        var next = lastAttempt + TEMPERATURE_INTERVAL;
        // Wait for the prices if they are due soon. Fetches must be at least 5 minutes apart, so
        // the prices would be late otherwise.
        if (next < earliest) {
            next = earliest;
        }
        return next < pricesDue && pricesDue - next < 300 ? pricesDue : next;
    }
}
