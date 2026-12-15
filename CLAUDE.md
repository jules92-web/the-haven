# Haven-stuff

Julian's workspace for visualisations, dashboards and small tools for **The Haven**, a dog shelter in Wayanad, Kerala run by the NGO Paws in Wayanad (about 70 dogs across several locations, volunteer-run inside a spiritual community). Everything built here is meant to live at a **public URL on GitHub Pages** that anyone on the team can open on a phone, with no login.

Julian is not a developer. He is the shelter's Wellbeing Manager and works in short bursts, often from his phone. Explain in plain words, keep replies short, and say what you did and what he needs to do next.

## How this folder is organised

- One subfolder per project, named in lowercase with hyphens, e.g. `new-haven/`. Each has its own `index.html`.
- `shared/`: the JavaScript, CSS, settings, sample data and Apps Script used by both Pack Planners. Change things here once, never copy them into a page folder.
- `reference/`: design material, **not published** (listed in `.gitignore`, so it only exists on Julian's Mac). Contains `colours.md` (dog chip colour pool and male/female dot colours, from Jason Sadek), `name-samples/` (how chips should look), `new-haven-map/New-haven-map-v4.pdf` (the new map design) and screenshots from checks.
- Root `index.html`: a simple landing page listing every project with a one-line description and a link. Keep it updated whenever a project is added or renamed.
- One GitHub repository for the whole folder, Pages served from the `main` branch root. Repo name: ask Julian the first time, then write it here: `the-haven` (owner `jules92-web`).
- Project URLs look like `https://jules92-web.github.io/the-haven/<project>/`.

## How things are built

- Plain static files: HTML, CSS and JavaScript. No build step, no framework, no npm install needed to view a page. A page has an `index.html`, plus its own data such as `map.js`; shared logic and settings live in `shared/`.
- No secrets, tokens or API keys anywhere in the repo. Everything in it is public.
- Works on a phone first (360px wide), then desktop. Light and dark mode. Readable text sizes, colour never the only signal, keyboard-usable.
- Dog name chips (`H.chip` in `shared/core.js`, `shared/chip-colours.js`): rectangle in the dog's own pool colour, male/female dot, name, as in `reference/colours.md`. Julian chose colour-only dots, so every chip must keep a spoken/hover label saying male or female. A dog's colour never changes; don't reshuffle the table. New dogs get an unused colour automatically.
- Tone: warm and clear, not corporate. Plain labels ("Not yet placed", not "Unassigned entities").
- Never rely on a CDN script you can't pin to an exact version. Prefer no external dependencies.

## Where the data comes from

Almost everything starts in Julian's Google Sheet "haven_dogs" (https://docs.google.com/spreadsheets/d/1xYsK6sSyOd_vrPtr9i9o_g9Q5bP3PCiKtG51PMyi0eA). The Pack Planners use it **only for the dog list**: the "Dog Database" tab (Dog Name, Current Location, Proposed Location, Gender, and Old Name). **Old Name** (column H) holds a dog's earlier names, comma-separated, oldest first; saved drafts, published plans and chip colours follow the dog to its new name (`H.current` in `shared/core.js`). Old names stay in the sheet for good. No map or room layout comes from the sheet. The usual pattern for a live page:

1. Julian publishes the relevant tab to the web as CSV (File > Share > Publish to web). That step is manual, so stop and ask him to do it and paste the link.
2. The page fetches that CSV (link in `shared/config.js`), parses it, and polls about once a minute and when the tab becomes visible again.
3. If a refresh fails, keep the last good data and show a quiet "showing data from hh:mm" line.

Never edit the Google Sheet unless Julian explicitly asks.

## Privacy: these pages are public

- Publish the minimum. Dog names, rooms and counts are fine. Do not publish guardian or staff names, phone numbers, medical or vet information, lab results or anything about individual people, unless Julian says yes for that specific field.
- Before publishing a tab, tell Julian in one line what becomes public.
- If a page needs more detail than is safe to publish, suggest a summary instead.

## Shelter vocabulary

- **New Haven**: the new central site. Dogs have a *current* and a *proposed* location in the Dog Database. Proposed is tentative, and labels must say "(tentative)".
- **Main Haven or Old Haven** mean the same place for the planners. The New Haven page matches exactly "New Haven"; the Main Haven page matches exactly "Main Haven" or "Old Haven" and nothing else (not Puppy Haven). This applies to both the current and proposed columns.
- New Haven spaces (names from the map design, with older names that mean the same): **The Hearth** (Room 1), **The Nook** (Room 2), **The Cubhouse** (Room 3), **The Nest** (Room 4), **The Den** (Room 5), **The Cove** (Room 6), **Terrace**, **Kitchen**, **The Wiggle Club** (Yard A), **Hideaway** (Yard B; **Plan B means Yard B**), **Paddock** (Yard D), **Coffee Grove** (Yard E) and **Coffee Grove Enclosure** (Yard E2, id `yardE2`, the fenced corner at the bottom right of Coffee Grove). Paddock and Coffee Grove continue downhill.
- The strip along the front of the house is **one yard, Welcome Crew / Sun Deck** (id `yardC1`). It replaces Welcome Zone, Yard C interlock, Yard C1 and Yard C2: the gate that was to split it was dropped. **Starboard** (Yard C3, formerly "Interlock K") is separate.
- Not dog areas: **W.C.**, **S** (storage), **The Paw Path** and **Cove Alley**. Also on the map: Pool, Driveway, Carpark, 2-wheeler park, Poo hole.
- Dogs are dropped into the outlined box in each room or yard; a space is a dog area if it has a box.
- Yellow dotted fences and solid yellow gates on the map are **all built** (Julian, 8 Dec 2026). Never label them as planned. White bars are doors.
- Only vaccinated dogs go into the main haven.

## Before you say a project is done

- Open it locally over http (not file://) with sample data, and take screenshots at phone and desktop width.
- Check every dog name is readable, and that empty and broken-data states look sensible.
- After pushing, check the live URL loads and shows real data, and give Julian the link.

## Projects

- `new-haven/`: **New Haven Pack Planner**. Visitors drag dogs from the full dog list into the New Haven, then into rooms and yards (the "?" proposed-location dogs are also grouped under "Not decided yet"), publish their plan, save any plan as a PNG or PDF (made on their own device, `shared/export.js`), comment on plans and use the Discussion board. The site map is data in `new-haven/map.js` (traced from `reference/new-haven-map/`, foliage and car pictures in `new-haven/art/`, about 110 KB); `shared/map-view.js` draws it and the builder logic is in `shared/`. Zone ids must stay stable so published plans keep working; old ids go in `renamedZones`, old names in each zone's `aliases`. The PDF still shows a gate between Welcome Crew and Sun Deck, which the page deliberately leaves out.
- `main-haven/`: **Main Haven Pack Planner**. "Map coming soon": lists all dogs, those currently here, those planned to stay (tentative) and those with "?" as proposed location ("Not decided yet", whatever their current location), plus its own Discussion. Publishing plans is off until there is a map. To add one: create `main-haven/map.js` and have the page call `Haven.startBuilder`, as `new-haven/index.html` does.
- `build-your-own-plan/`: only a redirect to `new-haven/`, so old shared links keep working.

Plans, comments and messages are saved by a small Google Apps Script (`shared/apps-script.gs`) into a separate "Haven plans" Google Sheet, never haven_dogs. Tabs: Plans, Notes, Comments, Settings. Plans and Notes have a Haven column (empty counts as New Haven); comments belong to a plan. The script's web address is `BUILDS_API_URL` in `shared/config.js` (public, not a secret). After changing the script Julian must paste it into the Apps Script editor, then Deploy > Manage deployments > pencil > New version > Deploy.

Public data: plan name, optional first name, dog names per room, comment and message text. Julian hides a plan, comment or message by typing x in its "Hide?" column. Whoever published something (same browser, via an owner code) or the admin (key in the Settings tab) can delete it; plans can also be edited.

Add `?sample=1` to a page address to try it with made-up data from `shared/sample/`.
