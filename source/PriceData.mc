import Toybox.Lang;

// Prices as the Worker sends them and as they are cached:
// {"start" => slot, "prices" => [c/kWh or null, ...]}, where a slot is the number of
// 15 minute periods since the Unix epoch.
(:background)
module PriceData {
    const SLOT_SECONDS = 900;

    function isValid(data as Object?) as Boolean {
        if (!(data instanceof Dictionary)) {
            return false;
        }
        var prices = data["prices"];
        if (!(data["start"] instanceof Number) || !(prices instanceof Array) || prices.size() == 0) {
            return false;
        }
        for (var i = 0; i < prices.size(); i++) {
            var price = prices[i];
            if (price != null && !(price instanceof Number || price instanceof Float || price instanceof Double)) {
                return false;
            }
        }
        return true;
    }
}
