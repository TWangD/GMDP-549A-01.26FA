# GMDP-549A-01.26FA
Archive of GMDP-549A-01.26FA work. Live site: https://twangd.github.io/GMDP-549A-01.26FA/

## Layout

| Folder | What it is | Live link |
| --- | --- | --- |
| `/` (`index.html`) | Placeholder landing page: a card per project (thumbnails in `thumbs/`) | https://twangd.github.io/GMDP-549A-01.26FA/ |
| `project-1/` | GMDP-549A-01.26FA Project 1: Castaic Lake motion poster | https://twangd.github.io/GMDP-549A-01.26FA/project-1/ |
| `project-2/` | GMDP-549A-01.26FA Project 2: Portrait in the Cyber Space (animated portrait with chat windows, demo only) | https://twangd.github.io/GMDP-549A-01.26FA/project-2/ |
| `project-3/` | GMDP-549A-01.26FA Project 3: INDEX / INSTRUCTION poster (P3 Drawing Systems) | https://twangd.github.io/GMDP-549A-01.26FA/project-3/ |
| `tools/` | Scripts that generated the graphics for Projects 2 and 3 | |

### project-1/
- `index.html`: the poster page, including all styles
- `js/`: map data (`map-data.js`), drawing code and the poster animation (`poster.js`)
- `assets/`: terrain and depth data (JSON)

### project-2/
- `index.html`: the page markup (stage, the two chat windows)
- `css/portrait.css`: all styles
- `js/scene.js`: the animated scene (water and lens effects, orbit lines, baitfish that follow the pointer)
- `js/chat.js`: the chat windows (demo only, nothing is sent)
- `img/`: `portrait-ink.png` (background artwork as black ink) and `baitfish-ink.png` (fish sprite), made from the colour originals with `tools/project2_ink.py`

### project-3/
- `index.html`: the poster (Index melt over the Instruction drawing)
- `img/`, `melt/`: ink graphics and key frames made from the Part A photos
- `process/`: documentation page with the write-up for Part A and Part B
- `simulator/`: the instruction drawing simulator

### Preview locally
The pages load data with `fetch`, so open them through a local server and not by double-clicking.
In VS Code, install the **Live Server** extension, right-click an `index.html`, and choose **Open with Live Server**.
