BUGS (two): 
1) HOME GALLERY IMAGES load slowly or unreliably (blank/black/red cards, late pop-in). It used to load fast at full quality, so a recent change probably caused a regression.
2) PROJECT PAGE "NEXT PROJECT": when I click "next project" at the bottom, the title and year change but the cover image stays the old project's, and then the opening animation starts after that. It happens only sometimes, which suggests a timing problem.

RULES: Image quality must NOT drop. Do not downscale, recompress or lower the resolution of any image, and do not change texture quality settings (anisotropy, filtering, color space, mipmaps) unless the original code did it. Do not change any animation design or add dependencies. If a step can't be done as written, say so.

SCOPE: Open only the home gallery component, the texture/image loader, the data file listing the images, the project page (hero, title/year, "next project" section), the transition code that runs on "next project", index.html and animations.js. Do not explore anything else. No ANALYSIS files, no bundles.

STEP 1 - FIND THE REGRESSION (max 8 lines in your reply, before editing)
Run `git log -n 15 --stat` and `git diff` limited to the files above to find what changed in the loader, gallery, data file or project page since images loaded fast. Report the commit/change that most likely broke it. Also report: how many textures load at once, whether the first render waits for them, whether textures are reloaded or disposed on route changes, any 404/wrong path/CORS errors, and for the project bug: where the title/year and the cover texture each come from, whether the cover is tied to stale state/ref/missing key, whether the opening animation is triggered by mount, a texture callback or a route change, and whether an old timeline, ScrollTrigger or async texture load can finish after the slug changed.

STEP 2 - FIX GALLERY LOADING (same quality)
- Undo or correct whatever the regression was.
- Keep the original image files and quality. Improve speed only by loading smarter: load the visible cards first, then the rest in background batches of 4; use ImageBitmapLoader/createImageBitmap and decode before GPU upload; add <link rel="preload"> for the first 6 card images.
- Use one shared texture cache (Map by URL) for the gallery, All Works and project pages. Never reload a cached texture and never dispose one still in use.
- Show a short loading state (progress bar or logo on the plain background) until the first visible cards are ready, then fade them in. No black/red/empty placeholders and no pop-in.
- If an image fails, retry once, then show a neutral flat card and console.warn the URL.

STEP 3 - FIX NEXT-PROJECT BUG
- One `currentProject` object (slug, title, year, cover) drives title, year and cover together in the same frame.
- Key the project page and hero by slug so they fully remount on every project change.
- On leaving a project, kill all its timelines/ScrollTriggers (gsap.context().revert()), cancel its in-flight texture loads and ignore any load result whose slug is not the current slug.
- Preload and decode the next project's cover BEFORE switching pages. Show the new title/year only after that cover is ready. If it takes over 1.5s, wait on the plain background instead of showing a wrong or old image.
- Play the opening animation exactly once per project, only after the new cover is ready, never on a late callback, re-render or hot update.
- Ignore "next project" clicks while a transition runs.
- Add a dev-only check: if the title slug and the cover slug differ, console.error.

STEP 4 - VERIFY
Test with network throttled to Slow 4G and with a hard reload. Report the regression you found, before/after time until the first visible gallery cards and the number of images loaded before the first frame, and confirm image files and quality are unchanged. Click "next project" 20 times (fast and slow): title, year and cover must always match and the opening animation must play once, after the cover is ready. List each changed file with one line, and state plainly any step you couldn't do as written.