import Toybox.Lang;
import Toybox.Position;
import Toybox.Time;
import Toybox.Weather;

// Watch faces can't turn the GPS on, so use the best location that the watch already has.
module Location {
    const GPS_MAX_AGE = 3600;

    // "60.890625,26.921875", or null if not known. Not rounded, because it is sent only to the user's own Worker.
    (:simulatorLocation)
    function current() as String? {
        return "60.17,24.94"; // Helsinki
    }

    (:watchLocation)
    function current() as String? {
        var info = Position.getInfo();
        var gps = format(info.position);
        var when = info.when;
        if (gps != null && when != null && Time.now().value() - when.value() < GPS_MAX_AGE) {
            return gps;
        }
        // The location of the weather data from the phone is newer than an old GPS fix.
        var conditions = Weather.getCurrentConditions();
        var weather = conditions != null ? format(conditions.observationLocationPosition) : null;
        return weather != null ? weather : gps;
    }

    function format(location as Position.Location?) as String? {
        if (location == null) {
            return null;
        }
        var degrees = location.toDegrees();
        var lat = degrees[0];
        var lon = degrees[1];
        // An unknown position is 180,180, and some devices report 0,0.
        if (lat.abs() > 90 || lon.abs() >= 180 || (lat.abs() < 0.01 && lon.abs() < 0.01)) {
            return null;
        }
        // Six decimals is about 10 centimeters, which is more exact than the GPS.
        return lat.format("%.6f") + "," + lon.format("%.6f");
    }
}
