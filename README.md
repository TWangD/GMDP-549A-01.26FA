# GMDP-549A-01.26FA
Archive of GMDP-549A-01.26FA work. Live site: https://twangd.github.io/GMDP-549A-01.26FA/

## Layout

| Folder | What it is | Live link |
| --- | --- | --- |
| `/` (`index.html`) | Placeholder landing page: a card per project (thumbnails in `thumbs/`) | https://twangd.github.io/GMDP-549A-01.26FA/ |
| `project-1/` | GMDP-549A-01.26FA Project 1: Castaic Lake motion poster | https://twangd.github.io/GMDP-549A-01.26FA/project-1/ |
| `project-2/` | GMDP-549A-01.26FA Project 2: cyborg blue whale in chrome (2D graphic, to become 3D later) | https://twangd.github.io/GMDP-549A-01.26FA/project-2/ |
| `project-3/` | GMDP-549A-01.26FA Project 3: INDEX / INSTRUCTION poster (P3 Drawing Systems) | https://twangd.github.io/GMDP-549A-01.26FA/project-3/ |
| `tools/` | Scripts that generated the graphics for Projects 2 and 3 | |

### project-1/
- `index.html`: the poster page, including all styles
- `js/`: map data (`map-data.js`), drawing code and the poster animation (`poster.js`)
- `assets/`: terrain and depth data (JSON)

### project-2/
- `index.html`: the sheet (whale image and title word)
- `css/whale.css`: all styles
- `img/whale.png`: the whale, rendered by `tools/project2_chrome_whale.py` (needs Python with numpy and Pillow). Run `python tools/project2_chrome_whale.py project-2/img/whale.png` after editing the shape tables or the light bands at the top of the script.

### project-3/
- `index.html`: the poster (Index melt over the Instruction drawing)
- `img/`, `melt/`: ink graphics and key frames made from the Part A photos
- `process/`: documentation page with the write-up for Part A and Part B
- `simulator/`: the instruction drawing simulator

### Preview locally
The pages load data with `fetch`, so open them through a local server and not by double-clicking.
In VS Code, install the **Live Server** extension, right-click an `index.html`, and choose **Open with Live Server**.
