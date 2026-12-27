import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

class EmfaceView extends WatchUi.WatchFace {
    private var _lowPower as Boolean = false;
    private var _hello as String = "";

    function initialize() {
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _hello = WatchUi.loadResource(Rez.Strings.Hello) as String;
    }

    // Called every second while the watch is active, once a minute in low power mode.
    function onUpdate(dc as Dc) as Void {
        var clock = System.getClockTime();
        var time = Lang.format("$1$:$2$", [clock.hour.format("%02d"), clock.min.format("%02d")]);
        var x = dc.getWidth() / 2;
        var y = dc.getHeight() / 2;
        var center = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;

        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();

        if (_lowPower) {
            // AMOLED always-on: keep few pixels lit and move them every minute to avoid burn-in.
            dc.setColor(Graphics.COLOR_DK_GRAY, Graphics.COLOR_TRANSPARENT);
            dc.drawText(x, y + (clock.min % 5 - 2) * 12, Graphics.FONT_LARGE, time, center);
            return;
        }

        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, Graphics.FONT_NUMBER_HOT, time, center);
        dc.setColor(Graphics.COLOR_BLUE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, dc.getHeight() * 3 / 4, Graphics.FONT_SMALL, _hello, center);
    }

    function onEnterSleep() as Void {
        _lowPower = true;
        WatchUi.requestUpdate();
    }

    function onExitSleep() as Void {
        _lowPower = false;
        WatchUi.requestUpdate();
    }
}
