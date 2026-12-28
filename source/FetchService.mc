import Toybox.Application;
import Toybox.Application.Storage;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;

// Watch faces can make web requests only in the background process (64 kB of memory).
// The original APIs are too large for it, so worker/ relays the data. Everything that is due
// is fetched with one request.
//
// The Worker lets in only requests with the token. scripts/build.mts compiles the token and the address
// of the Worker into the face.
//
// Exits with {"time" => when the fetch started, "code" => response code}, and "temperature", "forecast"
// and "prices" if they were asked for. "noStation" comes with the temperature and is true if there is no
// station nearby. All of them are null if they could not be fetched. "car" comes with every
// response, and is null if the Worker does not know the car. The face may be
// closed, for example during an activity, and get the result hours later.
(:background)
class FetchService extends System.ServiceDelegate {
    private var _result as Dictionary<PropertyKeyType, PropertyValueType> = {};

    function initialize() {
        ServiceDelegate.initialize();
    }

    function onTemporalEvent() as Void {
        var now = Time.now().value();
        _result["time"] = now;
        var params = {} as Dictionary<Object, Object>;
        var location = Storage.getValue("location");
        if (location instanceof String && DueTimes.isDue("temperatureDue", now)) {
            params["location"] = location;
            _result["temperature"] = null;
            _result["noStation"] = null;
            _result["forecast"] = null;
        }
        if (DueTimes.isDue("pricesDue", now)) {
            params["prices"] = "1";
            _result["prices"] = null;
        }
        if (params.isEmpty()) {
            Background.exit(_result);
            return;
        }
        Communications.makeWebRequest(
            Worker.URL + "/watch",
            params,
            {
                :method => Communications.HTTP_REQUEST_METHOD_GET,
                :headers => { "Authorization" => "Bearer " + Token.WATCH },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onResponse)
        );
    }

    function onResponse(code as Number, data as Dictionary or String or Null) as Void {
        _result["code"] = code;
        if (code == 200 && data instanceof Dictionary) {
            copy(data, "temperature");
            copy(data, "noStation");
            copy(data, "forecast");
            copy(data, "prices");
            _result["car"] = data["car"] as PropertyValueType;
        }
        Background.exit(_result);
    }

    private function copy(data as Dictionary, key as String) as Void {
        if (_result.hasKey(key)) {
            _result[key] = data[key] as PropertyValueType;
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
