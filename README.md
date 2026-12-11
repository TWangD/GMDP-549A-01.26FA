# GMDP-549A-01.26FA
Archive of GMDP-549A-01.26FA work. Live site: https://twangd.github.io/GMDP-549A-01.26FA/

## Layout

| Folder | What it is | Live link |
| --- | --- | --- |
| `/` (`index.html`) | Placeholder landing page: a card per project (thumbnails in `thumbs/`) | https://twangd.github.io/GMDP-549A-01.26FA/ |
| `project-1/` | GMDP-549A-01.26FA Project 1: Castaic Lake motion poster | https://twangd.github.io/GMDP-549A-01.26FA/project-1/ |
| `project-3/` | GMDP-549A-01.26FA Project 3: INDEX / INSTRUCTION poster (P3 Drawing Systems) | https://twangd.github.io/GMDP-549A-01.26FA/project-3/ |
| `img/jelly/` | Glass and chrome parts of the landing page jellyfish: bell, hub, bead (joint) | |
| `js/jellyfish.js` | Places those parts and draws the flowing veil arms and thin tentacles live on a full-window canvas; the `JELLIES` list at the top sets where and how big | |
| `tools/` | Scripts that generated Project 3's graphics, and `chrome_jellyfish.py` for the jellyfish parts (`python tools/chrome_jellyfish.py img/jelly`, needs numpy and Pillow) | |

### project-1/
- `index.html`: the poster page, including all styles
- `js/`: map data (`map-data.js`), drawing code and the poster animation (`poster.js`)
- `assets/`: terrain and depth data (JSON)

### project-3/
- `index.html`: the poster (Index melt over the Instruction drawing)
- `img/`, `melt/`: ink graphics and key frames made from the Part A photos
- `process/`: documentation page with the write-up for Part A and Part B
- `simulator/`: the instruction drawing simulator

### Preview locally
The pages load data with `fetch`, so open them through a local server and not by double-clicking.
In VS Code, install the **Live Server** extension, right-click an `index.html`, and choose **Open with Live Server**.
