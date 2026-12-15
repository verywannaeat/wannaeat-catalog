import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";

type CatalogMeta = {
  documentTitle: string;
  description: string;
  siteUrl?: string;
  ogImage: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
};

function escapeAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
}

function catalogMeta(): Plugin {
  return {
    name: "catalog-meta",
    transformIndexHtml(html) {
      const file = path.resolve("public/catalog/catalog.json");
      const catalog = JSON.parse(fs.readFileSync(file, "utf8")) as CatalogMeta;
      const site = (catalog.siteUrl ?? "").replace(/\/$/, "");
      const imagePath = `/${catalog.ogImage.replace(/^\//, "")}`;
      const image = site ? `${site}${imagePath}` : imagePath;
      const pageUrl = site ? `${site}/` : "";
      return html
        .replaceAll("__TITLE__", escapeAttr(catalog.documentTitle))
        .replaceAll("__DESCRIPTION__", escapeAttr(catalog.description))
        .replaceAll("__OG_IMAGE__", escapeAttr(image))
        .replaceAll("__OG_URL__", escapeAttr(pageUrl))
        .replaceAll("__OG_IMAGE_WIDTH__", String(catalog.ogImageWidth ?? ""))
        .replaceAll("__OG_IMAGE_HEIGHT__", String(catalog.ogImageHeight ?? ""));
    },
  };
}

export default defineConfig({
  base: "/wannaeat-catalog/",
  plugins: [catalogMeta()],
  resolve: {
    alias: {
      "page-flip": path.resolve("node_modules/page-flip/dist/js/page-flip.module.js"),
    },
  },
  build: {
    target: "es2020",
    cssCodeSplit: false,
  },
  server: {
    host: "127.0.0.1",
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
});
