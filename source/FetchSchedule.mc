import Toybox.Lang;

// Decides when to fetch. All times are Unix seconds; offset is the local UTC offset in seconds.
module FetchSchedule {
    const DAY = 86400;
    const TEMPERATURE_INTERVAL = 15 * 60;
    // When the phone was away during the latest fetch but is connected again. The shortest that the system allows.
    const RECONNECTED_INTERVAL = 5 * 60;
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

    // The longest wait for the next event. Slightly more than the schedule below ever needs.
    const MAX_WAIT = 30 * 60;
    const MAX_WAIT_WITHOUT_LOCATION = DAY + 3600;

    // True if the event was registered before the clock was set back, so it would run much too late.
    // Without a location only the prices are fetched, once a day.
    function isTooFar(now as Number, registered as Number, hasLocation as Boolean) as Boolean {
        return registered - now > (hasLocation ? MAX_WAIT : MAX_WAIT_WITHOUT_LOCATION);
    }

    // The later one of two attempts. Those in the future were made before the clock was set back
    // and are ignored. Zero if there are none.
    function latestAttempt(now as Number, a as Number, b as Number) as Number {
        var latest = a <= now ? a : 0;
        return b <= now && b > latest ? b : latest;
    }

    // True if the latest event has not reported back. reported is the time of the latest attempt that has.
    function isUnreported(now as Number, event as Number, reported as Number) as Boolean {
        // Events are at least five minutes apart, so a smaller difference is the same event.
        // One in the future is from before the clock was set back.
        return event <= now && event > reported + 60;
    }

    // An unreported fetch may still be running for this long. After that it has failed.
    const RUNNING_SECONDS = 120;

    // When the system allows the next event: at least five minutes after the last one.
    function earliest(now as Number, lastEvent as Number?) as Number {
        // An event in the future is from before the clock was set back.
        if (lastEvent == null || lastEvent > now || lastEvent + 300 <= now) {
            return now;
        }
        return lastEvent + 300;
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
        // An attempt in the future was made before the clock was set back.
        if (failures <= 0 || lastAttempt > now) {
            return now;
        }
        var index = failures - 1;
        if (index >= RETRY_MINUTES.size()) {
            index = RETRY_MINUTES.size() - 1;
        }
        var next = lastAttempt + RETRY_MINUTES[index] * 60;
        return next > now ? next : now;
    }

    // interval is one of the intervals above, also after failures. earliest is when the next fetch is possible.
    function nextTemperature(earliest as Number, lastAttempt as Number, pricesDue as Number,
            interval as Number) as Number {
        // An attempt in the future was made before the clock was set back.
        var next = lastAttempt > earliest ? earliest : lastAttempt + interval;
        // Wait for the prices if they are due soon. Fetches must be at least 5 minutes apart, so
        // the prices would be late otherwise.
        if (next < earliest) {
            next = earliest;
        }
        return next < pricesDue && pricesDue - next < 300 ? pricesDue : next;
    }

    // How long to tell when a requested fetch starts.
    const NOTICE_SECONDS = 5;
    // How long the refresh symbol stays after a successful fetch.
    const SYMBOL_SECONDS = 15;

    // The state of a fetch that was requested by hand, or null if there is nothing to show: WAITING for
    // its turn, STALE while it runs, and then CURRENT for a moment, or MISSING if it failed, until a later one
    // succeeds. due is when it starts, and ended is null until it succeeds.
    function requestStatus(now as Number, due as Number, ended as Number?, hasFailed as Boolean) as FetchStatus.Status? {
        if (ended != null) {
            // The clock may be set back.
            return now >= ended && now - ended < SYMBOL_SECONDS ? FetchStatus.CURRENT : null;
        }
        if (hasFailed) {
            return FetchStatus.MISSING;
        }
        return now < due ? FetchStatus.WAITING : FetchStatus.STALE;
    }

    // Tells the wait for a fetch that was requested by hand, or null if nothing. due is when it starts.
    function requestNotice(now as Number, requested as Number, due as Number) as String? {
        // The clock may be set back.
        if (now >= due || now < requested || now - requested >= NOTICE_SECONDS) {
            return null;
        }
        return "Fetch in " + (due - now + 59) / 60 + " min";
    }
}
