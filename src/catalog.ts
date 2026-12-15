export type CatalogSection = {
  page: number;
  label: string;
};

export type Catalog = {
  id: string;
  version: string;
  documentTitle: string;
  description: string;
  company: string;
  companyEn: string;
  tagline: string;
  pageCount: number;
  pdf: string;
  pdfFileName: string;
  ogImage: string;
  siteUrl: string;
  imageWidth: number;
  imageHeight: number;
  pageDir: string;
  thumbDir: string;
  sections: CatalogSection[];
};

export type PageAssets = {
  webp: string;
  jpeg: string;
  small: string;
  thumb: string;
};

/** Public file URL, including the GitHub Pages project base (`/wannaeat-catalog/`). */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  const prefix = base.endsWith("/") ? base : `${base}/`;
  return `${prefix}${path.replace(/^\//, "")}`;
}

export function loadCatalog(): Promise<Catalog> {
  return fetch(assetUrl("catalog/catalog.json"), { cache: "no-cache" }).then((response) => {
    if (!response.ok) throw new Error("找不到型錄設定 catalog.json");
    return response.json() as Promise<Catalog>;
  });
}

export function pageAssets(catalog: Catalog, pageNumber: number): PageAssets {
  const width = Math.max(2, String(catalog.pageCount).length);
  const name = String(pageNumber).padStart(width, "0");
  const pages = catalog.pageDir.replace(/\/$/, "");
  const thumbs = catalog.thumbDir.replace(/\/$/, "");
  return {
    webp: assetUrl(`${pages}/${name}.webp`),
    jpeg: assetUrl(`${pages}/${name}.jpg`),
    small: assetUrl(`${pages}/${name}-sm.webp`),
    thumb: assetUrl(`${thumbs}/${name}.webp`),
  };
}

export function pageLabel(catalog: Catalog, pageNumber: number): string {
  const section = catalog.sections.find((item) => item.page === pageNumber);
  return section ? `第 ${pageNumber} 頁 ${section.label}` : `第 ${pageNumber} 頁`;
}
