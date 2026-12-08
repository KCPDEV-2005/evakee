GOAL: Replace the current Studio page with an About Us page whose content comes from my old site (copy below). It must look and feel like it was always part of this site: same theme, typography, colors, spacing, background grid, nav, cursor, footer, page transition and reveal animations. Do NOT recreate the old site's look, and do not introduce any new visual style or animation type.

RULES: Use only existing components, tokens, fonts, colors and the existing reveal hook and page transition. No new fonts, colors, libraries, icons or WebGL. No images from the old site or from third-party hosts (the old page hotlinks template assets from framerusercontent.com, wpriverthemes.com and aixor-wp.cloudaccess.host): use no images, or the site's own assets. Animate only transform and opacity with the existing REVEAL constants from animations.js; add new constants only if needed, under ABOUT_PAGE, without changing any existing value. Do not touch other pages, the home gallery, project pages or transitions. If a step can't be done as written, say so.

SCOPE: Open only the current Studio page and its route, the nav, App.jsx routes, the footer, the Contact page (as a pattern reference for the big page title), one project page's text blocks (as a pattern reference for the small-label-left, paragraph-right layout), the shared reveal hook, global CSS tokens and animations.js. No other exploration.

STEP 1 - STUDY THE THEME (report in max 8 lines before building)
Identify and reuse: the page title style (like the large CONTACT title), the label + paragraph block pattern (CATEGORIES/ROLE/INFO/CONCEPT), section spacing, thin divider lines, button/link style, how the nav and footer are placed, and the reveal pattern (line-masked titles, fade-up text, stagger). Say which existing components you will reuse.

STEP 2 - BUILD
1. Route and nav: new route /about-us (component AboutUs) replacing Studio. Redirect /studio to /about-us. Rename the nav item from STUDIO to ABOUT US (keep position, style and active state), and update the footer, sitemap, internal links and page title/meta (title "About Us - Evakee", a short description, canonical). Lazy-load the route and prefetch it on nav hover.
2. Layout, in this order, all using existing patterns:
   a. Hero: big page title "ABOUT US" in the same style and structure as the Contact page title, with the intro statement below it (first copy block) revealed line by line.
   b. Positioning statement (the large paragraph): label "ABOUT" left, paragraph right.
   c. Stats: four figures in the existing display-number style with small labels, in a 4-column row (2x2 on mobile). Show a static number (no count-up unless an existing pattern already does it). Put them behind a constant ABOUT_PAGE.showStats so I can switch them off.
   d. Our Values: label left, three entries (I. Clarity, II. Intent, III. Long Term Thinking) with the paragraph under each, using the same numeral and spacing style as the project page blocks.
   e. Our Process: six rows (I. to VI.) each with the step name and its description, separated by the thin divider lines, with a stagger reveal.
   f. FAQ: six question/answer pairs as a static two-column list (question left, answer right), all answers visible, no accordion and no height animation.
   g. Closing: "Let's Connect" as the site's existing link/button style pointing to the Contact page, with the existing footer below.
3. Content: put all copy in one data file (aboutContent) so it is easy to edit, with the same i18n structure the site already uses (EN, and IT keys if the site has IT; leave IT empty or falling back to EN, and tell me).
4. Behavior: the page uses the shared page transition and reveal hook; titles reveal with the existing line-mask style, text and rows fade up with the existing stagger, triggered on enter, with space reserved so nothing shifts. Respect prefers-reduced-motion and timeScale.
5. Mobile: single column, labels above paragraphs, same spacing scale as other pages, nothing fixed-height, safe-area padding at the bottom.
6. Performance: text only, no images, no extra libraries, no layout animation. No long tasks over 50 ms on load or on navigating to the page, and no console errors.

COPY (use verbatim, keep line breaks in the intro):
INTRO: "At Evakee, we don't believe most brands have a design problem." / "They have a perception problem." / "The product is good, but the brand doesn't reflect it. And that's what holds growth back." / "We help businesses fix that." / "So their brand finally matches what they've built, and scaling feels natural."
TAGLINE: "Evakee Branding Studio" / "Be The Brand"
STATEMENT: "Most businesses do not have a design problem but a perception problem. When the brand does not reflect the quality of what is built, growth slows down. Evakee helps align how a business is seen with what it truly is, so scaling feels natural."
STATS: 12+ Years Experience; 25K+ Completed Projects; 110+ Award Winning; 4M+ Satisfied Clients
VALUES intro: "Everything we do is built around clarity, intent, and long term thinking. Not just how a brand looks, but how it performs."
VALUES: Clarity: "Every decision is made with purpose, so the brand feels clear, structured, and easy to trust." / Intent: "Nothing is random. Every element is designed to support how the brand is perceived and how it grows." / Long Term Thinking: "We build brands that hold up over time, not just something that looks good today."
PROCESS (title "Refined Process, Efficient Flow"): I. Discovery: "Understanding where the brand stands and what is holding it back from scaling." II. Strategy: "Defining clear positioning and how the brand should be perceived." III. Direction: "Translating strategy into a clear visual and conceptual path." IV. Development: "Building a consistent identity that works across all touchpoints." V. Refinement: "Improving and aligning details so everything feels intentional." VI. Final Delivery: "Delivering a brand system ready to be used with confidence."
FAQ (title "Frequent Queries, Quick Fixes"; intro "Whether you have specific questions or need general information, our FAQ section is here to help. From details about our services to guidance on choosing the right plan"):
I. What services does Evakee offer? "Evakee focuses on brand identity development, visual identity systems, and logo design. Our work helps businesses build clear, credible brands that stand out in competitive markets."
II. Who do you typically work with? "We primarily collaborate with founders, startups, and growing businesses that are looking to strengthen their brand identity and improve how their brand is perceived in the market."
III. What is the typical project timeline? "Most brand identity projects take between 2-4 weeks, depending on the scope and complexity of the work."
IV. How much does branding cost? "Project costs vary depending on the scope of work. Logo design, visual identity systems, and full brand identity development are priced based on the needs of each project."
V. Do you offer packaging or website design? "Yes. While our primary focus is brand identity, we also support packaging and website design as extensions of the brand system when needed."
VI. Do you offer revisions? "Yes. We include revision rounds during the design process to ensure the final identity aligns with your brand vision."
Contact details: do NOT add new ones; use whatever the Contact page and footer already use.

STEP 3 - VERIFY
Check desktop and mobile Chrome: the page looks like the rest of the site (side by side with Contact and a project page), the transition into and out of the page matches other routes, reveals are smooth, /studio redirects, nav active state works, no console errors, no layout shift, no long tasks. Report the files created/changed with one line each, the existing components reused, and anything you couldn't do as written.