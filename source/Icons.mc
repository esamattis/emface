import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;

// Small icons, drawn with the current color unless told otherwise. x and y are the center.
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

    // The weather of the day in its own colors, about 32 pixels wide and high.
    function drawWeather(dc as Dc, x as Number, y as Number, weather as String) as Void {
        if (weather.equals("sun")) {
            drawSun(dc, x, y, 8);
        } else if (weather.equals("cloud")) {
            drawSun(dc, x + 5, y - 5, 6);
            // A gap between the sun and the cloud.
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(x - 2, y + 1, 10);
            drawWeatherCloud(dc, x - 2, y + 6);
        } else {
            drawWeatherCloud(dc, x, y - 4);
            if (weather.equals("rain")) {
                drawDrop(dc, x - 8, y + 9);
                drawDrop(dc, x, y + 9);
                drawDrop(dc, x + 8, y + 9);
            } else if (weather.equals("snow")) {
                drawFlake(dc, x - 8, y + 8);
                drawFlake(dc, x, y + 13);
                drawFlake(dc, x + 8, y + 8);
            } else {
                drawDrop(dc, x - 6, y + 9);
                drawFlake(dc, x + 3, y + 13);
                drawFlake(dc, x + 8, y + 7);
            }
        }
    }

    function drawSun(dc as Dc, x as Number, y as Number, radius as Number) as Void {
        dc.setColor(0xFFD230, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(x, y, radius);
        dc.setPenWidth(3);
        for (var i = 0; i < 8; i++) {
            var angle = i * Math.PI / 4;
            var cos = Math.cos(angle);
            var sin = Math.sin(angle);
            dc.drawLine(x + (radius + 3) * cos, y + (radius + 3) * sin, x + (radius + 7) * cos, y + (radius + 7) * sin);
        }
        dc.setPenWidth(1);
    }

    function drawWeatherCloud(dc as Dc, x as Number, y as Number) as Void {
        dc.setColor(0xB0B8C0, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(x - 8, y, 6);
        dc.fillCircle(x, y - 4, 8);
        dc.fillCircle(x + 9, y + 1, 5);
        dc.fillRectangle(x - 8, y - 1, 17, 7);
    }

    function drawDrop(dc as Dc, x as Number, y as Number) as Void {
        dc.setColor(0x51A2FF, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(3);
        dc.drawLine(x + 2, y - 4, x - 2, y + 5);
        dc.setPenWidth(1);
    }

    function drawFlake(dc as Dc, x as Number, y as Number) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(x, y, 2);
    }

    function drawRoad(dc as Dc, x as Number, y as Number) as Void {
        dc.fillPolygon([[x - 4, y - 9], [x + 4, y - 9], [x + 10, y + 9], [x - 10, y + 9]]);
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(x - 1, y - 7, 2, 4);
        dc.fillRectangle(x - 1, y - 1, 2, 4);
        dc.fillRectangle(x - 1, y + 5, 3, 4);
    }
}
