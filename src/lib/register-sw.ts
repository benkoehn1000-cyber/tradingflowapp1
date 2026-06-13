export async function registerSW() {
  if (typeof window === "undefined") return;

  const hostname = window.location.hostname;
  const refused =
    !import.meta.env.PROD ||
    window.self !== window.top ||
    hostname.startsWith("id-preview--") ||
    hostname.startsWith("preview--") ||
    hostname === "lovableproject.com" ||
    hostname.endsWith(".lovableproject.com") ||
    hostname === "lovableproject-dev.com" ||
    hostname.endsWith(".lovableproject-dev.com") ||
    hostname === "beta.lovable.dev" ||
    hostname.endsWith(".beta.lovable.dev") ||
    window.location.search.includes("sw=off");

  if (refused) {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map((reg) => {
          const scriptUrl = reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || "";
          if (scriptUrl.endsWith("/sw.js") || scriptUrl.endsWith("/service-worker.js")) {
            return reg.unregister();
          }
        })
      );
    }
    return;
  }

  if ("serviceWorker" in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      regs.map((reg) => {
        const scriptUrl = reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || "";
        if (scriptUrl.endsWith("/sw.js") || scriptUrl.endsWith("/service-worker.js")) {
          return reg.unregister();
        }
      })
    );

    if ("Notification" in window && Notification.permission === "granted") {
      await navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
    }
  }
}
