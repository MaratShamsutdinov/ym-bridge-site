// The Google tag is loaded in basic consent mode, only after an affirmative choice.
(() => {
  const measurementId = document.currentScript?.dataset.measurementId;
  if (location.origin !== 'https://www.ym-bridge.mytunnel.us.com' || !/^G-[A-Z0-9]+$/.test(measurementId || '') ||
      window.ymLanguageRedirect) return;

  const preferenceKey = 'ym-site-analytics-ga4-v1';
  const storeId = 'cjemkikpabifhldcdkopinpejahljcin';
  const disableKey = 'ga-disable-' + measurementId;
  const denied = {
    analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  };
  const banner = document.querySelector('[data-analytics-banner]');
  if (!banner) return;
  let choice;
  let previousPage = '';
  let script;
  let loaded = false;
  let loadFailed = false;
  const pending = [];
  let active = false;
  let settingsButton;
  try { choice = localStorage.getItem(preferenceKey); } catch { /* Per-page choice still works. */ }

  function send(...args) {
    if (loaded) window.gtag(...args);
    else if (!loadFailed) pending.push(args);
  }

  function pageview() {
    const canonical = document.querySelector('link[rel="canonical"]');
    if (!active || !canonical || window.ymLanguageRedirect) return;
    const page = new URL(canonical.href);
    if (page.origin !== location.origin || previousPage === page.href) return;
    const first = !previousPage;
    const referrer = previousPage || firstReferrer();
    previousPage = page.href;
    // Include campaign tags, discard hashes and unrelated query parameters.
    const current = new URL(location.href);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
      const value = current.searchParams.get(key);
      if (value && /^[\p{L}\p{N} _.,~-]{1,120}$/u.test(value)) page.searchParams.set(key, value);
    }
    const context = {
      page_location: page.href,
      page_referrer: referrer,
      page_title: document.querySelector('meta[property="og:title"]')?.content || document.title,
    };
    // The tag can otherwise fall back to the full browser URL for its event defaults.
    send('set', context);
    send('config', measurementId, {
      ...context, update: !first, send_page_view: false,
      cookie_domain: location.hostname, allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    send('event', 'page_view', {send_to: measurementId});
  }

  function firstReferrer() {
    try {
      const url = new URL(document.referrer);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.origin + '/';
    } catch { /* Direct visit. */ }
    return '';
  }

  function start() {
    if (active) return;
    active = true;
    window[disableKey] = false;
    if (!script) {
      window.dataLayer ||= [];
      window.gtag ||= function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', denied);
      // Limit cookies to the documentation host before the tag initializes.
      window.gtag('set', 'cookie_domain', location.hostname);
      // Suppress gtag's implicit startup view before running the SDK bootstrap.
      window.gtag('set', 'send_page_view', false);
      window.gtag('js', new Date());
      script = document.createElement('script');
      script.async = true;
      script.referrerPolicy = 'origin';
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
      // Keep measurements out of Google's queue until the SDK is ready. A visitor can
      // withdraw consent during the download, in which case pending events are discarded.
      script.onload = () => {
        loaded = true;
        for (const args of pending.splice(0)) window.gtag(...args);
      };
      script.onerror = () => {
        loadFailed = true;
        pending.length = 0;
      };
      document.head.append(script);
    }
    send('consent', 'update', {...denied, analytics_storage: 'granted'});
    pageview();
  }

  function update(value) {
    choice = value;
    banner.hidden = value === 'allow' || value === 'decline';
    if (value === 'allow') {
      start();
    } else if (active) {
      active = false;
      previousPage = '';
      window[disableKey] = true;
      pending.length = 0;
      if (loaded) window.gtag('consent', 'update', denied);
      for (const name of ['_ga', '_ga_' + measurementId.slice(2)]) {
        document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + location.hostname + '; Secure; SameSite=Lax';
      }
    }
  }

  function storeClick(event) {
    const link = event.target.closest?.('a[href]');
    if (!active || !link || event.defaultPrevented || link.closest('[data-i18n-html="support.contactBody"]')) return;
    const url = new URL(link.href, location.href);
    if (url.origin === 'https://chromewebstore.google.com' && url.pathname.startsWith('/detail/') &&
        url.pathname.split('/').filter(Boolean).at(-1) === storeId) {
      send('event', 'install_click', {send_to: measurementId, site_language: document.documentElement.lang});
    }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-analytics-settings], [data-analytics-choice]');
    if (button?.hasAttribute('data-analytics-settings')) {
      settingsButton = button;
      banner.hidden = false;
      banner.querySelector('[data-analytics-choice]')?.focus();
    } else if (button) {
      const next = button.dataset.analyticsChoice;
      if (next !== 'allow' && next !== 'decline') return;
      try { localStorage.setItem(preferenceKey, next); } catch { /* Keep in memory. */ }
      update(next);
      if (settingsButton?.isConnected) settingsButton.focus();
      settingsButton = null;
    } else if (event.button === 0) {
      storeClick(event);
    }
  }, true);
  document.addEventListener('auxclick', event => { if (event.button === 1) storeClick(event); }, true);
  document.addEventListener('ym:pageview', pageview);
  window.addEventListener('storage', event => {
    if (event.key === preferenceKey || event.key === null) update(event.newValue);
  });
  // A page restored from the back/forward cache may have missed a withdrawal.
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    try { update(localStorage.getItem(preferenceKey)); } catch { update(null); }
  });
  update(choice);
})();
