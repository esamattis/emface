import Toybox.Graphics;
import Toybox.Lang;

// Small icons drawn with the current color. x and y are the center.
module Icons {
    const SIZE = 20;

    function drawBell(dc as Dc, x as Number, y as Number) as Void {
        dc.fillCircle(x, y - 8, 2);
        dc.fillCircle(x, y - 2, 6);
        dc.fillRectangle(x - 6, y - 2, 13, 6);
        dc.fillPolygon([[x - 6, y + 2], [x + 6, y + 2], [x + 9, y + 6], [x - 9, y + 6]]);
        dc.fillCircle(x, y + 8, 2);
    }

    // The source of the weather: a cloud for FMI and a road for the road stations of Digitraffic.
    function drawSource(dc as Dc, x as Number, y as Number, source as String) as Void {
        if (source.equals("fmi")) {
            drawCloud(dc, x, y);
        } else {
            drawRoad(dc, x, y);
        }
    }

    function drawCloud(dc as Dc, x as Number, y as Number) as Void {
        dc.fillCircle(x - 5, y + 2, 5);
        dc.fillCircle(x, y - 2, 6);
        dc.fillCircle(x + 6, y + 3, 4);
        dc.fillRectangle(x - 5, y + 1, 12, 7);
    }

    function drawRoad(dc as Dc, x as Number, y as Number) as Void {
        dc.fillPolygon([[x - 4, y - 9], [x + 4, y - 9], [x + 10, y + 9], [x - 10, y + 9]]);
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(x - 1, y - 7, 2, 4);
        dc.fillRectangle(x - 1, y - 1, 2, 4);
        dc.fillRectangle(x - 1, y + 5, 3, 4);
    }
}
