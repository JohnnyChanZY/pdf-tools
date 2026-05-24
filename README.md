# PDF Tools

A web-based PDF utility built with FastAPI and vanilla JavaScript.

## Features

- **Add Blank Pages**: Upload a PDF and insert blank pages at any position. Click the `+` buttons between pages to add as many blanks as needed.
- **Merge PDFs**: Upload two PDFs, select pages from either source, drag to reorder, and merge into a single PDF.

## Install

```bash
pip install -r requirements.txt
```

## Usage

```bash
python main.py
```

Then open http://localhost:8000 in your browser.

Or double-click `start.bat` on Windows to install dependencies and start automatically.

## Tech Stack

- **Backend**: FastAPI + PyMuPDF
- **Frontend**: HTML/CSS/JavaScript + SortableJS
