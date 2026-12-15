export type ZoomPage = {
  src: string;
  fallback: string;
  alt: string;
};

type Point = { x: number; y: number };

const MIN_SCALE = 1;
const MAX_SCALE = 4;

export class ZoomController {
  private readonly surface: HTMLElement;
  private scale = 1;
  private panX = 0;
  private panY = 0;
  private baseWidth = 0;
  private baseHeight = 0;
  private pages: ZoomPage[] = [];
  private pointers = new Map<number, Point>();
  private pinch: { distance: number; scale: number } | null = null;
  private lastToggle = 0;
  private panOrigin: { x: number; y: number; panX: number; panY: number } | null = null;
  private moved = false;

  constructor(
    private readonly layer: HTMLElement,
    private readonly stage: HTMLElement,
    private readonly getPages: () => ZoomPage[],
    private readonly onGestureLock: (locked: boolean) => void,
  ) {
    this.surface = layer.querySelector(".zoom-surface") as HTMLElement;
    this.bind();
  }

  isOpen(): boolean {
    return !this.layer.hidden;
  }

  getScale(): number {
    return this.scale;
  }

  open(focus?: Point): void {
    this.pages = this.getPages();
    this.renderPages();
    this.layer.hidden = false;
    this.scale = 1;
    this.panX = 0;
    this.panY = 0;
    this.measure();
    if (focus) this.zoomBy(1.8, focus.x, focus.y);
    else this.apply();
  }

  close(): void {
    this.layer.hidden = true;
    this.scale = 1;
    this.panX = 0;
    this.panY = 0;
    this.pinch = null;
    this.panOrigin = null;
    this.pointers.clear();
    this.onGestureLock(false);
  }

  refresh(): void {
    if (!this.isOpen()) return;
    const focusScale = this.scale;
    const focusPanX = this.panX;
    const focusPanY = this.panY;
    this.pages = this.getPages();
    this.renderPages();
    this.measure();
    this.scale = focusScale;
    this.panX = focusPanX;
    this.panY = focusPanY;
    this.clamp();
    this.apply();
  }

  toggle(focus?: Point): void {
    const now = Date.now();
    if (now - this.lastToggle < 350) return;
    this.lastToggle = now;
    if (this.isOpen() && this.scale > 1.05) this.close();
    else if (this.isOpen()) this.zoomBy(2, focus?.x, focus?.y);
    else this.open(focus);
  }

  zoomBy(factor: number, clientX?: number, clientY?: number): void {
    if (!this.isOpen()) this.open();
    this.measure();
    const rect = this.stage.getBoundingClientRect();
    const x = clientX ?? rect.left + rect.width / 2;
    const y = clientY ?? rect.top + rect.height / 2;
    this.scaleAround(this.scale * factor, x, y);
  }

  private renderPages(): void {
    this.surface.replaceChildren();
    for (const page of this.pages) {
      const image = document.createElement("img");
      image.alt = page.alt;
      image.draggable = false;
      image.src = page.src;
      image.addEventListener("error", () => {
        if (image.src.endsWith(page.fallback)) return;
        image.src = page.fallback;
      });
      this.surface.appendChild(image);
    }
  }

  private measure(): void {
    const rect = this.stage.getBoundingClientRect();
    const count = Math.max(1, this.pages.length);
    const aspect = (1165 * count) / 1654;
    let height = rect.height * 0.94;
    let width = height * aspect;
    if (width > rect.width * 0.96) {
      width = rect.width * 0.96;
      height = width / aspect;
    }
    this.baseWidth = width;
    this.baseHeight = height;
    this.surface.style.width = `${width}px`;
    this.surface.style.height = `${height}px`;
  }

  private scaleAround(next: number, clientX: number, clientY: number): void {
    const rect = this.stage.getBoundingClientRect();
    const previous = this.scale;
    const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next));
    const originX = (rect.width - this.baseWidth) / 2 + this.panX;
    const originY = (rect.height - this.baseHeight) / 2 + this.panY;
    const localX = (clientX - rect.left - originX) / previous;
    const localY = (clientY - rect.top - originY) / previous;
    this.scale = clamped;
    this.panX = clientX - rect.left - (rect.width - this.baseWidth) / 2 - localX * clamped;
    this.panY = clientY - rect.top - (rect.height - this.baseHeight) / 2 - localY * clamped;
    if (this.scale === 1) {
      this.panX = 0;
      this.panY = 0;
    }
    this.clamp();
    this.apply();
  }

  private clamp(): void {
    const rect = this.stage.getBoundingClientRect();
    const scaledW = this.baseWidth * this.scale;
    const scaledH = this.baseHeight * this.scale;
    const margin = 48;
    const minX = margin - scaledW - (rect.width - this.baseWidth) / 2;
    const maxX = rect.width - margin - (rect.width - this.baseWidth) / 2;
    const minY = margin - scaledH - (rect.height - this.baseHeight) / 2;
    const maxY = rect.height - margin - (rect.height - this.baseHeight) / 2;
    if (scaledW <= rect.width) this.panX = 0;
    else this.panX = Math.min(maxX, Math.max(minX, this.panX));
    if (scaledH <= rect.height) this.panY = 0;
    else this.panY = Math.min(maxY, Math.max(minY, this.panY));
  }

  private apply(): void {
    const rect = this.stage.getBoundingClientRect();
    const x = (rect.width - this.baseWidth) / 2 + this.panX;
    const y = (rect.height - this.baseHeight) / 2 + this.panY;
    this.surface.style.transform = `translate(${x}px, ${y}px) scale(${this.scale})`;
  }

  private bind(): void {
    const down = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      this.moved = false;
      if (this.pointers.size === 2) {
        event.preventDefault();
        event.stopPropagation();
        const [a, b] = [...this.pointers.values()];
        this.onGestureLock(true);
        if (!this.isOpen()) this.open();
        this.pinch = {
          distance: Math.hypot(a.x - b.x, a.y - b.y),
          scale: this.scale,
        };
        this.panOrigin = null;
      } else if (this.isOpen() && this.pointers.size === 1 && this.scale > 1) {
        this.panOrigin = { x: event.clientX, y: event.clientY, panX: this.panX, panY: this.panY };
      }
    };

    const move = (event: PointerEvent) => {
      if (!this.pointers.has(event.pointerId)) return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.pointers.size >= 2 && this.pinch) {
        event.preventDefault();
        event.stopPropagation();
        const [a, b] = [...this.pointers.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinch.distance > 0) {
          this.moved = true;
          this.scaleAround(this.pinch.scale * (distance / this.pinch.distance), (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        return;
      }
      if (this.panOrigin && this.isOpen()) {
        const dx = event.clientX - this.panOrigin.x;
        const dy = event.clientY - this.panOrigin.y;
        if (Math.hypot(dx, dy) > 3) this.moved = true;
        this.panX = this.panOrigin.panX + dx;
        this.panY = this.panOrigin.panY + dy;
        this.clamp();
        this.apply();
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const up = (event: PointerEvent) => {
      this.pointers.delete(event.pointerId);
      if (this.pointers.size < 2) {
        this.pinch = null;
        this.onGestureLock(false);
      }
      if (this.pointers.size === 0) this.panOrigin = null;
      else if (this.isOpen() && this.scale > 1) {
        const remaining = [...this.pointers.values()][0];
        this.panOrigin = { x: remaining.x, y: remaining.y, panX: this.panX, panY: this.panY };
      }
      if (this.isOpen() && this.scale <= 1.02 && this.moved) this.close();
    };

    this.stage.addEventListener("pointerdown", down, true);
    this.stage.addEventListener("pointermove", move, true);
    this.stage.addEventListener("pointerup", up, true);
    this.stage.addEventListener("pointercancel", up, true);

    this.stage.addEventListener(
      "touchmove",
      (event) => {
        if (this.pointers.size >= 2 || (this.isOpen() && this.scale > 1)) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      { capture: true, passive: false },
    );

    this.stage.addEventListener(
      "wheel",
      (event) => {
        if (!event.ctrlKey && !this.isOpen()) return;
        event.preventDefault();
        if (!this.isOpen()) this.open();
        const factor = event.deltaY > 0 ? 0.92 : 1.08;
        this.zoomBy(factor, event.clientX, event.clientY);
      },
      { passive: false },
    );

    this.stage.addEventListener("dblclick", (event) => {
      event.preventDefault();
      this.toggle({ x: event.clientX, y: event.clientY });
    });

    let lastTap = 0;
    let lastPoint: Point | null = null;
    this.stage.addEventListener("touchend", (event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, a")) return;
      if (event.changedTouches.length !== 1 || this.pointers.size > 0) return;
      const touch = event.changedTouches[0];
      const now = Date.now();
      const point = { x: touch.clientX, y: touch.clientY };
      if (
        lastPoint &&
        now - lastTap < 280 &&
        Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) < 24
      ) {
        this.toggle(point);
        lastTap = 0;
        lastPoint = null;
        return;
      }
      lastTap = now;
      lastPoint = point;
    });

    window.addEventListener("resize", () => {
      if (!this.isOpen()) return;
      this.measure();
      this.clamp();
      this.apply();
    });
  }
}
