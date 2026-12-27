import Toybox.Application;
import Toybox.Application.Storage;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;

// Watch faces can make web requests only in the background process (64 kB of memory).
// The original APIs are too large for it, so worker/ relays the data. Everything that is due
// is fetched with one request. Exits with the response, or with the error code as a number.
(:background)
class FetchService extends System.ServiceDelegate {
    function initialize() {
        ServiceDelegate.initialize();
    }

    function onTemporalEvent() as Void {
        var now = Time.now().value();
        var params = {} as Dictionary<Object, Object>;
        var location = Storage.getValue("location");
        if (location instanceof String && DueTimes.isDue("temperatureDue", now)) {
            params["location"] = location;
        }
        if (DueTimes.isDue("pricesDue", now)) {
            params["prices"] = "1";
        }
        Communications.makeWebRequest(
            "https://emface.esamatti.workers.dev/watch",
            params,
            {
                :method => Communications.HTTP_REQUEST_METHOD_GET,
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onResponse)
        );
    }

    function onResponse(code as Number, data as Dictionary or String or Null) as Void {
        if (code == 200 && data instanceof Dictionary) {
            Background.exit(data as Dictionary<PropertyKeyType, PropertyValueType>);
        } else {
            Background.exit(code);
        }
    }
}

// When to fetch each kind of data. Written in the foreground and read in the background too.
(:background)
module DueTimes {
    function isDue(key as String, now as Number) as Boolean {
        var due = Storage.getValue(key);
        // The system may start the event slightly early.
        return due instanceof Number && due <= now + 30;
    }
}
