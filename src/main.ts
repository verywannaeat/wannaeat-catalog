import { PageFlip } from "page-flip";
import { loadCatalog, pageAssets, pageLabel, type Catalog } from "./catalog";
import { ZoomController, type ZoomPage } from "./zoom";
import "./styles.css";

const PAGE_RATIO = 1165 / 1654;
const SPREAD_BREAK = 560;

const stage = must<HTMLElement>("stage");
const frame = must<HTMLElement>("book-frame");
const book = must<HTMLElement>("book");
const loader = must<HTMLElement>("loader");
const indicator = must<HTMLElement>("indicator");
const edition = must<HTMLElement>("edition");
const thumbs = must<HTMLElement>("thumbs");
const sections = must<HTMLElement>("sections");
const prev = must<HTMLButtonElement>("prev");
const next = must<HTMLButtonElement>("next");
const toolPrev = must<HTMLButtonElement>("tool-prev");
const toolNext = must<HTMLButtonElement>("tool-next");
const zoomIn = must<HTMLButtonElement>("zoom-in");
const zoomOut = must<HTMLButtonElement>("zoom-out");
const gridToggle = must<HTMLButtonElement>("grid-toggle");
const fullscreenBtn = must<HTMLButtonElement>("fullscreen");
const download = must<HTMLAnchorElement>("download");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let catalog: Catalog;
let pageFlip: PageFlip;
let zoom: ZoomController;
let gestureLocked = false;

void start();

async function start(): Promise<void> {
  try {
    catalog = await loadCatalog();
  } catch (error) {
    fail(error instanceof Error ? error.message : "型錄無法載入");
    return;
  }

  edition.textContent = `產品型錄 · ${catalog.version}`;
  download.href = `/${catalog.pdf.replace(/^\//, "")}`;
  download.download = catalog.pdfFileName;
  document.title = catalog.documentTitle;

  buildPages();
  buildThumbs();
  buildSections();
  layoutFrame();

  const startIndex = readHash() ?? 0;
  await ensureAround(startIndex);

  pageFlip = new PageFlip(book, {
    width: catalog.imageWidth,
    height: catalog.imageHeight,
    size: "stretch",
    minWidth: SPREAD_BREAK / 2,
    maxWidth: 1400,
    minHeight: 200,
    maxHeight: 2000,
    drawShadow: true,
    flippingTime: reducedMotion ? 1 : 800,
    usePortrait: true,
    autoSize: true,
    maxShadowOpacity: 0.35,
    showCover: true,
    mobileScrollSupport: false,
    swipeDistance: 40,
    clickEventForward: true,
    useMouseEvents: true,
    showPageCorners: true,
    disableFlipByClick: true,
    startPage: startIndex,
    startZIndex: 2,
  });

  book.style.minWidth = "0px";
  book.style.minHeight = "0px";

  const pages = [...book.querySelectorAll<HTMLElement>(".page")];
  pageFlip.loadFromHTML(pages);

  zoom = new ZoomController(
    must<HTMLElement>("zoom"),
    stage,
    () => zoomPages(),
    (locked) => {
      gestureLocked = locked;
      if (locked) releaseFlipGesture();
    },
  );

  pageFlip.on("flip", () => {
    updateChrome(true);
    if (zoom.isOpen()) zoom.refresh();
    prefetchAhead();
  });
  pageFlip.on("changeState", (event) => {
    if (event.data === "flipping") updateShift(true);
  });
  pageFlip.on("changeOrientation", () => {
    layoutFrame();
    updateChrome(false);
    if (zoom.isOpen()) zoom.refresh();
  });
  pageFlip.on("init", () => {
    updateChrome(false);
    hideLoader();
    prefetchAll();
  });

  prev.addEventListener("click", () => void step(-1));
  next.addEventListener("click", () => void step(1));
  toolPrev.addEventListener("click", () => void step(-1));
  toolNext.addEventListener("click", () => void step(1));
  zoomIn.addEventListener("click", () => zoom.zoomBy(1.35));
  zoomOut.addEventListener("click", () => {
    if (!zoom.isOpen()) return;
    if (zoom.getScale() <= 1.2) zoom.close();
    else zoom.zoomBy(1 / 1.35);
  });
  gridToggle.addEventListener("click", toggleGrid);
  fullscreenBtn.addEventListener("click", () => void toggleFullscreen());
  window.addEventListener("resize", () => layoutFrame(), true);
  window.visualViewport?.addEventListener("resize", () => {
    layoutFrame();
    pageFlip.update();
  });
  window.addEventListener("hashchange", () => {
    const index = readHash();
    if (index == null || visibleIndexes().includes(index)) return;
    void goTo(index);
  });
  window.addEventListener("keydown", onKey);
  document.addEventListener("fullscreenchange", syncFullscreenButton);
}

function buildPages(): void {
  for (let index = 0; index < catalog.pageCount; index += 1) {
    const page = document.createElement("div");
    page.className = "page";
    if (index === 0 || index === catalog.pageCount - 1) page.dataset.density = "hard";
    const image = document.createElement("img");
    image.alt = pageLabel(catalog, index + 1);
    image.draggable = false;
    image.decoding = "async";
    image.dataset.page = String(index);
    const assets = pageAssets(catalog, index + 1);
    image.dataset.jpeg = assets.jpeg;
    image.dataset.webp = assets.webp;
    image.dataset.small = assets.small;
    page.appendChild(image);
    book.appendChild(page);
  }
}

function buildThumbs(): void {
  for (let index = 0; index < catalog.pageCount; index += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "thumb";
    button.dataset.index = String(index);
    button.setAttribute("role", "option");
    const number = index + 1;
    button.setAttribute("aria-label", pageLabel(catalog, number));
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.src = pageAssets(catalog, number).thumb;
    button.appendChild(image);
    button.addEventListener("click", () => void goTo(index));
    thumbs.appendChild(button);
  }
}

function buildSections(): void {
  if (catalog.sections.length === 0) return;
  for (const section of catalog.sections) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "section-chip";
    button.dataset.page = String(section.page);
    button.textContent = section.label;
    button.addEventListener("click", () => void goTo(section.page - 1));
    sections.appendChild(button);
  }
}

function layoutFrame(): void {
  const availW = stage.clientWidth;
  const availH = stage.clientHeight;
  const spreadWidth = Math.min(availW, availH * PAGE_RATIO * 2);
  const portrait = spreadWidth < SPREAD_BREAK;
  const width = portrait ? Math.min(availW, availH * PAGE_RATIO) : spreadWidth;
  frame.style.width = `${Math.max(160, Math.floor(width - (portrait ? 20 : 36)))}px`;
}

function displaySrc(index: number): string {
  const assets = pageAssets(catalog, index + 1);
  const narrow = window.matchMedia("(max-width: 720px)").matches;
  return narrow ? assets.small : assets.webp;
}

function imageFor(index: number): HTMLImageElement | undefined {
  return book.querySelector<HTMLImageElement>(`img[data-page="${index}"]`) ?? undefined;
}

function imagesFor(index: number): HTMLImageElement[] {
  return [...document.querySelectorAll<HTMLImageElement>(`img[data-page="${index}"]`)];
}

async function loadInto(image: HTMLImageElement, src: string): Promise<void> {
  if (!src) return;
  if (image.dataset.loaded === src && image.complete && image.naturalWidth > 0) return;
  await new Promise<void>((resolve) => {
    const finish = (loaded: string) => {
      image.dataset.loaded = loaded;
      resolve();
    };
    image.onload = () => finish(src);
    image.onerror = () => {
      const jpeg = image.dataset.jpeg;
      if (jpeg && src !== jpeg) {
        image.onerror = () => finish(jpeg);
        image.src = jpeg;
        return;
      }
      finish(src);
    };
    image.src = src;
  });
}

async function ensureAround(index: number): Promise<void> {
  const jobs: Promise<void>[] = [];
  for (let cursor = index - 2; cursor <= index + 3; cursor += 1) {
    if (cursor < 0 || cursor >= catalog.pageCount) continue;
    const src = displaySrc(cursor);
    for (const image of imagesFor(cursor)) jobs.push(loadInto(image, src));
  }
  await Promise.all(jobs);
}

function prefetchAhead(): void {
  const index = pageFlip.getCurrentPageIndex();
  void ensureAround(index);
}

function prefetchAll(): void {
  const order: number[] = [];
  const start = pageFlip.getCurrentPageIndex();
  for (let distance = 0; distance < catalog.pageCount; distance += 1) {
    for (const index of [start + distance, start - distance]) {
      if (index >= 0 && index < catalog.pageCount && !order.includes(index)) order.push(index);
    }
  }
  let cursor = 0;
  const pump = () => {
    if (cursor >= order.length) return;
    const index = order[cursor];
    cursor += 1;
    const image = imageFor(index);
    if (!image || image.dataset.loaded === displaySrc(index)) {
      pump();
      return;
    }
    void loadInto(image, displaySrc(index)).then(pump);
  };
  pump();
}

function visibleIndexes(): number[] {
  const index = pageFlip.getCurrentPageIndex();
  const orientation = pageFlip.getOrientation();
  if (orientation === "portrait" || index === 0 || index === catalog.pageCount - 1) return [index];
  return [index, Math.min(catalog.pageCount - 1, index + 1)];
}

function updateShift(animate: boolean): void {
  frame.classList.toggle("is-instant", !animate || reducedMotion);
  const orientation = pageFlip.getOrientation();
  const index = pageFlip.getCurrentPageIndex();
  const single = orientation === "landscape";
  frame.classList.toggle("is-cover", single && index === 0);
  frame.classList.toggle("is-back", single && index === catalog.pageCount - 1);
}

function updateChrome(animateShift: boolean): void {
  updateShift(animateShift);
  const visible = visibleIndexes();
  const total = catalog.pageCount;
  const text =
    visible.length === 2 ? `${visible[0] + 1}–${visible[1] + 1} / ${total}` : `${visible[0] + 1} / ${total}`;
  indicator.textContent = text;
  const spoken =
    visible.length === 2
      ? `第 ${visible[0] + 1} 到 ${visible[1] + 1} 頁，共 ${total} 頁`
      : `第 ${visible[0] + 1} 頁，共 ${total} 頁`;
  indicator.setAttribute("aria-label", spoken);

  const atStart = visible[0] === 0;
  const atEnd = visible[visible.length - 1] === total - 1;
  for (const button of [prev, toolPrev]) button.disabled = atStart;
  for (const button of [next, toolNext]) button.disabled = atEnd;

  for (const thumb of thumbs.querySelectorAll<HTMLButtonElement>(".thumb")) {
    const index = Number(thumb.dataset.index);
    const active = visible.includes(index);
    thumb.classList.toggle("is-active", active);
    thumb.setAttribute("aria-selected", active ? "true" : "false");
    if (active && index === visible[0]) {
      const left = thumb.offsetLeft - thumbs.clientWidth / 2 + thumb.clientWidth / 2;
      thumbs.scrollTo({ left, behavior: reducedMotion ? "auto" : "smooth" });
    }
  }

  for (const chip of sections.querySelectorAll<HTMLButtonElement>(".section-chip")) {
    const page = Number(chip.dataset.page);
    chip.classList.toggle("is-active", visible.includes(page - 1));
  }

  const requested = readHash();
  const hashIndex = requested != null && visible.includes(requested) ? requested : visible[0];
  const hash = `#page/${hashIndex + 1}`;
  if (location.hash !== hash) history.replaceState(null, "", hash);
}

async function step(direction: -1 | 1): Promise<void> {
  if (gestureLocked) return;
  const index = pageFlip.getCurrentPageIndex();
  const jump = pageFlip.getOrientation() === "portrait" ? 1 : 2;
  await ensureAround(index + direction * jump);
  if (zoom.isOpen()) {
    const visible = visibleIndexes();
    const target = direction > 0 ? visible[visible.length - 1] + 1 : visible[0] - 1;
    if (target < 0 || target >= catalog.pageCount) return;
    pageFlip.turnToPage(target);
    zoom.refresh();
    return;
  }
  if (reducedMotion) {
    if (direction > 0) pageFlip.turnToNextPage();
    else pageFlip.turnToPrevPage();
    return;
  }
  if (direction > 0) pageFlip.flipNext();
  else pageFlip.flipPrev();
}

async function goTo(index: number): Promise<void> {
  const clamped = Math.min(catalog.pageCount - 1, Math.max(0, index));
  await ensureAround(clamped);
  frame.classList.add("is-instant");
  pageFlip.turnToPage(clamped);
  if (zoom.isOpen()) zoom.refresh();
}

function zoomPages(): ZoomPage[] {
  return visibleIndexes().map((index) => {
    const assets = pageAssets(catalog, index + 1);
    return { src: assets.jpeg, fallback: assets.webp, alt: pageLabel(catalog, index + 1) };
  });
}

function toggleGrid(): void {
  const open = thumbs.classList.toggle("is-grid");
  sections.hidden = !open;
  gridToggle.setAttribute("aria-pressed", open ? "true" : "false");
  gridToggle.setAttribute("aria-label", open ? "關閉頁面一覽" : "頁面一覽");
}

async function toggleFullscreen(): Promise<void> {
  const element = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (element.requestFullscreen) await element.requestFullscreen();
    else element.webkitRequestFullscreen?.();
  } catch {
    document.body.classList.toggle("is-ios-fill");
  }
  syncFullscreenButton();
}

function syncFullscreenButton(): void {
  const on = Boolean(document.fullscreenElement);
  fullscreenBtn.setAttribute("aria-pressed", on ? "true" : "false");
  fullscreenBtn.setAttribute("aria-label", on ? "離開全螢幕" : "全螢幕");
}

function onKey(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
  if (event.key === "ArrowRight" || event.key === "PageDown" || event.key === " ") {
    event.preventDefault();
    void step(1);
  } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
    event.preventDefault();
    void step(-1);
  } else if (event.key === "Home") {
    event.preventDefault();
    void goTo(0);
  } else if (event.key === "End") {
    event.preventDefault();
    void goTo(catalog.pageCount - 1);
  } else if (event.key === "+" || event.key === "=") {
    zoom.zoomBy(1.25);
  } else if (event.key === "-" || event.key === "_") {
    if (zoom.isOpen()) zoom.zoomBy(1 / 1.25);
  } else if (event.key === "0") {
    zoom.close();
  } else if (event.key === "f" || event.key === "F") {
    void toggleFullscreen();
  } else if (event.key === "Escape" && zoom.isOpen()) {
    zoom.close();
  } else if (event.key === "g" || event.key === "G") {
    toggleGrid();
  }
}

function readHash(): number | null {
  const match = location.hash.match(/^#page\/(\d+)$/i);
  if (!match) return null;
  const page = Number(match[1]);
  if (!Number.isInteger(page) || page < 1 || page > catalog.pageCount) return null;
  return page - 1;
}

function releaseFlipGesture(): void {
  const flip = pageFlip as PageFlip & { isUserTouch?: boolean; isUserMove?: boolean };
  flip.isUserTouch = false;
  flip.isUserMove = false;
  const ui = pageFlip.getUI();
  ui.touchPoint = null;
}

function hideLoader(): void {
  loader.classList.add("is-done");
  window.setTimeout(() => loader.remove(), 400);
}

function fail(message: string): void {
  loader.classList.add("is-error");
  const line = loader.querySelector(".loader-en");
  if (line) line.textContent = message;
}

function must<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}
