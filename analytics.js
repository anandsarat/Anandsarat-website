// Basic consent mode. No Google code or queued events before a visitor opts in.
(() => {
  "use strict";
  const origin = "https://anandsarat.com";
  const paths = new Map([
    ["/", "general"], ["/index.html", "general"],
    ["/business-consulting.html", "consulting"],
    ["/executive-leadership-training.html", "executive"],
    ["/hr-services.html", "hr-services"]
  ]);
  if (location.origin !== origin || !paths.has(location.pathname)) return;
  const pathname = location.pathname === "/index.html" ? "/" : location.pathname;

  const id = "G-2GWJT8HVRM";
  const key = "anand.analytics.v1";
  const disable = "ga-disable-" + id;
  const lifetime = 180 * 86400;
  const notice = document.querySelector("#analytics-choice");
  const settings = document.querySelector("#privacy");
  const footerLink = document.querySelector("footer .privacy-link");
  const feedback = document.querySelector("#privacy-feedback");
  const protectedBrowser = navigator.globalPrivacyControl === true;
  let enabled = false;
  let configured = false;
  let loader;
  let measured = false;
  let stop;
  let expires;
  let clearTimer;

  function readChoice() {
    if (protectedBrowser) return "no";
    try {
      const choice = JSON.parse(localStorage.getItem(key));
      if (choice && choice.until > Date.now() && choice.until <= Date.now() + lifetime * 1000 &&
          ["yes", "no"].includes(choice.answer)) {
        expires = choice.until;
        return choice.answer;
      }
    } catch { /* Private browsers can deny access. Default to off. */ }
    return null;
  }

  function forgetCookies() {
    try {
      for (const name of ["_ga", "_ga_" + id.slice(2)]) {
        for (const scope of ["", "; Domain=anandsarat.com"]) {
          document.cookie = name + "=; Max-Age=0; Path=/; Secure; SameSite=Lax" + scope;
        }
      }
    } catch { /* Storage can be blocked by browser settings. */ }
  }

  // Attribute known public sources without sending arbitrary paths, search terms,
  // fragments, campaigns or referring hostnames supplied by visitors.
  function referral() {
    if (!document.referrer) return "";
    const host = new URL(document.referrer).hostname;
    for (const domain of ["gemini.google.com", "copilot.microsoft.com",
      "google.com", "google.co.in", "bing.com", "duckduckgo.com",
      "linkedin.com", "instagram.com", "facebook.com", "chatgpt.com", "perplexity.ai",
      "claude.ai"]) {
      if (host === domain || host.endsWith("." + domain)) return "https://" + domain + "/";
    }
    return "";
  }
  const page = {page_location:origin + pathname, page_referrer:referral()};
  function tag() { window.dataLayer.push(arguments); }
  function send(name, fields = {}) {
    if (enabled) tag("event", name, {send_to:id, ...page, ...fields});
  }
  function start() {
    window[disable] = false;
    if (!configured) {
      window.dataLayer = window.dataLayer || [];
      tag("consent", "default", {
        analytics_storage:"granted", ad_storage:"denied",
        ad_user_data:"denied", ad_personalization:"denied"
      });
      // A stream can initialise its destination before config. Set privacy
      // defaults before js as well, so even its first hit has clean URLs.
      const defaults = {
        ...page, send_page_view:false,
        allow_google_signals:false, allow_ad_personalization_signals:false,
        cookie_expires:lifetime, cookie_update:false, cookie_flags:"SameSite=Lax;Secure"
      };
      tag("set", defaults);
      tag("js", new Date());
      tag("config", id, defaults);
      configured = true;
    } else {
      tag("consent", "update", {analytics_storage:"granted"});
    }
    if (!measured) {
      send("page_view");
      measured = true;
    }
    if (!loader) {
      loader = document.createElement("script");
      loader.async = true;
      loader.referrerPolicy = "no-referrer";
      loader.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
      document.head.appendChild(loader);
    }
    stop = observeEngagement();
  }

  function sync(answer) {
    notice.hidden = answer !== null;
    const allow = answer === "yes" && !protectedBrowser;
    clearTimeout(clearTimer);
    if (allow && expires) {
      // Browsers cap long timers. Recheck rather than scheduling a 180-day timeout.
      clearTimer = setTimeout(() => sync(readChoice()), Math.min(86400000, expires - Date.now()));
    }
    if (allow === enabled) return;
    enabled = allow;
    if (enabled) start();
    else {
      window[disable] = true;
      stop?.();
      tag("consent", "update", {analytics_storage:"denied"});
      forgetCookies();
    }
  }

  function choose(answer) {
    const fromDialog = settings.open;
    if (fromDialog) settings.close();
    expires = Date.now() + lifetime * 1000;
    try {
      localStorage.setItem(key, JSON.stringify({answer, until:expires}));
    } catch {
      // This decision remains effective for the current page only.
      expires = null;
    }
    const fromNotice = notice.contains(document.activeElement) || (!notice.hidden && !fromDialog);
    sync(answer);
    if (fromNotice) document.querySelector(".hero-action a, .guide-cover a").focus({preventScroll:true});
    feedback.textContent = enabled ? "Analytics allowed." : "Analytics off.";
  }

  footerLink.hidden = false;
  for (const button of document.querySelectorAll(".privacy-link")) {
    button.addEventListener("click", () => {
      settings.querySelector("#cookie-state").textContent = protectedBrowser
        ? "Your browser’s privacy signal has turned analytics off."
        : enabled ? "Analytics is on. Choose Decline to turn it off." : "Analytics is off.";
      settings.querySelector(".cookie-actions").hidden = protectedBrowser;
      settings.showModal();
    });
  }
  settings.querySelector(".privacy-close").addEventListener("click", () => settings.close());
  for (const button of document.querySelectorAll("[data-choice]")) {
    button.addEventListener("click", () => choose(button.dataset.choice));
  }
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) sync(readChoice());
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) sync(readChoice());
  });
  window[disable] = true;
  const initial = readChoice();
  if (initial !== "yes") forgetCookies();
  sync(initial);

  function observeEngagement() {
    const controller = new AbortController();
    const options = {signal:controller.signal};
    const topics = ["consulting", "executive", "hr-services", "individual", "managers", "teams"];
    const topic = value => topics.includes(value) ? value : "general";
    const services = new Map([["#consulting", "consulting"], ["#leadership", "executive"], ["#hr-services", "hr-services"]]);
    // Only an explicit enquiry or form choice establishes an area of interest.
    let area = paths.get(pathname);
    const track = document.querySelector('.brief select[name="track"]');
    track?.addEventListener("change", () => { area = topic(track.value); }, options);
    document.addEventListener("click", event => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const item = event.target.closest("a, button, summary");
      if (!item) return;
      const method = item.matches("#email-anand, #open-email") ? "email"
        : item.matches('#contact a[href^="tel:"]') ? "phone"
        : item.matches('#contact a[href^="https://wa.me/"]') ? "whatsapp" : null;
      if (method) {
        send("contact_click", {contact_method:method, enquiry_topic:area});
      } else if (item.matches('a[href="#contact"]')) {
        if (item.hasAttribute("data-enquiry")) area = topic(item.dataset.enquiry);
        send("enquiry_start", {enquiry_topic:area});
      } else if (pathname === "/" && services.has(item.hash)) {
        send("service_select", {enquiry_topic:services.get(item.hash)});
      } else if (item.matches('a') && item.origin === origin && paths.has(item.pathname) && paths.get(item.pathname) !== "general") {
        send("service_select", {enquiry_topic:paths.get(item.pathname)});
      } else if (item.matches(".file-tabs [data-filter]")) {
        send("track_filter", {enquiry_topic:item.dataset.filter === "all" ? "all" : topic(item.dataset.filter)});
      } else if (item.matches(".print-steps [data-phase]")) {
        send("approach_step");
      } else if (item.matches(".practice summary") && !item.parentElement.open) {
        send("practice_open");
      } else if (item.matches("#form-heading") && !item.parentElement.open) {
        send("brief_open", {enquiry_topic:area});
      }
    }, options);

    // Count attention only after consent, once per chapter, with a short dwell.
    const pending = new Map();
    let observer;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(entries => {
        for (const {target, isIntersecting} of entries) {
          clearTimeout(pending.get(target));
          pending.delete(target);
          if (!isIntersecting) continue;
          pending.set(target, setTimeout(() => {
            pending.delete(target);
            if (!document.hidden) {
              send("section_view", {site_section:target.id || "anand"});
              observer.unobserve(target);
            }
          }, 750));
        }
      }, {rootMargin:"-" + Math.round(innerHeight * .25) + "px 0px"});
      // The #anand wrapper also contains Services. Observe only its introduction.
      for (const section of document.querySelectorAll("#anand .profile-intro, #work, #learning, #approach, #tracks, #endorsements, #contact")) {
        observer.observe(section);
      }
    }

    const depth = () => (scrollY + innerHeight) / document.documentElement.scrollHeight * 100;
    const steps = [25, 50, 75, 90].filter(step => step > depth());
    let frame = 0;
    window.addEventListener("scroll", () => {
      if (frame || !steps.length) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const current = depth();
        while (current >= steps[0]) send("scroll_depth", {percent_scrolled:steps.shift()});
      });
    }, {...options, passive:true});
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
      observer?.disconnect();
      pending.forEach(timer => clearTimeout(timer));
    };
  }
})();
