#!/usr/bin/env python3
"""Rebuild catalog page images from a PDF.

Each PDF page must already be a full-page image (the Wanna Eat catalog is
exported that way). The script extracts those images without resampling the
full-size JPEG, then writes WebP display files, a lighter WebP, thumbnails,
and a JPEG cover for link previews.

Usage:
  python3 scripts/import-catalog.py path/to/catalog.pdf
  python3 scripts/import-catalog.py path/to/catalog.pdf --out public/catalog
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image


def main() -> None:
    parser = argparse.ArgumentParser(description="Import a catalog PDF into public/catalog")
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--out", type=Path, default=Path("public/catalog"))
    parser.add_argument("--full-quality", type=int, default=84)
    parser.add_argument("--small-height", type=int, default=1100)
    parser.add_argument("--thumb-height", type=int, default=240)
    args = parser.parse_args()

    pdf = args.pdf.resolve()
    if not pdf.is_file():
        sys.exit(f"PDF not found: {pdf}")
    if shutil.which("pdfimages") is None:
        sys.exit("pdfimages is required (install poppler-utils).")

    out = args.out
    pages_dir = out / "pages"
    thumbs_dir = out / "thumbs"
    pages_dir.mkdir(parents=True, exist_ok=True)
    thumbs_dir.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        extracted = Path(tmp)
        subprocess.check_call(["pdfimages", "-j", str(pdf), str(extracted / "page")])
        files = sorted(extracted.glob("page-*.jpg"))
        if not files:
            sys.exit("No JPEG pages were extracted. The PDF pages need to be images.")

        width = max(2, len(str(len(files))))
        first_size: tuple[int, int] | None = None
        for index, source in enumerate(files, start=1):
            image = Image.open(source).convert("RGB")
            if first_size is None:
                first_size = image.size
            name = str(index).zfill(width)
            shutil.copyfile(source, pages_dir / f"{name}.jpg")
            image.save(pages_dir / f"{name}.webp", "WEBP", quality=args.full_quality, method=6)
            small_h = min(args.small_height, image.height)
            small_w = round(image.width * small_h / image.height)
            small = image.resize((small_w, small_h), Image.Resampling.LANCZOS)
            small.save(pages_dir / f"{name}-sm.webp", "WEBP", quality=76, method=6)
            thumb_h = min(args.thumb_height, image.height)
            thumb_w = round(image.width * thumb_h / image.height)
            thumb = image.resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
            thumb.save(thumbs_dir / f"{name}.webp", "WEBP", quality=68, method=6)
            print(f"{name} {image.size[0]}x{image.size[1]}")

        cover = Image.open(files[0]).convert("RGB")
        og_w = 1200
        og_h = round(cover.height * og_w / cover.width)
        cover.resize((og_w, og_h), Image.Resampling.LANCZOS).save(
            out / "og.jpg", "JPEG", quality=82, optimize=True, progressive=True
        )

    config_path = out / "catalog.json"
    if config_path.is_file():
        config = json.loads(config_path.read_text(encoding="utf-8"))
    else:
        config = {
            "id": "catalog",
            "version": "v1",
            "documentTitle": "產品型錄",
            "description": "",
            "company": "",
            "companyEn": "",
            "tagline": "",
            "pdf": "catalog/catalog.pdf",
            "pdfFileName": "catalog.pdf",
            "ogImage": "catalog/og.jpg",
            "siteUrl": "",
            "pageDir": "catalog/pages",
            "thumbDir": "catalog/thumbs",
            "sections": [],
        }
    config["pageCount"] = len(files)
    config["imageWidth"] = first_size[0] if first_size else 0
    config["imageHeight"] = first_size[1] if first_size else 0
    config["ogImageWidth"] = 1200
    config["ogImageHeight"] = og_h
    config_path.write_text(json.dumps(config, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    pdf_name = Path(str(config.get("pdf", "catalog/catalog.pdf"))).name
    destination_pdf = out / pdf_name
    shutil.copyfile(pdf, destination_pdf)
    print(f"Wrote {len(files)} pages, {destination_pdf.name}, and updated {config_path}")


if __name__ == "__main__":
    main()
