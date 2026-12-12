// =============================================
// main.tsx - Application entrypoint and local font imports
// =============================================
import "@fontsource-variable/literata";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "@fontsource-variable/nunito-sans";
import "@fontsource-variable/pixelify-sans";
import "@/styles/tokens.css";
import "@/styles/app.css";
import "@/styles/scenes.css";
import "@/styles/studio.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Lantern root element (#root) was not found.");
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("Service worker registration skipped:", error);
    });
  });
}
