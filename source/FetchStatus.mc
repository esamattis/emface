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
