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

    // Only the lower half, where the weather is. The upper half is left for the menu of the watch.
    function onPress(event as ClickEvent) as Boolean {
        if (event.getCoordinates()[1] < System.getDeviceSettings().screenHeight / 2) {
            return false;
        }
        _view.toggleForecast();
        return true;
    }
}
