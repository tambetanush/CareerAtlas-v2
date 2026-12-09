# Atlas UI — design spec (branch `atlas-ui`)

Goal: make CareerAtlas fun to use, like an old explorer's map, rather than a corporate dashboard.
Merge into `v2-main` only once the whole vision below is in place.

## Identity (done)
- **Paper:** parchment cards with torn, uneven edges. Use the `.paper` class (the `Card` component already has it).
  - The edges come from the SVG filter `#atlas-rough-edge` (`components/atlas/paper-defs.tsx`), applied to `::before` so text stays sharp.
  - The grain and stains are inline SVG noise, so there are no image files.
- **Ink:** dark brown `--foreground`, sepia `--primary`, wax-seal red `--coral`, gilt `--gold`, leather `--leather`.
- **Type:**
  - IM Fell English for headings (`font-display`)
  - EB Garamond for body text (`font-sans`)
  - Cinzel for the spine and gilt lettering (`font-spine`, `.gilt`)
- **Logo:** a compass rose with a red X above north (`components/atlas/compass-logo.tsx`).
- **Navbar:** a leather book spine across the top with gilt labels and raised bands between them. On mobile it sits along the bottom edge.
- **Themes:** removed. There is one Atlas identity.

## Pages (to build, in order)
1. **Roadmap:** a dashed treasure trail running top to bottom, drawn in as you scroll.
   - Milestones alternate left and right of the trail.
   - Each one is a landmark: done is a flag, current is a red X, upcoming is faded ink.
2. **Jobs:** a deck of cards. Flip or swipe through them one at a time.
   - The front shows the role and the match %, and the back shows the have/missing skills.
   - Keyboard arrows work. A list view stays available as a fallback.
3. **GitHub:** a leather-bound book.
   - The first spread is the summary and global stats. Turn the page for each repo.
4. **Gaps:** burnt holes in the paper, each with a handwritten label.
   - Clicking a hole zooms through it to a torn scrap below that holds the gap's details.
5. **Dashboard:** an explorer's desk. Each object links to a page and shows a small live stat:

   | Object | Opens |
   |---|---|
   | Treasure map | Roadmap |
   | Card deck | Jobs |
   | Book | GitHub |
   | Holed paper | Gaps |

6. **Landing:** 4 map pieces around a compass that rotate clockwise as you scroll (clicking also works).
   - Each piece shows one step.
   - A pinned wax seal reads "Begin the expedition".
7. **Profile:** the "ship's manifest". **Onboarding:** an "expedition charter" stamped with a wax seal.
   - While the resume is processed, the message just says "Processing, please wait…".
8. **Sound:** small effects generated in the browser (paper rustle, page turn, seal stamp).
   - Muted by default, with a toggle on the spine.

## Rules
- Read each page before restyling it, so no feature is lost.
- Every animation needs a `prefers-reduced-motion` fallback (a fade or none).
- Mobile gets a single column: the trail runs on one side, the deck takes full width, and the book shows one page at a time.
- Keyboard and screen-reader paths must stay intact: links stay links and buttons stay buttons.
