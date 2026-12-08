# PROJECT_PAGE Specification

## 1. Section Order & Vertical Flow
- **Desktop (1440)**:
  1. Hero Row (`.hero__row`): y: 0, h: 900px (100vh)
  2. Info & Meta (`.info`): y: 900, h: 564px
  3. Single Image (`.section--media-single`): y: 1464, h: 838px
  4. Concept Text (`.section--text`): y: 2302, h: 700px
  5. Duo Images (`.section--media-duo`): y: 3002, h: 840px
  6. Single Image (`.section--media-single`): y: 3842, h: 958px
  7. Duo Images (`.section--media-duo`): y: 4800, h: 840px
  8. Single Images x3: y: 5640 (h: 842px), y: 6482 (h: 804px), y: 7287 (h: 804px)
  9. Duo Images (`.section--media-duo`): y: 8091, h: 840px
  10. Single Images x4: y: 8931 (h: 804px), y: 9735 (h: 901px), y: 10636 (h: 903px), y: 11539 (h: 925px)
  11. Next Project (`.next-project`): y: 12544, h: 288px
- **Phone (390)**:
  1. Hero Row: y: 0, h: 738px (~87vh)
  2. Info & Meta: y: 738, h: 769px
  3. Single Image: y: 1507, h: 229px
  4. Concept Text: y: 1736, h: 1157px
  5. Duo Images (stacked): y: 2893, h: 905px
  6. Single Image: y: 3798, h: 257px
  7. Duo Images (stacked): y: 4056, h: 823px
  8. Single Images x3: y: 4878 (h: 230px), y: 5108 (h: 221px), y: 5330 (h: 221px)
  9. Duo Images (stacked): y: 5551, h: 905px
  10. Single Images x4: y: 6456 (h: 221px), y: 6677 (h: 244px), y: 6921 (h: 244px), y: 7166 (h: 250px)
  11. Next Project: y: 7495, h: 253px

## 2. Title & Meta Layout
- **Hero Title (`h1.hero__title`)**:
  - Desktop: font-size 22.4px (1.4rem), weight 400, ls 0.5px, x: 58px, y: 435px (centered vertically with hero image).
  - Phone: font-size 23.4px, weight 400, ls 0.5px, x: 30px, y: 600px (below hero image).
- **Hero Year (`.hero__year`)**:
  - Desktop: font-size 20px, weight 400, x: 1051px (right side, aligned with h1 center y: 438px).
  - Phone: font-size 16px, weight 400, x: 30px, y: 657px (below h1).
- **Meta Block (in `.info`, 12-col grid)**:
  - Categories (`.info__left`, col-1): Desktop x: 58px, w: 95px, label 14.4px, links 20px (ls 0.5px); Phone x: 30px, w: 155px, label 14px, links 16px.
  - Role (`.info__roles`, col-start-3 col-2): Desktop x: 288px, w: 185px, label 14.4px, items 20px (line-height 28px); Phone x: 205px, w: 155px, label 14px, items 16px.
  - INFO Paragraph (`.info__right`, col-start-7 col-8): Desktop x: 714px, w: 668px (46.4vw), font-size 25px, line-height 30px, weight 400; Phone x: 30px, y: 1012px, w: 330px (84.6vw), font-size 20px, line-height 24px.

## 3. Hero Image
- **Desktop (1440)**: width 432px (30.0vw), height 586px, aspect ratio 0.737 (~1.4 / 1.9), centered horizontally at x: 504px, y: 157px.
- **Phone (390)**: width 310px (79.5vw), height 421px, aspect ratio 0.737, centered at x: 40px, y: 110px.
- **Scroll Behavior**: Normal page scroll flow; on non-touch desktop it uses shared WebGL wave/distort canvas overlay (`[data-distort-canvas]`, `shared-wave` shader).

## 4. Gallery Layout & Grid Pattern
- **Grid Structure**:
  - Desktop: side margins 58px (4%), 12-column system, gap 28px.
  - Phone: side margins 30px (7.7%), full-bleed containers, vertical gap 20px–40px.
- **Repeating Pattern**:
  1. `section--media-single` (Full-width): w: 1324px (91.9vw) on desktop, w: 310px (79.5vw) centered on phone. Aspect ratios range 1.43 to 1.71.
  2. `section--media-duo` (Paired): Desktop 2 columns side-by-side, w: 648px each (45.0vw), gap 28px, aspect ratio 0.800 (portrait) or 1.0 (square); Phone stacks into single column, w: 330px each (84.6vw), vertical gap 40px.
  3. `section--media-trio`: 3 columns on desktop, y-staggered [60px, 200px, 340px] parallax scrubbed with ScrollTrigger; stacked on mobile.
- **Gallery Vertical Gaps**: Desktop section gaps = 0 to 40px padding; images have bottom margins ~30px.

## 5. Concept Block (`.section--text`)
- **Desktop (1440)**:
  - Heading `h2.section__subtitle` (col-start-1 col-3): x: 58px, w: 303px (21vw), font-size 18px, font-weight 700, letter-spacing 0.5px, uppercase.
  - Body paragraphs (col-start-7 col-6): x: 720px, w: 662px (46vw), font-size 20px, font-weight 400, line-height 32px, gap 24px between paragraphs.
- **Phone (390)**:
  - Stacked vertically. Subtitle x: 30px, w: 330px, font-size 20px, weight 700.
  - Paragraphs x: 30px, w: 330px, font-size 20px, line-height 24px, margin-top 28px.

## 6. Next-Project Section (`.next-project`)
- **Desktop (1440)**:
  - Container: h: 288px (padded), 3-column layout.
  - Left (`.next__left`): Project title `h2.next__title`, x: 58px, w: 221px, font-size 16px, weight 400, uppercase.
  - Center (`.next__panel`): Thumbnail image w: 360px (25vw), h: 489px, aspect 0.737, centered at x: 540px.
  - Right (`.next__right`): Label "NEXT PROJECT" (`span.label_info`), x: 1269px, font-size 14.4px, uppercase.
  - Cursor & Hover: Cursor over section sets `data-hover`. Glass pill `.next__floating-label` ("View" / "Show", 77x42px) lerps to cursor (`translate(x + 30px, calc(y - 50%))`).
- **Phone (390)**:
  - Stacked: "NEXT PROJECT" top label at x: 140px, y: 7497px; Title below at x: 59px, y: 7535px; Image at x: 59px, y: 7584px, w: 273px, h: 371px. Floating cursor label disabled.

## 7. Motion & Interactions
- **Reveal Animations**:
  - Headings (`.hero__title`): `revealWords`, start `top bottom`, duration 1.05s, delay 0.5s, lineStagger 0.085s, ease `expo.out`.
  - Blocks (`.hero__year`, meta): `revealBlocks`, start `top bottom`, duration 1.05s, delay 0.5s, y: 24px, ease `expo.out`.
  - Rich Text & Info: `revealBlocks` with `clipPath: inset(0 0 100% 0) -> inset(0 0 0% 0)`, y: 24px, start `top 92%`, duration 1.05s.
  - Gallery Images: `revealItems`, start `top 88%`, clip-path scale/unmask.
- **Parallax**:
  - Desktop `(min-width: 1025px)` media-trio items: `gsap.fromTo(items, { y: [60, 200, 340][i] }, { y: 0, ease: "none", scrollTrigger: { trigger: section, start: "top bottom", end: "center center", scrub: true } })`.
- **Works Card -> Hero Transition**:
  - Flips clicked 3D card image via fixed clone into center hero rect `w: innerWidth * 0.3, h: w * (1.9 / 1.4), left: (w - b) / 2, top: (h - L) / 2`, duration 1.5s, ease `expo.inOut`.
- **Next-Project Transition**:
  - Clicking `.next-project` creates fixed clone at current thumbnail rect, fades out page content (`opacity: 0, duration: 0.35s`), animates clone to hero center (`left: (1440 - 432)/2, top: (900 - 586)/2, duration: 1.5s, ease: "expo.inOut"`), navigates route, then fades clone to 0 in 0.45s.
- **Text-Roll Effect**:
  - Links have `.cat-wave` containing `.cat-char` spans (`--i: index`) with two layers: `.cat-char-top` and `.cat-char-bot` (`aria-hidden`). Hover translates top out (-100%) and bottom in (0) with staggered transition.
- **Cursor State**:
  - `data-hover=""` attribute placed on interactive items (category links, external link, collaborators, next-project, back button). Triggers custom cursor scale.

## 8. Desktop vs Phone Differences
1. **Hero**: Desktop h1 (left) and year (right) are horizontally split across hero image; Phone stacks image -> h1 -> year vertically.
2. **Meta / Info**: Desktop is a 3-column split (1 col categories, 2 cols roles, 6 cols info); Phone places categories & roles side-by-side (2 cols) and stacks INFO paragraph below full width.
3. **Gallery Duos**: Desktop displays 2-column horizontal grid (45vw each); Phone stacks them into single column (85vw).
4. **Concept**: Desktop subtitle and body sit in separate horizontal grid columns; Phone stacks subtitle directly above body.
5. **Next Project & Cursor**: Desktop uses horizontal 3-column row with floating interactive "View" label following mouse; Phone stacks elements and hides floating cursor pill.

