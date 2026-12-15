declare module "page-flip" {
  export class PageFlip {
    constructor(element: HTMLElement, settings: Record<string, unknown>);
    loadFromHTML(items: HTMLElement[]): void;
    on(event: "flip", callback: (event: { data: number }) => void): this;
    on(event: "init", callback: (event: { data: { page: number; mode: string } }) => void): this;
    on(event: "changeOrientation", callback: (event: { data: "portrait" | "landscape" }) => void): this;
    on(event: "changeState", callback: (event: { data: string }) => void): this;
    flipNext(corner?: "top" | "bottom"): void;
    flipPrev(corner?: "top" | "bottom"): void;
    turnToPage(page: number): void;
    turnToNextPage(): void;
    turnToPrevPage(): void;
    getCurrentPageIndex(): number;
    getPageCount(): number;
    getOrientation(): "portrait" | "landscape";
    getState(): string;
    update(): void;
    getUI(): { touchPoint: unknown };
  }
}
