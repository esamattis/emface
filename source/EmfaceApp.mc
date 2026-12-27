import Toybox.Application;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Loaded in the background process too, so keep the foreground parts out of initialize().
(:background)
class EmfaceApp extends Application.AppBase {
    private var _prices as PriceStore?;

    function initialize() {
        AppBase.initialize();
    }

    (:typecheck(disableBackgroundCheck))
    function getInitialView() as [Views] or [Views, InputDelegates] {
        return [new EmfaceView(prices())];
    }

    function getServiceDelegate() as [ServiceDelegate] {
        return [new PriceService()];
    }

    // Runs in the foreground, also at the next start if the fetch ended when the face was closed.
    (:typecheck(disableBackgroundCheck))
    function onBackgroundData(data as PersistableType) as Void {
        prices().onFetched(data);
        WatchUi.requestUpdate();
    }

    (:typecheck(disableBackgroundCheck))
    private function prices() as PriceStore {
        var prices = _prices;
        if (prices == null) {
            prices = new PriceStore();
            _prices = prices;
        }
        return prices;
    }
}
