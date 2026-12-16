(() => {
  "use strict";

  const one = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const gsap = window.gsap;
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const animate = () => gsap && motion.matches;

  // Let the initial fragment land before enabling smooth link navigation.
  // A scroll recalculation on load can otherwise interrupt a direct visit.
  if (location.hash) {
    const root = document.documentElement;
    root.classList.add("landing");
    window.addEventListener("pageshow", () => {
      requestAnimationFrame(() => root.classList.remove("landing"));
    }, {once:true});
  }

  // The anchor keeps its original hit area through the turn. The exposed
  // reverse face also belongs to that link, including its outer edges.
  const prints = all(".study");
  const covers = all(".spread .position");
  const flipCards = [...covers, ...prints];
  let turned = null;
  let hoverTimer;
  function cancelPreview() {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  }

  function showBack(card = null) {
    cancelPreview();
    if (turned === card) return;
    turned?.classList.remove("turned");
    turned = card;
    turned?.classList.add("turned");
  }

  for (const card of flipCards) {
    const isLink = card.matches("a");
    if (!isLink) {
      // Keep the same exercise in a disclosure for keyboard and screen reader access.
      const exercise = card.closest(".lesson").querySelector(".practice");
      card.querySelector(".print-copy").textContent = exercise.querySelector("p").textContent;
    }
    card.classList.add("flippable");
    let touch = false;
    // Only deliberate pointer motion starts a preview. Scrolling new cards
    // under a stationary cursor should leave the question facing up.
    let dismissed = false;
    card.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse" || dismissed || turned === card || hoverTimer) return;
      hoverTimer = setTimeout(() => showBack(card), 110);
    });
    card.addEventListener("pointerleave", event => {
      if (event.pointerType !== "mouse") return;
      dismissed = false;
      cancelPreview();
      if (card === turned) showBack();
    });
    card.addEventListener("pointerdown", event => {
      touch = event.pointerType === "touch" || event.pointerType === "pen";
    });
    card.addEventListener("pointercancel", () => { touch = false; });
    card.addEventListener("focus", () => {
      if (card.matches(":focus-visible")) showBack(card);
    });
    card.addEventListener("blur", () => {
      if (turned === card) showBack();
    });
    card.addEventListener("click", event => {
      const tap = event.detail > 0 && (touch || event.pointerType === "touch");
      touch = false;
      if (!isLink) {
        dismissed = turned === card && !tap;
        showBack(turned === card ? null : card);
      } else if (tap && turned !== card) {
        // First tap reveals the description. The next follows the original link.
        event.preventDefault();
        showBack(card);
      } else {
        showBack();
      }
    });
  }
  document.addEventListener("pointerdown", event => {
    if (turned && !turned.contains(event.target)) showBack();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") showBack();
  });
  if ("IntersectionObserver" in window) {
    const offscreen = new IntersectionObserver(entries => {
      if (entries.some(entry => !entry.isIntersecting && entry.target === turned)) showBack();
    });
    flipCards.forEach(el => offscreen.observe(el));
  }

  const menu = one(".menu");
  const mast = one(".mast");
  const compact = matchMedia("(max-width:760px)");
  const nav = one("#navigation");
  function showMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.querySelector("span").textContent = open ? "Close" : "Menu";
  }
  menu.hidden = false;
  menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") !== "true";
    showMenu(open);
    if (open) nav.querySelector("a").focus({preventScroll: true});
  });
  compact.addEventListener("change", () => showMenu(false));
  document.addEventListener("pointerdown", (event) => {
    if (!mast.contains(event.target)) showMenu(false);
  });
  mast.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !mast.contains(event.relatedTarget)) showMenu(false);
  });
  mast.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      showMenu(false);
      menu.focus();
    }
  });

  function onSwipe(el, turn) {
    let origin = null;
    el.addEventListener("touchstart", (e) => {
      origin = e.touches.length === 1 ? e.touches[0] : null;
    }, {passive:true});
    el.addEventListener("touchend", (e) => {
      if (!origin) return;
      const dx = e.changedTouches[0].clientX - origin.clientX;
      const dy = e.changedTouches[0].clientY - origin.clientY;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) turn(dx < 0 ? 1 : -1);
      origin = null;
    }, {passive:true});
  }

  // Leave fragment navigation and scroll restoration native. Mark the entry
  // we're leaving, so Back can resume the keyboard sequence at its source.
  // Returning from a guide can reload the document instead of firing popstate.
  for (const link of all(".service-page h3 a")) {
    link.addEventListener("click", event => {
      if (event.detail || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      history.replaceState({...history.state, guideOrigin:link.parentElement.id}, "");
    });
  }
  window.addEventListener("pageshow", event => {
    if (!history.state?.guideOrigin) return;
    const {guideOrigin, ...state} = history.state;
    history.replaceState(state, "");
    if (event.persisted || performance.getEntriesByType("navigation")[0]?.type === "back_forward") {
      const heading = document.getElementById(guideOrigin);
      heading?.querySelector("a")?.focus({preventScroll:true});
    }
  });
  const origins = all('a[href^="#"]');
  document.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.hash !== location.hash) {
      const origin = event.detail === 0 ? origins.indexOf(link) : -1;
      if (origin >= 0 || history.state?.returnTo != null) {
        history.replaceState({...history.state, returnTo:origin}, "");
      }
    }
    navigationUntil = performance.now() + 1200;
    if (refreshTimer) refreshLayout();
    showMenu(false);
  });
  window.addEventListener("popstate", event => {
    const link = origins[event.state?.returnTo];
    if (!link) return;
    requestAnimationFrame(() => {
      // A collapsed menu or popover must return focus to its opener.
      let target = link;
      if (link.closest("#chapters")) {
        // The scroll listener can still see the former section this frame.
        jump.hidden = false;
        target = jump;
      } else if (compact.matches && nav.contains(link)) {
        target = menu;
      }
      if (target.getClientRects().length) target.focus({preventScroll:true});
    });
  });

  // Everything above the scroll layer also works without the animation library.
  const triggers = window.ScrollTrigger;
  if (gsap && triggers) gsap.registerPlugin(triggers);
  // Recalculating trigger positions writes the scroll offset. Wait for a
  // pending native anchor scroll to finish after a disclosure changes size.
  let refreshTimer, navigationUntil = 0;
  function refreshLayout() {
    if (!triggers || !animate()) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      refreshTimer = 0;
      if (animate()) triggers.refresh();
    }, Math.max(260, navigationUntil - performance.now()));
  }
  window.addEventListener("scroll", () => {
    if (refreshTimer) refreshLayout();
  }, {passive:true});

  // The index mirrors the actual reading order, including the services.
  const popover = one("#chapters");
  const jump = one(".page-index");
  if (typeof popover.showPopover === "function") {
    popover.hidden = false;
    for (const link of nav.querySelectorAll("a")) popover.append(link.cloneNode(true));
    popover.addEventListener("click", event => {
      if (event.target.closest("a")) popover.hidePopover();
    });
    const links = [...popover.querySelectorAll("a")];
    origins.push(...links.filter(link => !origins.includes(link)));
    const sections = links.map(link => one(link.hash));
    const contact = one("#contact");
    const ring = one(".reading-progress");
    const label = one(".index-label");
    const root = document.documentElement;
    const narrow = matchMedia("(max-width:999px)");
    let lastY = 0;
    let goingBack = false;
    let activeIndex = -1;
    function updateIndex() {
      const y = Math.max(0, window.scrollY);
      if (Math.abs(y - lastY) >= 12) {
        goingBack = y < lastY;
        lastY = y;
      }
      const inUse = popover.matches(":popover-open") || jump === document.activeElement;
      const hideOnPhone = narrow.matches && (!goingBack || contact.getBoundingClientRect().top <= innerHeight);
      if (!inUse && (y < innerHeight * .85 || hideOnPhone)) {
        if (!jump.hidden) jump.hidden = true;
        return;
      }
      const max = Math.max(1, root.scrollHeight - innerHeight);
      const current = y >= max - 2 ? links.length - 1 :
        sections.reduce((last, section, i) =>
          section.getBoundingClientRect().top <= innerHeight * .32 ? i : last, 0);
      if (current !== activeIndex) {
        links[activeIndex]?.removeAttribute("aria-current");
        links[current].setAttribute("aria-current", "location");
        label.textContent = links[current].textContent.trim();
        jump.title = "Page index · " + label.textContent;
        activeIndex = current;
      }
      ring.style.strokeDashoffset = 1 - Math.min(1, y / max);
      if (jump.hidden) jump.hidden = false;
    }
    window.addEventListener("scroll", updateIndex, {passive:true});
    window.addEventListener("resize", updateIndex);
    popover.addEventListener("toggle", updateIndex);
    jump.addEventListener("blur", updateIndex);
    if ("ResizeObserver" in window) new ResizeObserver(updateIndex).observe(document.body);
    updateIndex();
  }

  const files = all(".file");
  const folder = one(".files");
  function arrangeFiles() {
    const fits = innerWidth >= 900 && files.every(file => !file.hidden && file.offsetHeight < innerHeight * .79);
    folder.classList.toggle("layered", Boolean(animate() && triggers && fits));
  }
  motion.addEventListener("change", arrangeFiles);
  window.addEventListener("resize", arrangeFiles);

  // The chosen file and the contact card share a printed index number.
  const tabColours = ["#233d2e", "#a03811", "#673d32"];
  function makeTab() {
    const tab = document.createElement("span");
    tab.className = "paper-tab";
    tab.setAttribute("aria-hidden", "true");
    tab.append(document.createElement("b"));
    tab.hidden = true;
    return tab;
  }
  const fileTab = makeTab();
  const contactTab = makeTab();
  const contactCard = one(".contact-card");
  contactCard.append(contactTab);
  let contactInView = false;
  function pressTab(tab) {
    if (tab.hidden || !animate()) return;
    gsap.fromTo(tab, {opacity:0, y:-18, rotation:-7}, {
      opacity:1, y:0, rotation:5, duration:.49, ease:"power3.out",
      overwrite:true, clearProps:"transform,opacity"
    });
  }
  function labelTab(tab, id) {
    const i = files.findIndex(file => file.id === id);
    tab.hidden = i < 0;
    if (i < 0) return;
    tab.firstChild.textContent = String(i + 1).padStart(2, "0");
    tab.style.setProperty("--tint", tabColours[i]);
    if (tab === fileTab) files[i].append(tab);
    if (tab === fileTab || contactInView) pressTab(tab);
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      contactInView = entry.isIntersecting;
      if (contactInView) pressTab(contactTab);
    }, {rootMargin:"0px 0px -5%"}).observe(contactCard);
  }
  motion.addEventListener("change", () => {
    if (animate() || !gsap) return;
    gsap.killTweensOf([fileTab, contactTab]);
    gsap.set([fileTab, contactTab], {clearProps:"transform,opacity"});
  });

  const filters = all("[data-filter]");
  function filterTracks(audience, moving) {
    for (const button of filters) {
      button.setAttribute("aria-pressed", String(button.dataset.filter === audience));
    }
    for (const file of files) {
      file.hidden = audience !== "all" && file.id !== audience;
    }
    const count = files.filter(file => !file.hidden).length;
    labelTab(fileTab, audience);
    one("#track-status").textContent = count === 1 ? one(".file:not([hidden]) h3").textContent : "All three tracks";
    arrangeFiles();
    if (moving && animate()) {
      gsap.fromTo(".file:not([hidden]) > div, .file:not([hidden]) > ul", {y:12},
        {y:0, duration:.42, stagger:.06, ease:"power3.out", overwrite:true, clearProps:"transform"});
    }
    refreshLayout();
  }
  one(".file-tabs").hidden = false;
  for (const button of filters) {
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      filterTracks(button.dataset.filter, true);
    });
  }
  window.addEventListener("hashchange", () => {
    const entry = files.find(file => "#" + file.id === location.hash);
    if (entry?.hidden) {
      filterTracks("all", false);
      entry.scrollIntoView();
    }
  });

  // Select the attributed quote before native fragment navigation, so that
  // direct visits, repeated clicks and Back have the same target.
  const letters = all(".letters-list figure");
  const letterNav = one(".quote-controls");
  let letterIndex = 0;
  function turnLetter(direction, interactive = true) {
    const previous = letters[letterIndex];
    // Skip the reveal on rapid turns. Never queue up unread endorsements.
    const reveal = interactive && direction && animate() &&
      !previous.querySelector("figcaption").getAnimations?.().length;
    delete previous.dataset.enter;
    letterIndex = (letterIndex + direction + letters.length) % letters.length;
    letters.forEach((el, i) => el.setAttribute("aria-hidden", String(i !== letterIndex)));
    letterNav.querySelector("span").textContent = "0" + (letterIndex + 1) + " / 0" + letters.length;
    if (reveal) letters[letterIndex].dataset.enter = direction > 0 ? "right" : "left";
  }
  function revealExample(hash) {
    if (hash === "#ripple") one("#ripple .practice").open = true;
    const index = letters.findIndex(el => el.id && "#" + el.id === hash);
    if (index >= 0) turnLetter(index - letterIndex, false);
  }
  one(".letters-list").classList.add("rotating");
  turnLetter(0);
  letterNav.hidden = false;
  for (const button of all("[data-turn]")) {
    button.addEventListener("click", () => turnLetter(Number(button.dataset.turn)));
  }
  letterNav.addEventListener("keydown", event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      turnLetter(event.key === "ArrowRight" ? 1 : -1);
    }
  });
  onSwipe(one(".letters-list"), turnLetter);
  revealExample(location.hash);
  for (const anchor of all('a[href="#ripple"], a[href="#as-girish"]')) {
    anchor.addEventListener("click", event => {
      if (!(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) revealExample(anchor.hash);
    });
  }
  window.addEventListener("hashchange", () => revealExample(location.hash));

  const notice = one("#notice");
  let noticeTimer;
  for (const button of all(".copy-channel")) {
    const address = button.previousElementSibling;
    const email = button.id === "copy";
    button.hidden = false;
    button.addEventListener("click", async () => {
      clearTimeout(noticeTimer);
      try {
        const value = address.textContent.trim();
        await navigator.clipboard.writeText(email ? value : value.replace(/\s/g, ""));
        notice.textContent = email ? "Email address copied" : "Phone number copied";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(address);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        notice.textContent = (email ? "Email" : "Number") + " selected. Use your device’s Copy command.";
      }
      noticeTimer = setTimeout(() => { notice.textContent = ""; }, 4300);
    });
  }

  // Local draft builder. The site has no submit endpoint or persistent form storage.
  const brief = one(".brief");
  const track = brief.elements.track;
  const draftStatus = one("#draft-status");
  const manual = one("#manual-copy");
  const emailLink = one("#open-email");
  const directEmail = one("#email-anand");
  const callRequest = directEmail.href;
  const prompts = {
    undecided: one("#brief-prompt").textContent,
    executive: "What should your leaders practise?",
    individual: "Which skill would you like to develop?",
    managers: "What should your managers practise?",
    teams: "Where do your teams need to work more closely?",
    consulting: "Which decision is stuck?",
    "hr-services": "What change are your teams working through?"
  };
  function resetPreview() {
    draftStatus.textContent = "";
    emailLink.hidden = true;
    manual.hidden = true;
    manual.value = "";
  }
  brief.addEventListener("input", event => {
    if (event.target !== manual) {
      event.target.setCustomValidity("");
      resetPreview();
    }
  });
  // Use only the site's own option labels in the subject. Free text stays in the copied note.
  function chooseTopic(value) {
    if (!Object.hasOwn(prompts, value)) return;
    track.value = value;
    labelTab(contactTab, value);
    const topic = value === "undecided" ? "" : track.selectedOptions[0].textContent;
    one("#contact-topic").textContent = topic || "Contact Anand";
    one("#contact-prompt").textContent = one("#brief-prompt").textContent = prompts[value];
    directEmail.href = emailLink.href = callRequest + (topic ? encodeURIComponent(" – " + topic) : "");
    resetPreview();
  }
  chooseTopic(track.value);
  track.addEventListener("change", () => chooseTopic(track.value));
  // Browsing tracks never changes an enquiry or invalidates a prepared draft.
  for (const control of all("[data-enquiry]")) {
    control.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      chooseTopic(control.dataset.enquiry);
    });
  }
  function compose() {
    const data = new FormData(brief);
    const fullName = data.get("fullname").trim();
    if (!fullName) brief.elements.fullname.setCustomValidity("Please enter your name.");
    const phone = data.get("phone").trim();
    const digits = phone.replace(/\D/g, "").length;
    if (phone && (digits < 7 || digits > 15)) brief.elements.phone.setCustomValidity("Please enter a phone number with 7 to 15 digits.");
    if (!brief.reportValidity()) return;
    return [
      "Hello Anand,", "",
      "I’d like to arrange a 20-minute strategy call.",
      "Area of interest: " + track.selectedOptions[0].textContent,
      data.get("context").trim(), "",
      fullName, data.get("email").trim(), ...(phone ? [phone] : [])
    ].join("\r\n");
  }
  // Keep personal details out of URLs. Only the fixed recipient and subject
  // go to the mail app. The visitor decides whether to paste and send.
  async function copyRequest(openMail) {
    const message = compose();
    if (!message) return;
    resetPreview();
    try {
      await navigator.clipboard.writeText(message);
      draftStatus.textContent = "Message copied. Paste it into your email to Anand, then review and send.";
      if (openMail) emailLink.click();
    } catch {
      manual.value = message;
      manual.hidden = false;
      manual.focus();
      manual.select();
      draftStatus.textContent = "Use your device’s Copy command, then open email and paste the selected note.";
    }
    emailLink.hidden = false;
  }
  brief.addEventListener("submit", event => {
    event.preventDefault();
    copyRequest(true);
  });
  one("#copy-draft").addEventListener("click", () => copyRequest(false));
  one(".brief-guide").hidden = false;
  arrangeFiles();
  if ("ResizeObserver" in window) {
    // ScrollTrigger measures on DOMContentLoaded, load and resize. Avoid a
    // second full refresh on the observer's initial notification.
    let lastSize;
    const changes = new ResizeObserver(([{contentRect:size}]) => {
      arrangeFiles();
      if (lastSize && (size.height !== lastSize.height || size.width !== lastSize.width)) refreshLayout();
      lastSize = size;
    });
    changes.observe(document.body);
  } else {
    document.fonts?.ready.then(() => {
      arrangeFiles();
      refreshLayout();
    });
  }

  // A priority, a rehearsal and a follow-up share the same engraved lines.
  // All three explanations remain readable even without the illustration.
  function installApproach() {
    const diagram = one(".diagram");
    const rows = all(".process li");
    const buttons = all(".print-steps button");
    const label = diagram.querySelector("strong");
    const point = diagram.querySelector(".focus-point");
    const check = diagram.querySelector("path");
    const groups = [...diagram.querySelectorAll("g")];
    const rings = [];
    groups.forEach((group, side) => {
      for (let i = 0; i < 10; i++) {
        const radius = 89 - i * 4.7;
        const ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        ring.setAttribute("r", radius);
        group.appendChild(ring);
        rings.push({ring, angle:side * 9 + i * 18, x:88 / radius, y:40 / radius});
      }
    });
    const progress = {value:0};
    let active = -1;
    function draw() {
      const open = smooth(progress.value, 0, 1);
      const finish = smooth(progress.value, 1, 2);
      const gap = 57 * (open - finish);
      groups[0].setAttribute("transform", "translate(" + (164 - gap) + " 96)");
      groups[1].setAttribute("transform", "translate(" + (164 + gap) + " 96)");
      groups[1].setAttribute("opacity", open);
      for (const {ring, angle, x, y} of rings) {
        ring.setAttribute("transform", "rotate(" + angle * finish + ") scale(" +
          lerp(1, x, finish) + " " + lerp(1, y, finish) + ")");
      }
      point.setAttribute("r", 7 * (1 - smooth(progress.value, 1.05, 1.48)));
      check.setAttribute("stroke-dashoffset", 1.06 * (1 - smooth(progress.value, 1.54, 2)));
    }
    function select(index) {
      if (index === active) return;
      active = index;
      buttons.forEach((button, i) => {
        button.setAttribute("aria-pressed", String(i === index));
        rows[i].classList.toggle("in-focus", i === index);
      });
      label.textContent = buttons[index].dataset.phase;
    }
    function settle(index) {
      progress.value = index;
      select(index);
      draw();
    }

    let intro, watch, catchUp;
    function stopIntro() {
      watch?.kill();
      catchUp?.tween.kill();
      intro?.kill();
      gsap?.killTweensOf(progress);
    }
    buttons.forEach((button, i) => button.addEventListener("click", () => {
      // A deliberate choice takes precedence over automatic playback.
      stopIntro();
      select(i);
      if (!animate()) return settle(i);
      gsap.to(progress, {value:i, duration:.64, ease:"sine.inOut", onUpdate:draw});
    }));

    function prepare() {
      stopIntro();
      if (!animate() || !triggers) return settle(2);
      settle(0);
      // Once the whole print is visible, it plays through even at rest.
      // Faster scrolling advances that same playhead. Ease large wheel
      // steps through the middle drawing instead of skipping to the check.
      intro = gsap.timeline({
        paused:true,
        onUpdate() {
          select(Math.round(progress.value));
          draw();
        }
      }).to(progress, {value:1, duration:.82, ease:"none"}, .38)
        .to(progress, {value:2, duration:.92, ease:"none"}, 1.8);
      const floor = {value:0};
      catchUp = gsap.quickTo(floor, "value", {
        duration:.12, ease:"power2.out",
        onUpdate() {
          if (floor.value > intro.progress()) intro.progress(floor.value);
        }
      });
      let entry;
      function advance(self) {
        if (self.progress === 0) {
          // Re-arm only when the print has completely left the viewport.
          entry = undefined;
          catchUp.tween.pause();
          floor.value = 0;
          intro.pause(0, false);
          settle(0);
        } else if (entry === undefined) {
          if (self.scroll() - self.start < diagram.offsetHeight) return;
          entry = self.progress;
          intro.play();
        } else if (entry < 1 && intro.progress() < 1 && self.direction > 0) {
          const travel = (self.progress - entry) / (1 - entry);
          if (travel > intro.progress()) catchUp(travel, floor.value);
        }
      }
      watch = triggers.create({
        trigger:diagram, start:"top bottom", end:"top 54%",
        onRefresh:advance, onUpdate:advance
      });
    }
    diagram.hidden = false;
    prepare();
    motion.addEventListener("change", prepare);
  }

  const lerp = (from, to, t) => from + (to - from) * t;
  function smooth(value, start, end) {
    const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
    return t * t * (3 - 2 * t);
  }
  installApproach();

  // Native scrolling moves the three articles. Only the artwork follows a
  // short, damped path. Its rotation and both reveals share the same clock.
  function installServices() {
    const section = one("#work");
    const links = all(".folio-bar a");
    const pages = all(".service-page");
    const ring = one(".instrument .register");
    const masks = all(".instrument .iris");
    const media = matchMedia("(min-height:621px) and (prefers-reduced-motion:no-preference)");
    let current = -1;
    function select(index) {
      if (current === index) return;
      links[current]?.removeAttribute("aria-current");
      links[index].setAttribute("aria-current", "location");
      current = index;
    }

    // Each window grows from the dot on the preceding print. Invert its
    // scale on the next print so the engraving never stretches or turns.
    const reveals = masks.map(mask => {
      const image = mask.firstElementChild;
      let previous = -1;
      return amount => {
        if (previous === amount) return;
        previous = amount;
        const scale = amount < .003 ? 0 : amount * 1.64;
        mask.style.transform = "scale(" + scale + ")";
        if (scale) image.style.transform = "scale(" + 1 / scale + ")";
      };
    });
    let middle, position, target, speed, frame, last;
    function draw() {
      const turn = smooth(position, .07, .93) + smooth(position, 1.07, 1.93);
      ring.style.transform = "rotate(" + -120 * turn + "deg)";
      reveals[0](smooth(position, .18, .81));
      reveals[1](smooth(position, 1.18, 1.81));
      select(Math.round(turn));
    }
    function step(time) {
      const dt = Math.max(0, Math.min(50, time - last)) / 1000;
      last = time;
      const rate = 24;
      const decay = Math.exp(-rate * dt);
      const gap = position - target;
      const impulse = (speed + rate * gap) * dt;
      position = target + (gap + impulse) * decay;
      speed = (speed - rate * impulse) * decay;
      if (Math.abs(position - target) < .0004 && Math.abs(speed) < .012) {
        position = target;
        speed = frame = 0;
      } else {
        frame = requestAnimationFrame(step);
      }
      draw();
    }
    function follow(progress, immediate) {
      // On a small screen the longer middle heading can add a line or two.
      target = progress < middle ? progress / middle : 1 + (progress - middle) / (1 - middle);
      if (immediate) {
        cancelAnimationFrame(frame);
        position = target;
        speed = frame = 0;
        draw();
      } else if (!frame && position !== target) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    }

    let trigger, observer;
    function watchStaticPages() {
      observer?.disconnect();
      // Vertical percentage margins in IntersectionObserver resolve against
      // width. Use a small strip below the service index in actual pixels.
      const line = Math.round(innerHeight * .42);
      observer = new IntersectionObserver(changes => {
        for (const entry of changes) {
          if (entry.isIntersecting) select(pages.indexOf(entry.target));
        }
      }, {rootMargin:-line + "px 0px " + (line + 2 - innerHeight) + "px 0px"});
      pages.forEach(page => observer.observe(page));
    }
    function prepare() {
      trigger?.kill();
      observer?.disconnect();
      window.removeEventListener("resize", watchStaticPages);
      cancelAnimationFrame(frame);
      const moving = media.matches && !!(triggers && gsap);
      section.classList.toggle("travelling", moving);
      if (!moving) {
        // Static prints stay with their service on short screens and with
        // reduced motion. The index still identifies the visible service.
        if ("IntersectionObserver" in window) {
          watchStaticPages();
          window.addEventListener("resize", watchStaticPages);
        }
        return;
      }
      const distance = () => pages[2].offsetTop - pages[0].offsetTop;
      trigger = triggers.create({
        trigger:section, start:"top top", end:() => "+=" + distance(),
        onRefresh(self) {
          middle = (pages[1].offsetTop - pages[0].offsetTop) / distance();
          follow(self.progress, true);
        },
        onUpdate(self) {
          if (!middle) return;
          const outside = self.scroll() < self.start - innerHeight || self.scroll() > self.end + innerHeight;
          follow(self.progress, outside || document.documentElement.classList.contains("landing"));
        }
      });
    }
    prepare();
    media.addEventListener("change", prepare);
  }
  installServices();

  // Count when the digits themselves are visible. A phone can show three
  // rows, each entering at a different time. Screen readers keep the totals.
  function watchFigures() {
    if (!("IntersectionObserver" in window)) return;
    const counters = new Map();
    for (const el of all(".figures .value > span")) {
      const row = el.closest("dd");
      const target = Number(el.textContent);
      counters.set(row, {el, target, played:false, value:0});
      el.textContent = "0";
    }
    function finish(counter) {
      gsap.killTweensOf(counter);
      counter.el.textContent = String(counter.target);
      counter.played = false;
    }
    const observer = new IntersectionObserver(entries => {
      let delay = 0;
      for (const entry of entries) {
        const counter = counters.get(entry.target);
        if (!entry.isIntersecting) {
          if (counter.played || entry.boundingClientRect.bottom < 0) finish(counter);
          continue;
        }
        // Crossing the threshold twice during a small scroll must not reset a number.
        if (counter.played || entry.intersectionRatio < .6) continue;
        counter.played = true;
        counter.value = 0;
        counter.el.textContent = "0";
        gsap.to(counter, {
          value:counter.target, duration:1.95, delay, ease:"sine.inOut",
          onUpdate() {
            const digits = String(Math.round(counter.value));
            if (counter.el.textContent !== digits) counter.el.textContent = digits;
          },
          onComplete() { counter.el.textContent = String(counter.target); }
        });
        delay += .075;
      }
    }, {threshold:[0, .6]});
    counters.forEach((counter, row) => observer.observe(row));
    return () => {
      observer.disconnect();
      counters.forEach(finish);
    };
  }

  // Motion enhances a complete, readable page and never takes over scrolling.
  if (!gsap) return;
  const responsive = gsap.matchMedia();
  responsive.add("(prefers-reduced-motion: no-preference)", watchFigures);
  responsive.add("(prefers-reduced-motion: no-preference)", context => {
    if (!location.hash && window.scrollY < 20) {
      const deal = gsap.timeline({defaults:{duration:.72, ease:"power3.out",clearProps:"transform"}});
      deal.from(".portrait", {yPercent:3,rotation:1},0)
        .from(".business", {xPercent:16,yPercent:2,rotation:-3},.06)
        .from(".hr", {xPercent:-14,yPercent:3,rotation:3},.12);
      // Trace each original print once as the cards settle. Card text and
      // links stay available throughout the entrance.
      const motifs = all(".spread svg.motif");
      const clearLines = () => {
        for (const motif of motifs) {
          motif.removeAttribute("stroke-dasharray");
          for (const line of motif.children) line.removeAttribute("stroke-dashoffset");
        }
      };
      motifs.forEach((motif, i) => {
        const lines = [...motif.children];
        // Write SVG attributes directly. Resolving a computed CSS value for
        // each animated stroke forces a new layout between adjacent lines.
        motif.setAttribute("stroke-dasharray", "1.02 1.04");
        for (const line of lines) {
          line.setAttribute("pathLength", "1");
          line.setAttribute("stroke-dashoffset", "1.04");
        }
        if (!i) lines.reverse();
        deal.to(lines, {
          attr:{"stroke-dashoffset":0}, duration:i ? .8 : .68, stagger:i ? .012 : .019,
          ease:"sine.inOut"
        }, i ? .31 : .15);
      });
      deal.eventCallback("onComplete", clearLines);
      context.add(() => clearLines);
    }
    if (!triggers) return;
    // Keep the reading surface still. Only the opening object or heading
    // moves. Complete each entry once, even when crossing it at speed.
    const enter = (trigger, start = "top 93%") => gsap.timeline({
      defaults:{duration:.44, ease:"power2.out"},
      scrollTrigger:{
        trigger, start, end:"bottom top", once:true,
        toggleActions:"play complete none complete"
      }
    });
    const rise = {y:12, opacity:.38, stagger:.06};
    enter(".profile-intro")
      .from(".profile-intro .label", {y:12,opacity:.5, duration:.48})
      .from(".standfirst", {...rise}, .06);
    gsap.fromTo(".honour", {rotation:-24}, {
      rotation:-4, ease:"none", scrollTrigger:{
        trigger:".profile", start:"top bottom", end:"top 4%", scrub:.4, invalidateOnRefresh:true
      }
    });

    // Prepare later entrances one screen ahead. They use the same start
    // lines and timelines, and never change the space reserved by a chapter.
    // Direct visits and restored scroll positions get all their triggers now.
    const later = new Map();
    function near(selector, setup) {
      const target = one(selector);
      if (location.hash || scrollY > 0 || !("IntersectionObserver" in window)) setup();
      else later.set(target, setup);
    }
    near("#learning", () => {
      enter(".chapter-head").from("#learning-title", {...rise});
      for (const topic of all(".topic")) {
        enter(topic).from(topic.querySelector("h3"), {...rise});
      }
    });
    near("#approach", () => {
      enter("#process").from(".big-question", {...rise});
      enter(".process ol").from(".process h3", {...rise});
    });
    near("#tracks", () => {
      for (const heading of all(".section-bar")) {
        enter(heading).from(heading.querySelector("h2"), {...rise});
      }
      enter(".file-tabs").from(".file-tabs button", {...rise, duration:.36});
    });
    near("#endorsements", () => enter(".letters-top").from(".letters-top > *", {...rise}));
    near("#contact", () => {
      enter(".contact-body")
        .from(".contact-intro h2", {...rise})
        .from(".contact-card", {y:12,opacity:.6,duration:.48}, .06);
    });
    if (!later.size) return;
    const observer = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting || !later.has(target)) continue;
        observer.unobserve(target);
        context.add(later.get(target));
        later.delete(target);
      }
    }, {rootMargin:Math.max(800, innerHeight) + "px 0px"});
    later.forEach((_, target) => observer.observe(target));
    return () => {
      observer.disconnect();
      later.clear();
    };
  });

  responsive.add("(min-width:900px) and (prefers-reduced-motion: no-preference)", () => {
    if (!triggers) return;
    // Let the sheets settle one over another only if the reader can see
    // every line and the enquiry link in the viewport at the same time.
    files.forEach((file,i) => {
      if (i === files.length - 1) return;
      gsap.to(file, {
        scale:() => folder.classList.contains("layered") ? .957 : 1,
        ease:"none",scrollTrigger:{
          trigger:files[i+1], start:"top 76%", end:"top 16%", scrub:.4, invalidateOnRefresh:true
        }
      });
    });
  });

  // The two crops use the same photograph. A decorative copy floats above
  // the section boundary while the original links and heading stay in place.
  function connectPortrait() {
    const source = one(".spread .portrait");
    const slot = source.querySelector(".photograph");
    const original = slot.querySelector("img");
    const destination = one(".profile-photo");
    const finalImage = destination.querySelector("img");
    const layer = document.createElement("div");
    layer.className = "transit flippable";
    layer.setAttribute("aria-hidden", "true");
    layer.hidden = true;
    const card = source.querySelector(".card").cloneNode(true);
    card.classList.add("moving");
    const title = card.querySelector("h1");
    const name = document.createElement("div");
    name.textContent = title.textContent;
    title.replaceWith(name);
    const frame = card.querySelector(".photograph");
    const colour = frame.querySelector("img");
    const imageWidth = Number(original.getAttribute("width"));
    const imageRatio = Number(original.getAttribute("height")) / imageWidth;
    const mono = colour.cloneNode();
    mono.className = "plate";
    frame.append(mono);
    const caption = card.querySelector(".caption");
    const mark = card.querySelector(".turn-mark");
    layer.append(card);
    const profile = one("#anand");
    const stamp = profile.querySelector(".honour");
    profile.append(layer);
    const shadow = document.createElement("div");
    shadow.className = "print-shadow";
    layer.prepend(shadow);

    // Measure once per layout, including the actual crop of the destination.
    // Keep both image textures at full resolution throughout the move.
    let from, to, limit, position = scrollY;
    let speed = 0, tracking = false;
    function measure() {
      if (!tracking) position = scrollY;
      const spread = one(".spread").getBoundingClientRect();
      const box = destination.getBoundingClientRect();
      const crop = finalImage.getBoundingClientRect();
      const width = slot.offsetWidth;
      const height = slot.offsetHeight;
      // A fractional section height can fall between two scroll positions.
      limit = Math.round(profile.getBoundingClientRect().top + scrollY);
      from = {
        left:spread.left + source.offsetLeft, top:spread.top + scrollY + source.offsetTop,
        width:source.offsetWidth, height:source.offsetHeight, pad:slot.offsetLeft, inset:slot.offsetTop,
        corner:parseFloat(getComputedStyle(slot).borderRadius),
        widthIn:width, heightIn:height, offset:(height - width * imageRatio) * .32
      };
      to = {
        left:box.left, top:box.top + scrollY - limit, width:box.width, height:box.height,
        cropWidth:crop.width, x:crop.left - box.left, y:crop.top - box.top
      };
      layer.style.width = spread.width + "px";
      card.style.width = shadow.style.width = from.width + "px";
      card.style.height = shadow.style.height = from.height + "px";
      caption.style.width = frame.style.width = width + "px";
      frame.style.height = height + "px";
      render();
    }

    function showFlight(active) {
      if (layer.hidden === !active) return;
      layer.hidden = !active;
      if (!active) stamp.style.removeProperty("opacity");
      document.body.classList.toggle("transferring", active);
    }
    function render() {
      if (!limit || !from.widthIn) return;
      // The print is the only element that follows a filtered position.
      // Everything else stays in the browser's native scroll coordinates.
      const p = Math.max(0, Math.min(1, position / limit));
      const engaged = source.classList.contains("turned") || source.matches(":focus-visible");
      const moving = p > 0 && p < 1 && !engaged;
      showFlight(moving);
      if (!moving) return;

      // Carry the print along one continuous arc. Both ends coincide with
      // the stationary photographs, so there is no cut at either handoff.
      const drift = smooth(p, 0, .59);
      const land = smooth(p, .1, 1);
      const zoom = smooth(p, .18, .96);
      const fold = smooth(p, .024, .29);
      const x = lerp(from.left, to.left, drift);
      // Blend into the actual page velocity over the last part of the move.
      // A partial wheel step can stop either side of the section boundary.
      const y = lerp(from.top, to.top, smooth(p, .04, .95)) +
        (limit - scrollY) * smooth(Math.min(p, scrollY / limit), .89, 1);
      const angle = -1.25 * (1 - smooth(p, .05, .78));
      const w = lerp(from.width, to.width, land);
      const h = lerp(lerp(from.height, from.heightIn + 2 * from.inset, fold), to.height, land);
      const sx = w / from.width, sy = h / from.height;
      const half = "translate(" + w / 2 + "px," + h / 2 + "px)";
      // Centre the rotation in the scaled frame, then compensate the image
      // for the scales of both its paper and window, keeping the face true.
      card.style.transform = shadow.style.transform = "translate3d(" + x + "px," + y + "px,0) " + half +
        " rotate(" + angle + "deg) scale(" + sx + "," + sy + ") translate(-50%,-50%)";
      shadow.style.opacity = 1 - smooth(p, .26, .84);
      // Let the caption slide behind the image at its original type size.
      name.style.opacity = 1 - smooth(p, .02, .084);
      caption.style.opacity = 1 - smooth(p, .035, .19);
      caption.style.transform = "scale(" + 1 / sx + "," + 1 / sy + ")";
      mark.style.opacity = 1 - smooth(p, 0, .12);
      const fx = lerp(from.widthIn, to.width, land) / from.widthIn;
      const fy = lerp(from.heightIn, to.height, land) / from.heightIn;
      const left = from.pad * (1 - land) / sx;
      const top = from.inset * (1 - land) / sy;
      frame.style.transform = "translate3d(" + left + "px," + top + "px,0) scale(" + fx / sx + "," + fy / sy + ")";
      frame.style.borderRadius = lerp(from.corner, 3, smooth(p, .78, .97)) + "px";
      const scale = Math.max(lerp(from.widthIn, to.cropWidth, zoom), fx * from.widthIn) / imageWidth;
      const offsetY = lerp(from.offset, to.y, zoom);
      colour.style.transform = mono.style.transform =
        "translate3d(" + to.x * zoom / fx + "px," + offsetY / fy + "px,0) scale(" + scale / fx + "," + scale / fy + ")";
      mono.style.opacity = smooth(p, .28, .85);
      stamp.style.opacity = smooth(p, .87, .988);
    }

    // Critically damped tracking keeps velocity continuous when the next
    // wheel notch arrives. Run only while the opening spread is in motion.
    function settle() {
      gsap.ticker.remove(tick);
      tracking = false;
      speed = 0;
      position = scrollY;
      render();
    }
    function tick(time, elapsed) {
      const dt = Math.min(elapsed, 50) / 1000;
      const gap = position - scrollY;
      const rate = 24;
      const decay = Math.exp(-rate * dt);
      const impulse = (speed + rate * gap) * dt;
      position = scrollY + (gap + impulse) * decay;
      speed = (speed - rate * impulse) * decay;
      if (Math.abs(scrollY - position) < .2 && Math.abs(speed) < 5) settle();
      else render();
    }
    function follow() {
      if (position >= limit && scrollY >= limit && !tracking) {
        position = scrollY;
        return;
      }
      if (document.documentElement.classList.contains("landing") ||
          scrollY > limit * 1.25 || Math.abs(scrollY - position) > limit * 1.45) {
        settle();
        return;
      }
      if (scrollY > position && turned === source && !source.matches(":focus-visible")) showBack();
      if (tracking || position === scrollY) return;
      // On the way back, start at the seated portrait, even after a long scroll.
      if (position > limit) position = limit;
      tracking = true;
      gsap.ticker.add(tick);
      tick(0, 8);
    }
    const observer = new MutationObserver(render);
    observer.observe(source, {attributes:true, attributeFilter:["class"]});
    measure();
    window.addEventListener("scroll", follow, {passive:true});
    window.addEventListener("resize", measure);
    original.addEventListener("load", measure);
    const changes = new ResizeObserver(measure);
    changes.observe(slot);
    changes.observe(destination);
    return () => {
      gsap.ticker.remove(tick);
      observer.disconnect();
      changes.disconnect();
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", measure);
      original.removeEventListener("load", measure);
      showFlight(false);
      layer.remove();
    };
  }

  responsive.add({wide:"(min-width:961px) and (min-height:620px)", move:"(prefers-reduced-motion:no-preference)"}, ctx => {
    if (!triggers || !ctx.conditions.move) return;
    if (ctx.conditions.wide) return connectPortrait();

    // Keep the narrow-screen movement inside the space reserved for About.
    // Use the stationary parent as the trigger so the print never measures
    // its own translation, even when the address bar resizes the viewport.
    const tint = one(".photograph img").cloneNode();
    tint.className = "tint";
    tint.setAttribute("aria-hidden", "true");
    one(".profile-photo").append(tint);
    // Tall tablets can already show the top of About before the first scroll.
    // Give the entrance its own duration, even on a single large wheel step.
    const intro = one(".profile-intro");
    const arrival = gsap.timeline({scrollTrigger:{
      trigger:intro,
      start:() => Math.max(1, intro.getBoundingClientRect().top + scrollY - innerHeight * .92),
      toggleActions:"play complete none reverse"
    }});
    arrival.fromTo(".recognition", {y:-16}, {y:0, duration:.72, ease:"sine.inOut"}, 0)
      .to(tint, {opacity:0, duration:.74, ease:"sine.inOut"}, 0);
    return () => tint.remove();
  });

  // Only the decorative prints stick. All of the teaching material stays in document flow.
  if (!triggers) return;
  const sequence = one(".sequence");
  const hand = one(".hand");
  const lessons = all(".lesson");
  const stacked = "(min-width: 900px) and (min-height: 620px)";
  responsive.add({wide:stacked, move:"(prefers-reduced-motion: no-preference)"}, ctx => {
    if (!ctx.conditions.move) return;
    if (ctx.conditions.wide) {
      sequence.classList.add("dealing");
      hand.append(...prints);
      gsap.from(hand, {y:12,rotation:-1,duration:.48,ease:"power3.out",
        scrollTrigger:{trigger:sequence,start:"top 89%",once:true, toggleActions:"play complete none none"}});
      prints.forEach((card, i) => {
        // The next chapter's first line controls the hand-off in both directions.
        if (i === prints.length - 1) return;
        const tilted = parseFloat(getComputedStyle(card).getPropertyValue("--tilt"));
        const pass = gsap.timeline({defaults:{ease:"power1.inOut"},scrollTrigger:{
          trigger:lessons[i+1], start:"top 77%", end:"top 30%", scrub:.35
        }});
        // The outgoing sheet slips under its neighbour mid-turn. Absolute
        // positions keep stacking and visibility reversible on back-scroll.
        pass.to(card, {xPercent:-60, yPercent:-6, rotation:tilted-12, duration:.54}, 0)
          .set(card, {zIndex:0, pointerEvents:"none"}, .54)
          .to(card, {xPercent:-2, yPercent:0, rotation:tilted-2, duration:.46}, .54)
          .to(card, {autoAlpha:0, duration:.28}, .72);
      });
      refreshLayout();
      return () => {
        prints.forEach((card,i) => lessons[i].prepend(card));
        sequence.classList.remove("dealing");
        refreshLayout();
      };
    }
    for (const card of prints) {
      const direction = card.classList.contains("digital") ? 1 : -1;
      gsap.fromTo(card, {y:15,rotation:direction*5, scale:.98}, {
        y:0,rotation:direction*2,scale:1, ease:"power2.out",
        scrollTrigger:{trigger:card.parentElement, start:"top bottom", end:"top 22%", scrub:.35}
      });
    }
  });
})();
