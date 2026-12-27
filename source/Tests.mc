import Toybox.Lang;
import Toybox.Test;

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
    Test.assertEqual(FetchSchedule.nextFetch(MIDNIGHT + 9 * hour, HELSINKI, today, 0, 0), due);
    Test.assertEqual(FetchSchedule.nextFetch(due - 1, HELSINKI, today, 0, 0), due);
    // Then fetch at once, and with tomorrow's prices wait for the next day.
    Test.assertEqual(FetchSchedule.nextFetch(due, HELSINKI, today, 0, 0), due);
    Test.assertEqual(FetchSchedule.nextFetch(due + 60, HELSINKI, tomorrow, 0, due), due + 24 * hour);
    // Empty cache.
    Test.assertEqual(FetchSchedule.nextFetch(MIDNIGHT, HELSINKI, 0, 0, 0), MIDNIGHT);
    return true;
}

(:test)
function testRetries(logger as Test.Logger) as Boolean {
    var now = MIDNIGHT + 15 * 3600;
    var minutes = [5, 5, 10, 15, 30, 60, 60, 60];
    for (var i = 0; i < minutes.size(); i++) {
        Test.assertEqual(FetchSchedule.nextFetch(now, HELSINKI, 0, i + 1, now), now + minutes[i] * 60);
    }
    // The retry time has already passed.
    Test.assertEqual(FetchSchedule.nextFetch(now, HELSINKI, 0, 1, now - 3600), now);
    return true;
}

(:test)
function testRing(logger as Test.Logger) as Boolean {
    var slot = MIDNIGHT / 900;
    Test.assertEqual(PriceRing.position(slot, HELSINKI), 0);
    Test.assertEqual(PriceRing.position(slot + 15 * 4, HELSINKI), 12);
    Test.assertEqual(PriceRing.position(slot + 18 * 4 + 1, HELSINKI), 25);
    Test.assertEqual(PriceRing.color(-1.0), 0x00C950);
    Test.assertEqual(PriceRing.color(4.99), 0x00C950);
    Test.assertEqual(PriceRing.color(5.0), 0x9AE600);
    Test.assertEqual(PriceRing.color(10.0), 0xFDC700);
    Test.assertEqual(PriceRing.color(20.0), 0xFF6900);
    Test.assertEqual(PriceRing.color(35.0), 0xFB2C36);
    return true;
}
