/* global self, importScripts */
importScripts("/cm-controller/controller.sw.js");

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const controller = globalThis.$scramjetController;
  if (controller && typeof controller.shouldRoute === "function" && controller.shouldRoute(event)) {
    event.respondWith(controller.route(event));
  }
});
