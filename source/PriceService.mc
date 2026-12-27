import Toybox.Application;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.System;

// Watch faces can make web requests only in the background process (64 kB of memory).
// The API of porssisahko.net is too large for it, so worker/ relays the prices.
// Exits with the price dictionary, or with the error code as a number.
(:background)
class PriceService extends System.ServiceDelegate {
    function initialize() {
        ServiceDelegate.initialize();
    }

    function onTemporalEvent() as Void {
        Communications.makeWebRequest(
            "https://emface.esamatti.workers.dev/prices",
            null,
            {
                :method => Communications.HTTP_REQUEST_METHOD_GET,
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onResponse)
        );
    }

    function onResponse(code as Number, data as Dictionary or String or Null) as Void {
        if (code != 200) {
            Background.exit(code);
            return;
        }
        Background.exit(PriceData.isValid(data) ? data as Dictionary<PropertyKeyType, PropertyValueType> : 0);
    }
}
