import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Touch and hold is the only touch event that a watch face gets on the vívoactive 5.
class EmfaceDelegate extends WatchUi.WatchFaceDelegate {
    private var _view as EmfaceView;

    function initialize(view as EmfaceView) {
        WatchFaceDelegate.initialize();
        _view = view;
    }

    // The upper half switches to the forecast and the lower half fetches.
    function onPress(event as ClickEvent) as Boolean {
        if (event.getCoordinates()[1] < System.getDeviceSettings().screenHeight / 2) {
            _view.toggleForecast();
        } else {
            _view.requestFetch();
        }
        return true;
    }
}
