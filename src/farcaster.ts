/* Farcaster Mini App hook: when TobyVerse is opened INSIDE a Farcaster client (an iframe or the mobile webview),
   hide the client's splash screen once the Start Menu is up. Everywhere else (normal browsers, installed PWA,
   Playwright) this does nothing at all: no import, no network, no timers, no console output. */
export function initFarcaster(): void {
  try {
    const w = window as any;
    const embedded = window.parent !== window || !!w.ReactNativeWebView;
    if (!embedded) return;
    import('@farcaster/miniapp-sdk').then(async ({ sdk }) => {
      try {
        if (!(await sdk.isInMiniApp())) return;     // an iframe on some other site: leave it alone
        const t0 = Date.now();
        await new Promise<void>(res => { const id = setInterval(() => { if (w.__startMenu?.on || Date.now() - t0 > 6000) { clearInterval(id); res(); } }, 150); });
        await sdk.actions.ready();
      } catch { /* the host's splash timing must never affect play */ }
    }).catch(() => { /* SDK chunk unavailable: the game runs as normal */ });
  } catch { /* never block the game */ }
}
