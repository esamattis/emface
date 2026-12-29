import Toybox.Application.Storage;
import Toybox.Lang;
import Toybox.Position;
import Toybox.Test;
import Toybox.Time;

// 2026-12-27 00:00 in Helsinki (UTC+2).
(:test) const MIDNIGHT = 1798322400;
(:test) const HELSINKI = 7200;

(:test)
function testPriceData(logger as Test.Logger) as Boolean {
    Test.assert(PriceData.isValid({ "start" => 1998184, "prices" => [0.25, null, -1, 36.5d] }));
    Test.assert(!PriceData.isValid(null));
    Test.assert(!PriceData.isValid("error"));
    Test.assert(!PriceData.isValid({ "error" => "Upstream failed" }));
    Test.assert(!PriceData.isValid({ "start" => 1998184, "prices" => [] }));
    Test.assert(!PriceData.isValid({ "start" => 1998184, "prices" => ["x"] }));
    Test.assert(!PriceData.isValid({ "start" => null, "prices" => [1.0] }));
    return true;
}

(:test)
function testSchedule(logger as Test.Logger) as Boolean {
    var hour = 3600;
    var today = MIDNIGHT + 25 * hour; // Prices end at 01:00 tomorrow.
    var tomorrow = today + 24 * hour;
    var due = MIDNIGHT + 14 * hour + 900;

    // Today's prices are enough until 14:15.
    Test.assertEqual(FetchSchedule.nextPrices(MIDNIGHT + 9 * hour, HELSINKI, today, 0, 0), due);
    Test.assertEqual(FetchSchedule.nextPrices(due - 1, HELSINKI, today, 0, 0), due);
    // Then fetch at once, and with tomorrow's prices wait for the next day.
    Test.assertEqual(FetchSchedule.nextPrices(due, HELSINKI, today, 0, 0), due);
    Test.assertEqual(FetchSchedule.nextPrices(due + 60, HELSINKI, tomorrow, 0, due), due + 24 * hour);
    // Empty cache.
    Test.assertEqual(FetchSchedule.nextPrices(MIDNIGHT, HELSINKI, 0, 0, 0), MIDNIGHT);
    return true;
}

(:test)
function testRetries(logger as Test.Logger) as Boolean {
    var now = MIDNIGHT + 15 * 3600;
    var minutes = [5, 5, 10, 15, 30, 60, 60, 60];
    for (var i = 0; i < minutes.size(); i++) {
        Test.assertEqual(FetchSchedule.nextPrices(now, HELSINKI, 0, i + 1, now), now + minutes[i] * 60);
    }
    // The retry time has already passed.
    Test.assertEqual(FetchSchedule.nextPrices(now, HELSINKI, 0, 1, now - 3600), now);
    return true;
}

(:test)
function testRing(logger as Test.Logger) as Boolean {
    var slot = MIDNIGHT / 900;
    Test.assertEqual(PriceRing.position(slot, HELSINKI), 0);
    Test.assertEqual(PriceRing.position(slot + 15 * 4, HELSINKI), 12);
    Test.assertEqual(PriceRing.position(slot + 18 * 4 + 1, HELSINKI), 25);
    Test.assertEqual(PriceRing.color(-1.0), 0x00C950);
    Test.assertEqual(PriceRing.color(1), 0x00C950);
    Test.assertEqual(PriceRing.color(4.25), 0x4DD828);
    Test.assertEqual(PriceRing.color(7.5), 0x9AE600);
    Test.assertEqual(PriceRing.color(15), 0xFDC700);
    Test.assertEqual(PriceRing.color(27.5), 0xFF6900);
    Test.assertEqual(PriceRing.color(40), 0xFB2C36);
    Test.assertEqual(PriceRing.color(99.0), 0xFB2C36);
    // Future prices win, and past ones are dimmed.
    Test.assertEqual(PriceRing.segmentColor(15.0, 40.0), 0xFDC700);
    Test.assertEqual(PriceRing.segmentColor(null, 15.0), 0x544200);
    Test.assertEqual(PriceRing.segmentColor(null, null), 0x333333);
    return true;
}

(:test)
function testTemperatureSchedule(logger as Test.Logger) as Boolean {
    var now = MIDNIGHT;
    var later = now + 36000;
    // At most every 15 minutes.
    Test.assertEqual(FetchSchedule.nextTemperature(now, 0, later, FetchSchedule.TEMPERATURE_INTERVAL),
        now);
    Test.assertEqual(FetchSchedule.nextTemperature(now, now, later, FetchSchedule.TEMPERATURE_INTERVAL),
        now + 900);
    Test.assertEqual(FetchSchedule.nextTemperature(now, now - 600, later, FetchSchedule.TEMPERATURE_INTERVAL),
        now + 300);
    // Sooner when the phone has connected again.
    Test.assertEqual(FetchSchedule.nextTemperature(now, now, later, FetchSchedule.RECONNECTED_INTERVAL), now + 300);
    // Together with the prices if they are due less than 5 minutes later.
    Test.assertEqual(FetchSchedule.nextTemperature(now, now, now + 1000, FetchSchedule.TEMPERATURE_INTERVAL),
        now + 1000);
    Test.assertEqual(FetchSchedule.nextTemperature(now, now, now + 1200, FetchSchedule.TEMPERATURE_INTERVAL),
        now + 900);
    Test.assertEqual(FetchSchedule.nextTemperature(now, now, now + 300, FetchSchedule.TEMPERATURE_INTERVAL),
        now + 900);
    // Also when the previous fetch was so recently that the next one has to wait.
    Test.assertEqual(FetchSchedule.nextTemperature(now + 240, 0, now + 360, FetchSchedule.TEMPERATURE_INTERVAL),
        now + 360);
    return true;
}

(:test)
function testTemperatureData(logger as Test.Logger) as Boolean {
    Test.assert(TemperatureStore.isValid({ "temperature" => -3.5, "time" => 1798366800, "station" => "Utti" }));
    Test.assert(TemperatureStore.isValid({ "temperature" => 4, "time" => 1798366800 }));
    Test.assert(!TemperatureStore.isValid({ "temperature" => null, "time" => 1798366800 }));
    Test.assert(!TemperatureStore.isValid({ "temperature" => 4 }));
    Test.assert(!TemperatureStore.isValid(null));
    return true;
}

(:test)
function testForecastData(logger as Test.Logger) as Boolean {
    var today = { "date" => "2026-12-27", "weather" => "snow", "min" => -15.2, "max" => -8 };
    var tomorrow = { "date" => "2026-12-28", "weather" => "rain", "min" => 1.9, "max" => 3.7d };
    Test.assert(ForecastStore.isValid([today, tomorrow]));
    Test.assert(!ForecastStore.isValid([]));
    Test.assert(!ForecastStore.isValid(null));
    Test.assert(!ForecastStore.isValid({ "error" => "Upstream failed" }));
    Test.assert(!ForecastStore.isValid([{ "date" => "2026-12-27", "weather" => "snow", "min" => null, "max" => 1 }]));
    Test.assertEqual(ForecastStore.find([today, tomorrow], "2026-12-28") as Dictionary, tomorrow);
    Test.assert(ForecastStore.find([today, tomorrow], "2026-12-29") == null);
    return true;
}

// The symbol is optional, and the icon of "weather" is used if its name is not known.
(:test)
function testForecastIcon(logger as Test.Logger) as Boolean {
    var day = { "date" => "2026-12-27", "weather" => "rain", "min" => 1, "max" => 2 };
    Test.assertEqual(ForecastStore.icon(day), "rain");
    var symbols = ["overcast", "thunder", "freezing-rain"];
    for (var i = 0; i < symbols.size(); i++) {
        day["symbol"] = symbols[i];
        Test.assert(ForecastStore.isValid([day]));
        Test.assertEqual(ForecastStore.icon(day), symbols[i]);
    }
    var unknown = ["tornado", null, 3];
    for (var i = 0; i < unknown.size(); i++) {
        day["symbol"] = unknown[i];
        Test.assert(ForecastStore.isValid([day]));
        Test.assertEqual(ForecastStore.icon(day), "rain");
    }
    return true;
}

// Missing from a forecast that was cached by an older version.
(:test)
function testForecastPlace(logger as Test.Logger) as Boolean {
    var day = { "date" => "2026-12-27", "weather" => "rain", "min" => 1, "max" => 2 };
    Test.assert(ForecastStore.place(day) == null);
    day["place"] = "Helsinki";
    Test.assert(ForecastStore.isValid([day]));
    Test.assertEqual(ForecastStore.place(day) as String, "Helsinki");
    return true;
}

// The current weather comes back a minute after the forecast was opened.
(:test)
function testForecastOpen(logger as Test.Logger) as Boolean {
    Test.assert(!EmfaceView.isForecastOpen(null, MIDNIGHT));
    Test.assert(EmfaceView.isForecastOpen(MIDNIGHT, MIDNIGHT));
    Test.assert(EmfaceView.isForecastOpen(MIDNIGHT, MIDNIGHT + 59));
    Test.assert(!EmfaceView.isForecastOpen(MIDNIGHT, MIDNIGHT + 60));
    Test.assert(!EmfaceView.isForecastOpen(MIDNIGHT, MIDNIGHT - 1));
    return true;
}

// A failed fetch keeps the old forecast, also after a restart.
(:test)
function testForecastFailure(logger as Test.Logger) as Boolean {
    Storage.clearValues();
    var fetcher = new Fetcher();
    var date = ForecastStore.dateText(ForecastStore.noon(Time.today(), 1));
    fetcher.store({
        "time" => Time.now().value(),
        "forecast" => [{ "date" => date, "weather" => "sun", "min" => 13.1, "max" => 24.4 }]
    });
    fetcher.store({ "time" => Time.now().value(), "temperature" => null, "forecast" => null });
    fetcher = new Fetcher();
    var forecast = fetcher.forecast.get(1) as Dictionary;
    Test.assert(fetcher.forecast.get(0) == null);
    Test.assertEqual(forecast["weather"] as String, "sun");
    Test.assertEqual(EmfaceView.whole(forecast["max"] as Numeric), "24");
    Storage.clearValues();
    return true;
}

(:test)
function testWhole(logger as Test.Logger) as Boolean {
    Test.assertEqual(EmfaceView.whole(3.6), "4");
    Test.assertEqual(EmfaceView.whole(-12.3), "-12");
    Test.assertEqual(EmfaceView.whole(-0.4), "0");
    Test.assertEqual(EmfaceView.whole(8), "8");
    Test.assertEqual(EmfaceView.whole(11.6d), "12");
    return true;
}

(:test)
function testDistance(logger as Test.Logger) as Boolean {
    Test.assertEqual(EmfaceView.distanceText(0), "<1 km");
    Test.assertEqual(EmfaceView.distanceText(0.999), "<1 km");
    Test.assertEqual(EmfaceView.distanceText(1), "1 km");
    Test.assertEqual(EmfaceView.distanceText(3.5d), "4 km");
    Test.assertEqual(EmfaceView.distanceText(99.6), "100 km");
    // Remembered after a restart, and missing if an older version of the Worker or the face saved the temperature.
    Storage.clearValues();
    var fetcher = new Fetcher();
    var now = Time.now().value();
    var reading = { "temperature" => 3.5, "time" => now, "station" => "Utti", "distance" => 2.345 };
    fetcher.store({ "time" => now, "code" => 200, "temperature" => reading });
    Test.assertEqual(EmfaceView.distanceText(new Fetcher().temperature.distance() as Numeric), "2 km");
    reading.remove("distance");
    fetcher.store({ "time" => now, "code" => 200, "temperature" => reading });
    Test.assert(new Fetcher().temperature.distance() == null);
    Storage.clearValues();
    return true;
}

(:test)
function testBattery(logger as Test.Logger) as Boolean {
    Test.assertEqual(EmfaceView.batteryWidth(100.0, 200), 200);
    Test.assertEqual(EmfaceView.batteryWidth(49.9, 200), 100);
    Test.assertEqual(EmfaceView.batteryWidth(0.0, 200), 8);
    Test.assertEqual(EmfaceView.batteryWidth(50.5, 200), 102);
    Test.assertEqual(EmfaceView.batteryDegrees(100.0), 360);
    Test.assertEqual(EmfaceView.batteryDegrees(50.0), 180);
    Test.assertEqual(EmfaceView.batteryDegrees(0.0), 3);
    Test.assertEqual(EmfaceView.batteryColor(50.0), 0x00C950);
    Test.assertEqual(EmfaceView.batteryColor(49.9), 0xFDC700);
    Test.assertEqual(EmfaceView.batteryColor(20.0), 0xFDC700);
    Test.assertEqual(EmfaceView.batteryColor(19.9), 0xFF6900);
    Test.assertEqual(EmfaceView.batteryColor(9.9), 0xFB2C36);
    return true;
}

(:test)
function testPriceText(logger as Test.Logger) as Boolean {
    Test.assertEqual(EmfaceView.priceText(12.4), "12");
    Test.assertEqual(EmfaceView.priceText(4.6), "5");
    Test.assertEqual(EmfaceView.priceText(0.2), "0");
    Test.assertEqual(EmfaceView.priceText(0), "0");
    Test.assertEqual(EmfaceView.priceText(-0.3), "-0.3");
    Test.assertEqual(EmfaceView.priceText(-1.26d), "-1.3");
    return true;
}

(:test)
function testLocation(logger as Test.Logger) as Boolean {
    Test.assertEqual(Location.format(degrees(60.890625, 26.921875)), "60.890625,26.921875");
    Test.assertEqual(Location.format(degrees(-5.0, -120.5)), "-5.000000,-120.500000");
    Test.assert(Location.format(degrees(0.0, 0.0)) == null);
    Test.assert(Location.format(degrees(180.0, 180.0)) == null);
    Test.assert(Location.format(null) == null);
    return true;
}

(:debug)
function degrees(lat as Float, lon as Float) as Position.Location {
    return new Position.Location({ :latitude => lat, :longitude => lon, :format => :degrees });
}

(:test)
function testFetchStatus(logger as Test.Logger) as Boolean {
    Test.assertEqual(FetchStatus.resolve(true, true, true), FetchStatus.CURRENT);
    Test.assertEqual(FetchStatus.resolve(true, false, true), FetchStatus.STALE);
    Test.assertEqual(FetchStatus.resolve(false, true, true), FetchStatus.MISSING);
    Test.assertEqual(FetchStatus.resolve(false, false, false), FetchStatus.WAITING);
    return true;
}

(:test)
function testFetchProblem(logger as Test.Logger) as Boolean {
    // Only the station is late.
    Test.assert(FetchStatus.problem(200, false, true, 600) == null);
    // Fetched by an older version.
    Test.assert(FetchStatus.problem(null, true, true, 600) == null);
    Test.assertEqual(FetchStatus.problem(200, false, false, 600) as String, "no phone");
    Test.assertEqual(FetchStatus.problem(-104, true, true, 600) as String, "retrying");
    Test.assertEqual(FetchStatus.problem(-104, true, false, 600) as String, "no phone");
    Test.assertEqual(FetchStatus.problem(200, true, true, 600) as String, "no data");
    Test.assertEqual(FetchStatus.problem(-300, true, true, 600) as String, "error -300");
    Test.assertEqual(FetchStatus.problem(FetchStatus.NO_REPLY, true, true, 600) as String, "no reply");
    Test.assertEqual(FetchStatus.problem(200, false, true, 1801) as String, "no fetch");
    return true;
}

(:test)
function testPhoneAway(logger as Test.Logger) as Boolean {
    Storage.clearValues();
    var fetcher = new Fetcher();
    var now = Time.now().value();
    Test.assert(!fetcher.temperature.wasPhoneAway());
    fetcher.store({ "time" => now, "code" => -104, "temperature" => null });
    fetcher = new Fetcher();
    Test.assert(fetcher.temperature.wasPhoneAway());
    Test.assertEqual(fetcher.temperature.problem(true) as String, "retrying");
    Test.assertEqual(fetcher.temperature.problem(false) as String, "no phone");
    fetcher.store({ "time" => now, "code" => -300, "temperature" => null });
    Test.assert(!fetcher.temperature.wasPhoneAway());
    Storage.clearValues();
    return true;
}

// The reason of a failure is remembered after a restart, and goes away when a fetch works.
(:test)
function testStoredProblem(logger as Test.Logger) as Boolean {
    Storage.clearValues();
    var fetcher = new Fetcher();
    var now = Time.now().value();
    // Nothing has been fetched yet.
    Test.assert(fetcher.temperature.problem(true) == null);
    fetcher.store({ "time" => now, "code" => -300, "temperature" => null });
    fetcher = new Fetcher();
    Test.assertEqual(fetcher.temperature.problem(true) as String, "error -300");
    fetcher.store({ "time" => now, "temperature" => null });
    Test.assertEqual(fetcher.temperature.problem(true) as String, "no reply");
    var reading = { "temperature" => 3.5, "time" => now - 300, "station" => "Utti" };
    fetcher.store({ "time" => now, "code" => 200, "temperature" => reading });
    Test.assert(fetcher.temperature.problem(true) == null);
    // Not shown while the temperature is still recent.
    Test.assert(fetcher.temperature.problem(false) == null);
    Storage.clearValues();
    return true;
}

(:test)
function testOverdue(logger as Test.Logger) as Boolean {
    Test.assert(!FetchSchedule.isOverdue(MIDNIGHT, MIDNIGHT + 900));
    Test.assert(!FetchSchedule.isOverdue(MIDNIGHT, MIDNIGHT - 299));
    Test.assert(FetchSchedule.isOverdue(MIDNIGHT, MIDNIGHT - 300));
    return true;
}

// Times in the future are left when a wrong clock is set back. They must not stop the fetches.
(:test)
function testRequest(logger as Test.Logger) as Boolean {
    var now = MIDNIGHT;
    // The wait is told for a moment. The symbol tells the rest.
    Test.assertEqual(FetchSchedule.requestNotice(now, now, now + 121) as String, "Fetch in 3 min");
    Test.assertEqual(FetchSchedule.requestNotice(now, now, now + 120) as String, "Fetch in 2 min");
    Test.assertEqual(FetchSchedule.requestNotice(now, now, now + 1) as String, "Fetch in 1 min");
    Test.assert(FetchSchedule.requestNotice(now + 5, now, now + 120) == null);
    Test.assert(FetchSchedule.requestNotice(now, now, now) == null);
    // The clock was set back.
    Test.assert(FetchSchedule.requestNotice(now - 3600, now, now + 120) == null);

    Test.assert(FetchSchedule.isUnreported(now, now - 10, now - 900));
    Test.assert(!FetchSchedule.isUnreported(now, now - 10, now - 10));
    Test.assert(!FetchSchedule.isUnreported(now, now + 3600, now - 900));
    return true;
}

(:test)
function testRequestStatus(logger as Test.Logger) as Boolean {
    var now = MIDNIGHT;
    // Waits, and then runs until it ends, however long it takes.
    Test.assert(FetchSchedule.requestStatus(now, now + 60, null, false) == FetchStatus.WAITING);
    Test.assert(FetchSchedule.requestStatus(now, now, null, false) == FetchStatus.STALE);
    Test.assert(FetchSchedule.requestStatus(now + 100, now, null, false) == FetchStatus.STALE);
    // A failure stays until a later fetch succeeds.
    Test.assert(FetchSchedule.requestStatus(now + 900, now, null, true) == FetchStatus.MISSING);
    // A success stays for 15 seconds.
    Test.assert(FetchSchedule.requestStatus(now + 2, now, now + 2, false) == FetchStatus.CURRENT);
    Test.assert(FetchSchedule.requestStatus(now + 16, now, now + 2, false) == FetchStatus.CURRENT);
    Test.assert(FetchSchedule.requestStatus(now + 17, now, now + 2, false) == null);
    // The clock was set back.
    Test.assert(FetchSchedule.requestStatus(now - 3600, now, now + 2, false) == null);
    return true;
}

(:test)
function testClockSetBack(logger as Test.Logger) as Boolean {
    var now = MIDNIGHT;
    var future = now + 86400;
    Test.assertEqual(FetchSchedule.nextTemperature(now, future, now + 36000, FetchSchedule.TEMPERATURE_INTERVAL),
        now);
    Test.assertEqual(FetchSchedule.nextPrices(now, HELSINKI, 0, 3, future), now);

    Test.assertEqual(FetchSchedule.earliest(now, null), now);
    Test.assertEqual(FetchSchedule.earliest(now, now - 100), now + 200);
    Test.assertEqual(FetchSchedule.earliest(now, now - 300), now);
    Test.assertEqual(FetchSchedule.earliest(now, future), now);

    Test.assertEqual(FetchSchedule.latestAttempt(now, now - 100, now - 200), now - 100);
    Test.assertEqual(FetchSchedule.latestAttempt(now, future, now - 200), now - 200);
    Test.assertEqual(FetchSchedule.latestAttempt(now, now - 200, future), now - 200);
    Test.assertEqual(FetchSchedule.latestAttempt(now, future, future), 0);

    // The longest normal waits are 20 minutes, or a day when there is no location.
    Test.assert(!FetchSchedule.isTooFar(now, now + 1200, true));
    Test.assert(FetchSchedule.isTooFar(now, now + 3600, true));
    Test.assert(!FetchSchedule.isTooFar(now, now + 86400, false));
    Test.assert(FetchSchedule.isTooFar(now, now + 2 * 86400, false));
    return true;
}

// The price day ends at midnight in Central Europe, and both change to and from summer time.
(:test)
function testDaylightSaving(logger as Test.Logger) as Boolean {
    // [15:00 in Helsinki, UTC offset, end of the prices of that day, end of the next day]
    var days = [
        [1806152400, 7200, 1806188400, 1806271200], // 2027-03-27
        [1806235200, 10800, 1806271200, 1806357600], // 2027-03-28
        [1824897600, 10800, 1824933600, 1825023600], // 2027-10-30
        [1824987600, 7200, 1825023600, 1825110000] // 2027-10-31
    ];
    for (var i = 0; i < days.size(); i++) {
        var now = days[i][0];
        var offset = days[i][1];
        Test.assert(!FetchSchedule.isFresh(now, offset, days[i][2]));
        Test.assert(FetchSchedule.isFresh(now, offset, days[i][3]));
        Test.assertEqual(FetchSchedule.lastFetchTime(now, offset), now - 45 * 60);
    }
    return true;
}

// A fetch that ended when the face was closed is reported when it opens again.
(:test)
function testLateResult(logger as Test.Logger) as Boolean {
    Storage.clearValues();
    var fetcher = new Fetcher();
    var now = Time.now().value();
    var fetched = now - 75 * 60;

    fetcher.store({
        "time" => fetched,
        "code" => 200,
        "temperature" => { "temperature" => 3.5, "time" => fetched - 300, "station" => "Utti", "source" => "fmi" }
    });
    Test.assertEqual(fetcher.temperature.lastAttempt, fetched);
    Test.assertEqual(fetcher.temperature.get() as Float, 3.5);
    Test.assertEqual(fetcher.temperature.source() as String, "fmi");
    // A new fetch is due at once.
    Test.assertEqual(FetchSchedule.nextTemperature(now, fetcher.temperature.lastAttempt, now + 36000,
        FetchSchedule.TEMPERATURE_INTERVAL), now);
    // Prices were not asked for, so that is not a failure.
    Test.assertEqual(fetcher.prices.lastAttempt, 0);
    Test.assertEqual(fetcher.prices.failures, 0);

    // Failures keep the old temperature, and are remembered after a restart.
    fetcher.store({ "time" => fetched + 900, "code" => -104, "temperature" => null, "prices" => null });
    fetcher = new Fetcher();
    Test.assertEqual(fetcher.temperature.lastAttempt, fetched + 900);
    Test.assertEqual(fetcher.temperature.get() as Float, 3.5);
    Test.assertEqual(fetcher.temperature.status(), FetchStatus.STALE);
    Test.assertEqual(fetcher.prices.lastAttempt, fetched + 900);
    Test.assertEqual(fetcher.prices.failures, 1);
    Test.assertEqual(fetcher.prices.status(), FetchStatus.MISSING);

    // Prices far enough into the future end the retries.
    var slots = new [200];
    for (var i = 0; i < slots.size(); i++) {
        slots[i] = 1.5;
    }
    fetcher.store({ "time" => now, "code" => 200, "prices" => { "start" => now / 900, "prices" => slots } });
    Test.assertEqual(fetcher.prices.failures, 0);
    Test.assertEqual(fetcher.prices.status(), FetchStatus.CURRENT);
    Storage.clearValues();
    return true;
}

(:test)
function testNoStation(logger as Test.Logger) as Boolean {
    Storage.clearValues();
    var fetcher = new Fetcher();
    var now = Time.now().value();
    var reading = { "temperature" => 3.5, "time" => now - 1200, "station" => "Utti", "source" => "fmi" };
    Test.assert(!fetcher.temperature.isOutOfRange());

    // Hides the temperature of the old location. Remembered after a restart and a failed fetch.
    fetcher.store({ "time" => now - 900, "temperature" => reading, "noStation" => false });
    fetcher.store({ "time" => now - 600, "temperature" => null, "noStation" => true });
    fetcher.store({ "time" => now - 300, "temperature" => null, "noStation" => null });
    fetcher = new Fetcher();
    Test.assert(fetcher.temperature.isOutOfRange());
    Test.assert(fetcher.temperature.get() == null);

    // Back in range.
    fetcher.store({ "time" => now, "temperature" => reading, "noStation" => false });
    Test.assert(!fetcher.temperature.isOutOfRange());
    Test.assertEqual(fetcher.temperature.get() as Float, 3.5);

    // Not trusted for long.
    fetcher.store({ "time" => now - 3 * 3600, "temperature" => null, "noStation" => true });
    Test.assert(!fetcher.temperature.isOutOfRange());
    Storage.clearValues();
    return true;
}

(:test)
function testCar(logger as Test.Logger) as Boolean {
    Storage.clearValues();
    var fetcher = new Fetcher();
    var now = Time.now().value();
    Test.assert(fetcher.car.battery() == null);
    Test.assert(fetcher.car.isLocked() == null);

    // Remembered after a restart and a failed fetch.
    fetcher.store({ "time" => now, "code" => 200, "car" => { "battery" => 72, "locked" => false, "time" => now - 600 } });
    fetcher.store({ "time" => now, "code" => -104, "temperature" => null });
    fetcher = new Fetcher();
    Test.assertEqual(fetcher.car.battery() as Float, 72.0);
    Test.assertEqual(fetcher.car.isLocked() as Boolean, false);
    Test.assert(!fetcher.car.isStale());

    // Stale by the time of the measurement, but not hidden even if that is days ago.
    fetcher.store({ "time" => now, "code" => 200, "car" => { "battery" => 72, "locked" => true, "time" => now, "measuredAt" => now - 34 * 60 } });
    Test.assert(!fetcher.car.isStale());
    fetcher.store({ "time" => now, "code" => 200, "car" => { "battery" => 72, "locked" => true, "time" => now, "measuredAt" => now - 36 * 60 } });
    Test.assert(fetcher.car.isStale());
    fetcher.store({ "time" => now, "code" => 200, "car" => { "battery" => 72, "locked" => true, "time" => now, "measuredAt" => now - 3 * 86400 } });
    Test.assert(new Fetcher().car.isStale());
    Test.assertEqual(fetcher.car.isLocked() as Boolean, true);

    // By the time of arrival when the measurement is not known.
    fetcher.store({ "time" => now, "code" => 200, "car" => { "battery" => 72, "locked" => true, "time" => now - 36 * 60 } });
    Test.assert(fetcher.car.isStale());

    // Hidden when the Worker does not know it any more.
    fetcher.store({ "time" => now, "code" => 200, "car" => null });
    Test.assert(fetcher.car.battery() == null);
    Test.assert(new Fetcher().car.isLocked() == null);
    Test.assert(!fetcher.car.isStale());

    // Hidden when it is too old, or from before the clock was set back.
    fetcher.store({ "time" => now, "code" => 200, "car" => { "battery" => 72, "locked" => true, "time" => now - 7300 } });
    Test.assert(fetcher.car.isLocked() == null);
    fetcher.store({ "time" => now, "code" => 200, "car" => { "battery" => 72, "locked" => true, "time" => now + 3600 } });
    Test.assert(fetcher.car.isLocked() == null);

    Test.assert(!CarStore.isValid({ "battery" => null, "locked" => true, "time" => now }));
    Test.assert(!CarStore.isValid({ "battery" => 72, "locked" => "on", "time" => now }));
    Test.assert(!CarStore.isValid({ "battery" => 72, "locked" => true }));
    Test.assert(!CarStore.isValid("error"));
    Storage.clearValues();
    return true;
}
