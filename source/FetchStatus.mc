import Toybox.Communications;
import Toybox.Lang;

// State of one kind of fetched data, shown as a colored dot next to it.
module FetchStatus {
    enum Status {
        WAITING, // Not fetched yet
        CURRENT, // Up to date
        STALE, // Still shown, but the latest fetch failed or the data is getting old
        MISSING // Fetched, but there is nothing to show
    }

    function resolve(isShown as Boolean, isCurrent as Boolean, isAttempted as Boolean) as Status {
        if (isShown) {
            return isCurrent ? CURRENT : STALE;
        }
        return isAttempted ? MISSING : WAITING;
    }

    // Stored as the response code when the background process did not report back. Not used by HTTP or Garmin.
    const NO_REPLY = 1;
    // Fetches are at most 20 minutes apart, and a missed one is scheduled again after 5 minutes.
    const NOT_FETCHING_SECONDS = 30 * 60;

    // Short reason for late or missing data, or null if the fetches work, such as when only the
    // station is late. code is the response code of the latest fetch, or null if it is not known.
    function problem(code as Number?, hasFailed as Boolean, isPhoneConnected as Boolean,
            sinceAttempt as Number) as String? {
        if (!isPhoneConnected) {
            return "no phone";
        }
        if (sinceAttempt > NOT_FETCHING_SECONDS) {
            return "no fetch";
        }
        if (!hasFailed || code == null) {
            return null;
        }
        switch (code) {
            case 200:
                return "no data";
            case NO_REPLY:
                return "no reply";
            case Communications.BLE_CONNECTION_UNAVAILABLE:
                // The phone was away during the fetch but is connected again.
                return "retrying";
            default:
                return "error " + code;
        }
    }

    function color(status as Status) as Number {
        switch (status) {
            case CURRENT:
                return 0x00C950;
            case STALE:
                return 0xFDC700;
            case MISSING:
                return 0xFB2C36;
            default:
                return 0x777777;
        }
    }
}
