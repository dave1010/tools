---
title: Image & PDF OCR
description: Extract editable text from images and scans
category: Data & File Conversion
---

# Image & PDF OCR

Choose an image or PDF, drag it onto the page, or paste a screenshot. Select the printed language and click **Extract text**. For PDFs, you can narrow the page range. Review the result and correct mistakes before copying or downloading. Starting a new extraction replaces your edits.

[Tesseract.js](https://github.com/naptha/tesseract.js) runs in a worker in your browser. The first scan downloads several megabytes of code and language data from jsDelivr. PDFs also load PDF.js to render pages one at a time. Your document and the recognized text stay in the browser.

- Use sharp, upright images with dark print on a light background. Handwriting, complex tables and multi-column pages can give poor results.
- Large pages are scaled down to limit memory use. Try a smaller page range on mobile. Stop a scan to keep the completed pages.
- For PDFs with selectable text, use the [PDF converter](https://tools.dave.engineer/tools/pdf-to-text-markdown/) for faster, more accurate extraction.
