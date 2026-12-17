package com.steveglanz.horders;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // Back from a phone call (roadmap batch 8 step 7): Android's WebView keeps document.visibilityState "visible" when the
    // app goes to the background (16 Dec 2026, emulator run 49889893170: HOME put the launcher in front, the page stayed
    // visible and the delve unpaused). So the app tells the page itself; client/main.ts pauses and saves the delve on
    // "horders:hidden", as it does on a visibilitychange to hidden.
    @Override
    public void onPause() {
        super.onPause();
        if (bridge != null) bridge.triggerDocumentJSEvent("horders:hidden");
    }

    @Override
    public void onResume() {
        super.onResume();
        if (bridge != null) bridge.triggerDocumentJSEvent("horders:shown");
    }
}
