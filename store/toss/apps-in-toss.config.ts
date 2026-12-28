import { defineConfig } from "@apps-in-toss/web-framework/config";

export default defineConfig({
  appName: "sugar-castle",
  brand: { primaryColor: "#3182F6" },
  navigationBar: { withBackButton: true, withHomeButton: false, withTitle: true, transparentBackground: false },
  webView: { bounces: false, pullToRefreshEnabled: false, overScrollMode: "never", allowsBackForwardNavigationGestures: false },
  permissions: [],
  webBundleDir: "dist",
});
