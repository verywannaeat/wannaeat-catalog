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

export function loadCatalog(): Promise<Catalog> {
  return fetch("/catalog/catalog.json", { cache: "no-cache" }).then((response) => {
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
    webp: `/${pages}/${name}.webp`,
    jpeg: `/${pages}/${name}.jpg`,
    small: `/${pages}/${name}-sm.webp`,
    thumb: `/${thumbs}/${name}.webp`,
  };
}

export function pageLabel(catalog: Catalog, pageNumber: number): string {
  const section = catalog.sections.find((item) => item.page === pageNumber);
  return section ? `第 ${pageNumber} 頁 ${section.label}` : `第 ${pageNumber} 頁`;
}
