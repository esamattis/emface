import Toybox.Application;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Loaded in the background process too, so keep the foreground parts out of initialize().
(:background)
class EmfaceApp extends Application.AppBase {
    private var _fetcher as Fetcher?;

    function initialize() {
        AppBase.initialize();
    }

    (:typecheck(disableBackgroundCheck))
    function getInitialView() as [Views] or [Views, InputDelegates] {
        var view = new EmfaceView(fetcher());
        return [view, new EmfaceDelegate(view)];
    }

    function getServiceDelegate() as [ServiceDelegate] {
        return [new FetchService()];
    }

    // Runs in the foreground, also at the next start if the fetch ended when the face was closed.
    (:typecheck(disableBackgroundCheck))
    function onBackgroundData(data as PersistableType) as Void {
        fetcher().onFetched(data);
        WatchUi.requestUpdate();
    }

    (:typecheck(disableBackgroundCheck))
    private function fetcher() as Fetcher {
        var fetcher = _fetcher;
        if (fetcher == null) {
            fetcher = new Fetcher();
            _fetcher = fetcher;
        }
        return fetcher;
    }
}
