import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const body = document.body;
const service = "delivery";
let route = body.dataset.route || "Владивосток → Якутск";
const landingVersion = "delivery-cargo-twin-3.3";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const topbar = document.querySelector(".topbar");
const mobileCta = document.querySelector(".mobile-cta");
const pageQuery = new URLSearchParams(location.search);
const allowedCargoLocations = new Set(["seller", "store", "client", "other"]);
const cargoLocationHint = allowedCargoLocations.has(
  pageQuery.get("cargo_location"),
)
  ? pageQuery.get("cargo_location")
  : "";
let bitrixFormObject = null;

function track(name, params = {}) {
  const detail = {
    service,
    route,
    direction: body.dataset.direction,
    landing_version: landingVersion,
    ...params,
  };
  window.dispatchEvent(
    new CustomEvent("aian:analytics", { detail: { name, ...detail } }),
  );
  try {
    if (typeof window.ym === "function" && window.AIAN_YM_ID) {
      window.ym(window.AIAN_YM_ID, "reachGoal", name, detail);
    }
  } catch {
    // Analytics and blockers must never affect the interface.
  }
}

function captureAttribution() {
  const values = {};
  [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
    "yclid",
    "gclid",
  ].forEach((key) => {
    const value = pageQuery.get(key);
    if (value) values[key] = value.slice(0, 250);
  });
  try {
    const saved = JSON.parse(
      sessionStorage.getItem("aian_attribution") || "{}",
    );
    const merged = { ...saved, ...values };
    sessionStorage.setItem("aian_attribution", JSON.stringify(merged));
    return merged;
  } catch {
    return values;
  }
}

const attribution = captureAttribution();

function applyBitrixValues(form = bitrixFormObject) {
  if (!form?.setProperty) return;
  form.setProperty("values", {
    scenario: "delivery",
    service,
    route,
    direction: body.dataset.direction,
    cargo_location_hint: cargoLocationHint,
    landing_version: landingVersion,
    page_url: `${location.origin}${location.pathname}`,
    ...attribution,
  });
}

if (typeof window.ym === "function" && window.AIAN_YM_ID) {
  try {
    window.ym(window.AIAN_YM_ID, "getClientID", (clientId) => {
      if (!clientId) return;
      attribution.ym_client_id = clientId;
      try {
        sessionStorage.setItem("aian_attribution", JSON.stringify(attribution));
      } catch {
        // The current page still retains attribution when storage is blocked.
      }
      applyBitrixValues();
    });
  } catch {
    // Metrika may be blocked without affecting the lead path.
  }
}

const directionControl = document.querySelector(".js-swap-direction");
const warehouseTriggers = [
  ...document.querySelectorAll("[data-warehouse-trigger]"),
];
const warehouseTrigger = warehouseTriggers[0];
let lastWarehouseTrigger = warehouseTrigger;
const reverseArrivalNote = document.querySelector("[data-arrival-note]");
const directions = {
  "vladivostok-yakutsk": {
    start: "Владивосток",
    end: "Якутск",
    endCase: "Якутск",
    preposition: "в",
    arrival: "Якутск · груз прибыл",
    hasWarehouse: true,
  },
  "yakutsk-vladivostok": {
    start: "Якутск",
    end: "Владивосток",
    endCase: "Владивосток",
    preposition: "во",
    arrival: "Владивосток · груз прибыл",
    hasWarehouse: false,
  },
};
let activeDirection = body.dataset.direction || "vladivostok-yakutsk";

function applyDirection(direction, { userInitiated = false } = {}) {
  const config = directions[direction];
  if (!config) return;
  const previousRoute = route;
  activeDirection = direction;
  route = `${config.start} → ${config.end}`;
  body.dataset.direction = direction;
  body.dataset.route = route;
  document
    .querySelectorAll("[data-route-start]")
    .forEach((element) => (element.textContent = config.start));
  document
    .querySelectorAll("[data-route-end]")
    .forEach((element) => (element.textContent = config.end));
  document
    .querySelectorAll("[data-route-end-case]")
    .forEach((element) => (element.textContent = config.endCase));
  document
    .querySelectorAll("[data-route-preposition]")
    .forEach((element) => (element.textContent = config.preposition));
  const arrivalCity = document.querySelector("[data-arrival-city]");
  if (arrivalCity) arrivalCity.textContent = config.arrival;
  warehouseTriggers.forEach((trigger) => {
    trigger.hidden = !config.hasWarehouse;
  });
  if (reverseArrivalNote) reverseArrivalNote.hidden = config.hasWarehouse;
  directionControl?.setAttribute(
    "aria-label",
    `Сейчас ${route}. Поменять направление`,
  );
  try {
    sessionStorage.setItem("aian_route_direction", direction);
  } catch {
    // The route remains selected for the current page.
  }
  applyBitrixValues();
  if (userInitiated) {
    track("direction_switch", { from: previousRoute, to: route });
  }
}

if (directionControl) {
  let savedDirection = "";
  try {
    savedDirection = sessionStorage.getItem("aian_route_direction") || "";
  } catch {
    // Use the page default when storage is unavailable.
  }
  const queryDirection = pageQuery.get("direction");
  applyDirection(
    directions[queryDirection]
      ? queryDirection
      : directions[savedDirection]
        ? savedDirection
        : activeDirection,
  );
  directionControl.addEventListener("click", () => {
    applyDirection(
      activeDirection === "vladivostok-yakutsk"
        ? "yakutsk-vladivostok"
        : "vladivostok-yakutsk",
      { userInitiated: true },
    );
  });
}

track("landing_view", {
  cargo_location_hint: cargoLocationHint || "not_set",
});

document.querySelectorAll(".js-external-form").forEach((link) => {
  link.addEventListener("click", () => {
    const fallbackUrl = new URL(link.href);
    Object.entries(attribution).forEach(([key, value]) => {
      if (key !== "ym_client_id" && value) {
        fallbackUrl.searchParams.set(key, value);
      }
    });
    link.href = fallbackUrl.toString();
    track("form_fallback_open", { location: "form_fallback" });
  });
});

document.querySelectorAll(".js-contact").forEach((link) => {
  link.addEventListener("click", () => {
    track("manager_contact_click", {
      channel: link.dataset.contactChannel || "phone",
      location: link.closest(".form-fallback") ? "form_fallback" : "page",
    });
  });
});

// One GSAP timeline directs the DOM story and the Three.js cargo twin.
const journey = document.querySelector(".journey");
const journeyStage = document.querySelector(".journey-stage");
const panels = [...document.querySelectorAll("[data-scene-step]")];
const railStops = [...document.querySelectorAll(".route-rail li")];
const railFill = document.querySelector(".route-rail-track i");
let cargoScene = null;
let lastSceneProgress = 0;
let currentStage = -1;
let scenePauseCall = null;
let journeyScrollTrigger = null;
let guidedJourneyAnimation = null;
let guidedJourneyFrame = 0;
let previousScrollBehavior = { value: "", priority: "" };

async function bootCargoScene() {
  try {
    const { createCargoScene } = await import("./cargo-scene.js");
    cargoScene = createCargoScene(document.querySelector("#cargo-scene"), {
      reducedMotion,
    });
    if (!cargoScene) {
      body.classList.add("no-webgl");
      return;
    }
    cargoScene.setProgress(lastSceneProgress);
    if (!reducedMotion && !journeyScrollTrigger?.isActive) cargoScene.pause();
  } catch {
    body.classList.add("no-webgl");
  }
}

bootCargoScene();

function updateStage(progress) {
  lastSceneProgress = progress;
  cargoScene?.setProgress(progress);
  railFill?.style.setProperty("transform", `scaleX(${progress})`);
  const nextStage =
    progress < 0.15
      ? 0
      : progress < 0.34
        ? 1
        : progress < 0.52
          ? 2
          : progress < 0.76
            ? 3
            : 4;
  if (nextStage === currentStage) return;
  currentStage = nextStage;
  railStops.forEach((stop, index) => {
    stop.classList.toggle("is-active", index === nextStage);
    stop.classList.toggle("is-passed", index < nextStage);
  });
  panels.forEach((panel) => {
    const active = Number(panel.dataset.sceneStep) === nextStage;
    panel.setAttribute("aria-hidden", String(!active));
    panel.inert = !active;
    panel.style.pointerEvents = active ? "auto" : "none";
  });
}

function syncChrome() {
  const overContent = journey
    ? journey.getBoundingClientRect().bottom <= (topbar?.offsetHeight || 68) + 4
    : scrollY > innerHeight;
  topbar?.classList.toggle("is-over-content", overContent);
  topbar?.classList.toggle("is-solid", scrollY > 24 && !overContent);
  const journeyComplete = journeyScrollTrigger
    ? journeyScrollTrigger.progress >= 0.98
    : scrollY > innerHeight * 0.65;
  mobileCta?.classList.toggle("is-visible", journeyComplete);
}

if (journey && journeyStage && !reducedMotion) {
  const hero = document.querySelector('[data-scene-step="0"]');
  const note1 = document.querySelector('[data-scene-step="1"]');
  const note2 = document.querySelector('[data-scene-step="2"]');
  const note3 = document.querySelector('[data-scene-step="3"]');
  const arrivalTicket = document.querySelector('[data-scene-step="4"]');
  gsap.set([note1, note2, note3, arrivalTicket], { autoAlpha: 0 });
  gsap.set(hero, { autoAlpha: 1 });

  // The story deliberately holds every state before accepting the next one.
  // The final state gets the longest plateau so its address and CTA can be read.
  const storyState = { progress: 0 };
  const film = gsap.timeline({ defaults: { ease: "none" } });
  film
    .to(storyState, { progress: 0, duration: 1.2 }, 0)
    .to(storyState, { progress: 0.24, duration: 0.6 }, 1.2)
    .to(storyState, { progress: 0.24, duration: 1.15 }, 1.8)
    .to(storyState, { progress: 0.46, duration: 0.6 }, 2.95)
    .to(storyState, { progress: 0.46, duration: 1.15 }, 3.55)
    .to(storyState, { progress: 0.7, duration: 0.6 }, 4.7)
    .to(storyState, { progress: 0.7, duration: 1.25 }, 5.3)
    .to(storyState, { progress: 1, duration: 0.72 }, 6.55)
    .to(storyState, { progress: 1, duration: 3.05 }, 7.27)
    .to(hero, { autoAlpha: 0, yPercent: -8, duration: 0.32 }, 1.2)
    .fromTo(
      note1,
      { autoAlpha: 0, x: -55 },
      { autoAlpha: 1, x: 0, duration: 0.36 },
      1.32,
    )
    .to(note1, { autoAlpha: 0, x: 35, duration: 0.3 }, 2.95)
    .fromTo(
      note2,
      { autoAlpha: 0, x: 55 },
      { autoAlpha: 1, x: 0, duration: 0.36 },
      3.08,
    )
    .to(note2, { autoAlpha: 0, x: -35, duration: 0.3 }, 4.7)
    .fromTo(
      note3,
      { autoAlpha: 0, x: -55 },
      { autoAlpha: 1, x: 0, duration: 0.36 },
      4.83,
    )
    .to(note3, { autoAlpha: 0, x: 35, duration: 0.32 }, 6.55)
    .fromTo(
      arrivalTicket,
      {
        autoAlpha: 0,
        x: () => (innerWidth < 900 ? -24 : -210),
        y: () => (innerWidth < 900 ? 48 : 110),
        scale: 0.16,
        rotation: -5,
        clipPath: "inset(38% 44% 38% 44%)",
      },
      {
        autoAlpha: 1,
        x: 0,
        y: 0,
        scale: 1,
        rotation: 0,
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 0.48,
      },
      6.7,
    )
    .to(
      ".city-type-start",
      { autoAlpha: 0, xPercent: -10, duration: 0.7 },
      1.25,
    )
    .fromTo(
      ".city-type-end",
      { autoAlpha: 0, xPercent: 8 },
      { autoAlpha: 1, xPercent: 0, duration: 0.7 },
      6.55,
    )
    .to(".scene-atmosphere", { opacity: 0.72, duration: 0.7 }, 6.55);

  film.eventCallback("onUpdate", () => updateStage(storyState.progress));
  updateStage(0);

  journeyScrollTrigger = ScrollTrigger.create({
    trigger: journey,
    start: "top top",
    end: () => `+=${innerHeight * (innerWidth < 720 ? 5.4 : 6.2)}`,
    pin: journeyStage,
    animation: film,
    scrub: 0.65,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    onToggle: (self) => {
      scenePauseCall?.kill();
      if (self.isActive && !body.classList.contains("dialog-open")) {
        cargoScene?.resume();
      } else {
        scenePauseCall = gsap.delayedCall(0.7, () => cargoScene?.pause());
      }
    },
    onUpdate: syncChrome,
    onRefresh: syncChrome,
  });
} else {
  updateStage(0);
}

function clearGuidedJourney() {
  const root = document.documentElement;
  cancelAnimationFrame(guidedJourneyFrame);
  guidedJourneyFrame = 0;
  root.classList.remove("is-guided-scroll");
  if (previousScrollBehavior.value) {
    root.style.setProperty(
      "scroll-behavior",
      previousScrollBehavior.value,
      previousScrollBehavior.priority,
    );
  } else {
    root.style.removeProperty("scroll-behavior");
  }
  guidedJourneyAnimation = null;
}

function prepareGuidedJourney() {
  const root = document.documentElement;
  previousScrollBehavior = {
    value: root.style.getPropertyValue("scroll-behavior"),
    priority: root.style.getPropertyPriority("scroll-behavior"),
  };
  root.classList.add("is-guided-scroll");
  root.style.setProperty("scroll-behavior", "auto", "important");
  void getComputedStyle(root).scrollBehavior;
}

function cancelGuidedJourney() {
  if (!guidedJourneyAnimation) return;
  const frozenScroll = scrollY;
  cancelAnimationFrame(guidedJourneyFrame);
  guidedJourneyFrame = 0;
  scrollTo(0, frozenScroll);
  clearGuidedJourney();
}

function finishJourneyAtDetails(details) {
  clearGuidedJourney();
  if (location.hash !== "#details") {
    const nextUrl = new URL(location.href);
    nextUrl.hash = "details";
    history.pushState(null, "", nextUrl.href);
  }
  details.focus({ preventScroll: true });
}

function startGuidedJourney(start, destination, duration, details) {
  const animation = {
    start,
    destination,
    duration,
    elapsed: 0,
    previousTime: 0,
  };
  guidedJourneyAnimation = animation;

  function step(time) {
    if (guidedJourneyAnimation !== animation) return;
    if (animation.previousTime) {
      const frameDelta = Math.min((time - animation.previousTime) / 1000, 0.1);
      animation.elapsed += frameDelta;
    }
    animation.previousTime = time;
    const progress = Math.min(1, animation.elapsed / animation.duration);
    scrollTo(
      0,
      animation.start + (animation.destination - animation.start) * progress,
    );
    if (progress >= 1) {
      finishJourneyAtDetails(details);
      return;
    }
    guidedJourneyFrame = requestAnimationFrame(step);
  }

  guidedJourneyFrame = requestAnimationFrame(step);
}

document.querySelectorAll(".js-play-journey").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const details = document.querySelector("#details");
    if (!details) return;

    cancelGuidedJourney();
    const topbarOffset = (topbar?.getBoundingClientRect().height || 68) + 8;
    const destination = Math.max(
      0,
      scrollY + details.getBoundingClientRect().top - topbarOffset,
    );

    if (reducedMotion || !journeyScrollTrigger) {
      prepareGuidedJourney();
      scrollTo(0, destination);
      finishJourneyAtDetails(details);
      return;
    }

    if (scrollY >= destination - 8) {
      prepareGuidedJourney();
      scrollTo(0, destination);
      finishJourneyAtDetails(details);
      return;
    }

    const start = scrollY;
    const fullJourney = Math.max(destination, 1);
    const remainingShare = Math.min(1, (destination - start) / fullJourney);
    prepareGuidedJourney();
    startGuidedJourney(
      start,
      destination,
      Math.max(1.6, 8.8 * remainingShare),
      details,
    );
  });
});

addEventListener("wheel", cancelGuidedJourney, { passive: true });
addEventListener("touchstart", cancelGuidedJourney, { passive: true });
addEventListener("pointerdown", cancelGuidedJourney, { passive: true });
addEventListener("keydown", (event) => {
  if (
    [
      "ArrowDown",
      "ArrowUp",
      "PageDown",
      "PageUp",
      "Home",
      "End",
      "Escape",
      " ",
    ].includes(event.key)
  ) {
    cancelGuidedJourney();
  }
});

if (!reducedMotion) {
  gsap.from(".hero-copy > *", {
    y: 30,
    autoAlpha: 0,
    duration: 0.9,
    stagger: 0.085,
    ease: "power3.out",
    delay: 0.12,
  });

  gsap.utils
    .toArray(
      ".trust-strip article, .calculation-copy > *, .calculation-inputs li, .faq-layout > *, .final-inner > *",
    )
    .forEach((element) => {
      gsap.from(element, {
        y: 44,
        autoAlpha: 0,
        duration: 0.85,
        ease: "power3.out",
        scrollTrigger: {
          trigger: element,
          start: "top 88%",
          once: true,
        },
      });
    });

  gsap.to(".cta-route", {
    rotation: 5,
    scale: 1.08,
    ease: "none",
    scrollTrigger: {
      trigger: ".final-cta",
      start: "top bottom",
      end: "bottom top",
      scrub: 1,
    },
  });
}

addEventListener("scroll", syncChrome, { passive: true });
addEventListener("resize", syncChrome, { passive: true });
syncChrome();

document.querySelectorAll(".faq-list details").forEach((item) => {
  item.addEventListener("toggle", () => {
    if (!item.open) return;
    item
      .closest(".faq-list")
      ?.querySelectorAll("details[open]")
      .forEach((other) => {
        if (other !== item) other.open = false;
      });
  });
});

// Native dialogs keep their own focus boundary and adapt to any Bitrix height.
const leadDialog = document.querySelector("#lead-dialog");
const warehouseDialog = document.querySelector("#warehouse-dialog");
const leadDialogScroll = leadDialog?.querySelector(".dialog-scroll");
const dialogFocus = new WeakMap();
let formViewportFrame = 0;

function syncDialogViewport({ ensureActiveField = false } = {}) {
  const viewport = window.visualViewport;
  const height = viewport?.height || innerHeight;
  const offsetTop = viewport?.offsetTop || 0;
  const bottomGap = Math.max(0, innerHeight - height - offsetTop);
  document.documentElement.style.setProperty(
    "--visual-viewport-height",
    `${height}px`,
  );
  document.documentElement.style.setProperty(
    "--visual-viewport-bottom-gap",
    `${bottomGap}px`,
  );
  if (!ensureActiveField || !leadDialog?.open) return;
  cancelAnimationFrame(formViewportFrame);
  formViewportFrame = requestAnimationFrame(() => {
    const active = document.activeElement;
    const activeHost = document.querySelector("#bitrix-form-host");
    if (
      activeHost?.contains(active) &&
      active.matches('input,textarea,select,iframe,[contenteditable="true"]')
    ) {
      active.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });
}

function pauseSceneForDialog() {
  scenePauseCall?.kill();
  cargoScene?.pause();
  body.classList.add("dialog-open");
}

function resumeSceneAfterDialog() {
  if (document.querySelector("dialog[open]")) return;
  body.classList.remove("dialog-open");
  if (!document.hidden && journeyScrollTrigger?.isActive) cargoScene?.resume();
}

function openDialog(dialog, trigger = document.activeElement) {
  if (!dialog || dialog.open) return;
  document.querySelectorAll("dialog[open]").forEach((open) => open.close());
  dialogFocus.set(dialog, trigger);
  syncDialogViewport();
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  pauseSceneForDialog();
  requestAnimationFrame(() => dialog.querySelector(".dialog-close")?.focus());
}

function closeDialog(dialog) {
  if (!dialog?.open) return;
  if (typeof dialog.close === "function") dialog.close();
  else {
    dialog.removeAttribute("open");
    resumeSceneAfterDialog();
  }
}

[leadDialog, warehouseDialog].filter(Boolean).forEach((dialog) => {
  dialog.addEventListener("close", () => {
    const trigger = dialogFocus.get(dialog);
    if (trigger?.isConnected) trigger.focus();
    resumeSceneAfterDialog();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog(dialog);
  });
});

window.visualViewport?.addEventListener(
  "resize",
  () => syncDialogViewport({ ensureActiveField: true }),
  { passive: true },
);
window.visualViewport?.addEventListener("scroll", syncDialogViewport, {
  passive: true,
});
syncDialogViewport();

document.querySelectorAll(".js-open-warehouse").forEach((button) => {
  button.addEventListener("click", () => {
    lastWarehouseTrigger = button;
    track("warehouse_open");
    openDialog(warehouseDialog, button);
  });
});

document
  .querySelectorAll(".js-close-warehouse")
  .forEach((button) =>
    button.addEventListener("click", () => closeDialog(warehouseDialog)),
  );

document.querySelectorAll(".js-warehouse-directions").forEach((link) => {
  link.addEventListener("click", () => track("warehouse_directions_click"));
});

document.querySelector(".js-warehouse-phone")?.addEventListener("click", () => {
  track("warehouse_phone_click");
});

document.querySelector(".js-warehouse-cta")?.addEventListener("click", () => {
  track("warehouse_cta");
  track("cta_click", {
    location: "warehouse",
    copy: "Получить расчет",
  });
  closeDialog(warehouseDialog);
  requestAnimationFrame(() =>
    openLeadDialog("warehouse", lastWarehouseTrigger),
  );
});

// Bitrix form lifecycle.
const host = document.querySelector("#bitrix-form-host");
const fallback = leadDialog?.querySelector(".form-fallback");
const loadingStatus = leadDialog?.querySelector("[data-form-loading]");
let formState = "idle";
let formTimer = 0;
let formLoadGeneration = 0;
let loaderScript = null;
let formReadyTracked = false;
let formStarted = false;
let timedOutGeneration = -1;

function maskMetrikaFields() {
  host
    ?.querySelectorAll('input,textarea,select,[contenteditable="true"]')
    .forEach((field) => field.classList.add("ym-disable-keys"));
}

function showLoading() {
  clearTimeout(formTimer);
  fallback.hidden = true;
  loadingStatus.hidden = false;
  host.hidden = false;
  host.classList.add("is-pending");
}

function showFormError(type = "load", { trackEvent = true } = {}) {
  formState = type === "timeout" ? "slow" : "error";
  clearTimeout(formTimer);
  loadingStatus.hidden = true;
  host.hidden = false;
  host.classList.add("is-pending");
  fallback.hidden = false;
  if (trackEvent) track("form_error", { type });
  if (leadDialog?.open) fallback.querySelector("button")?.focus();
}

function handleFormReady() {
  if (!host.querySelector("iframe,.b24-form,.b24-form-wrapper")) return;
  const focusWasInFallback = fallback.contains(document.activeElement);
  formState = "ready";
  clearTimeout(formTimer);
  host.classList.remove("is-pending");
  host.hidden = false;
  loadingStatus.hidden = true;
  fallback.hidden = true;
  maskMetrikaFields();
  if (focusWasInFallback && leadDialog?.open) {
    requestAnimationFrame(() => {
      const focusTarget =
        host.querySelector(
          'input:not([type="hidden"]):not([disabled]),textarea:not([disabled]),select:not([disabled]),iframe',
        ) || leadDialog.querySelector(".dialog-close");
      focusTarget?.focus();
    });
  }
  if (!formReadyTracked) {
    formReadyTracked = true;
    track("form_ready");
  }
}

const formObserver = host
  ? new MutationObserver(() => {
      maskMetrikaFields();
      handleFormReady();
    })
  : null;
formObserver?.observe(host, { childList: true, subtree: true });

function armSlowTimeout(generation) {
  clearTimeout(formTimer);
  formTimer = window.setTimeout(() => {
    if (generation === formLoadGeneration && formState === "loading") {
      const firstTimeout = timedOutGeneration !== generation;
      timedOutGeneration = generation;
      showFormError("timeout", { trackEvent: firstTimeout });
    }
  }, 8000);
}

function injectBitrixLoader() {
  const generation = ++formLoadGeneration;
  formState = "loading";
  showLoading();
  loaderScript = document.createElement("script");
  loaderScript.dataset.b24Form = "inline/26/vtz7j6";
  loaderScript.dataset.skipMoving = "true";
  loaderScript.async = true;
  loaderScript.src = `https://cdn-ru.bitrix24.ru/b29992708/crm/form/loader_26.js?${Math.floor(Date.now() / 180000)}`;
  loaderScript.onerror = () => {
    if (generation !== formLoadGeneration) return;
    loaderScript?.remove();
    loaderScript = null;
    showFormError("script_load");
  };
  host.append(loaderScript);
  armSlowTimeout(generation);
}

function loadBitrixForm() {
  if (!host || formState === "ready" || formState === "loading") return;
  if (formState === "slow" && loaderScript?.isConnected) {
    formState = "loading";
    showLoading();
    armSlowTimeout(formLoadGeneration);
    return;
  }
  host.replaceChildren();
  injectBitrixLoader();
}

window.addEventListener("b24:form:init", (event) => {
  const form = event?.detail?.object;
  if (form?.setProperty) {
    bitrixFormObject = form;
    applyBitrixValues(form);
  }
  handleFormReady();
});

window.addEventListener("b24:form:send:success", () => {
  track("form_submit_success");
  leadDialogScroll?.scrollTo({
    top: 0,
    behavior: reducedMotion ? "auto" : "smooth",
  });
});

window.addEventListener("b24:form:send:error", () => {
  track("form_error", { type: "submit" });
});

function markFormStarted(event) {
  if (
    formStarted ||
    !event.isTrusted ||
    !event.target.matches(
      'input,textarea,select,iframe,[contenteditable="true"]',
    )
  ) {
    return;
  }
  formStarted = true;
  track("form_start");
}

host?.addEventListener("pointerdown", markFormStarted, true);
host?.addEventListener("keydown", markFormStarted, true);

host?.addEventListener(
  "input",
  (event) => {
    if (formStarted || !event.isTrusted) return;
    formStarted = true;
    track("form_start");
  },
  true,
);

function openLeadDialog(locationName, trigger = document.activeElement) {
  track("form_open", { location: locationName });
  openDialog(leadDialog, trigger);
  if (formState === "idle" || formState === "error") loadBitrixForm();
}

document.querySelectorAll(".js-open-form").forEach((button) => {
  button.addEventListener("click", () => {
    const locationName = button.dataset.ctaLocation || "unknown";
    track("cta_click", {
      location: locationName,
      copy: button.textContent.trim().slice(0, 80),
    });
    openLeadDialog(locationName, button);
  });
});

document
  .querySelectorAll(".js-close-form")
  .forEach((button) =>
    button.addEventListener("click", () => closeDialog(leadDialog)),
  );

document.querySelector(".js-retry-form")?.addEventListener("click", () => {
  loadBitrixForm();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    cancelGuidedJourney();
    cargoScene?.pause();
  } else if (
    journeyScrollTrigger?.isActive &&
    !body.classList.contains("dialog-open")
  ) {
    cargoScene?.resume();
  }
});

addEventListener("pagehide", (event) => {
  cancelGuidedJourney();
  if (event.persisted) {
    cargoScene?.pause();
    return;
  }
  clearTimeout(formTimer);
  cancelAnimationFrame(formViewportFrame);
  formObserver?.disconnect();
  cargoScene?.destroy();
});

addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  ScrollTrigger.refresh();
  if (reducedMotion) {
    cargoScene?.resume();
  } else if (
    journeyScrollTrigger?.isActive &&
    !body.classList.contains("dialog-open")
  ) {
    cargoScene?.resume();
  }
});
