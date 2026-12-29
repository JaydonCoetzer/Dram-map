# Potstill

Whisky guide and flavour map with South African prices. React, Tailwind and Supabase.

1,161 whiskeys and whisky liqueurs, price and region filters, star ratings that turn into a personal match %, badges, notes, a want-to-try list, a taste quiz, match %, side by side comparison, a flavour map, a beginner guide and CSV import. The whole site works without an account. Signing in keeps ratings on every device.

## Run it

```
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` type-checks and writes the site to `dist`.

## Turn on accounts (Supabase)

Until this is done the site runs in guest mode and hides the Sign in button.

1. Create a project at supabase.com.
2. Open **SQL Editor**, paste `supabase/migrations/20261225000000_ratings_and_profiles.sql` and run it. Then do the same with `20261226000000_tastes.sql`, `20261228000000_versus.sql` and `20261229000000_top_five.sql`.
3. Open **Project Settings > API Keys**. Copy `.env.example` to `.env.local` and fill in the project URL and the publishable key. Set the same two variables on your host, then deploy again. Never use the secret key here.
4. Open **Authentication > URL Configuration**. Set the Site URL to your web address, and add `https://your-address/account` and `http://localhost:5173/account` to the Redirect URLs.
5. Open **Authentication > Emails** and connect your own email sender (SMTP). Supabase's built-in one is for testing and only sends a few messages an hour.

Row level security means each member can only read and change their own rows.

## Put it online

### GitHub Pages

1. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Merge to `main`. `.github/workflows/pages.yml` tests, builds and publishes the site after every change to `main`.
3. The address is `https://<your GitHub name>.github.io/<repository>/`.

For accounts, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` under **Settings > Secrets and variables > Actions > Variables**, then run the workflow again. In Supabase, include the repository part in both addresses: `https://<your GitHub name>.github.io/<repository>/account`.

### Link previews and Google

The build writes a small page for every whisky, with its own title and description, and a `sitemap.xml` (`scripts/pages.ts`). WhatsApp and Google read these. The preview picture is `public/share.jpg`. On GitHub Pages the public address is filled in for you. On other hosts, set `SITE_URL` to it (for example `https://example.com`), otherwise the picture and sitemap are left out.

### Other hosts

Any static host works. Build command `npm run build`, output folder `dist`. Every address must fall back to `index.html`: `vercel.json` and `public/_redirects` do this for Vercel and Netlify.

Pages you have visited still open without internet.

## Where things are

- `src/data/whiskies.json`: every whisky with its price, shop and map position. Edit prices here.
- `src/data/distilleries.json`: tasting notes and history by brand.
- `src/lib`: filters, matching, quiz and CSV rules.
- `src/state`: ratings, saving and syncing.
- `src/pages`, `src/components`: what you see.
- `data/whiskies.csv`: reference export. A test checks that the site still matches it, so update both together.

## Brand

- **Logo**: the name with a star P as its first letter (`Wordmark` in `src/components/Compass.tsx`, and `public/wordmark.svg`). The P was redrawn from the owner's picture and is used alone for the icons (`public/logo.svg`). Dark green `#1c261f` on paper, a brass P on dark.
- **Tagline**: The independent whisky guide.
- **Idea**: a flavour compass. Smoky is up, gentle is down, light is left and rich is right, the same as on the map. The needle is a drop of whisky.
- **Look**: editorial, modern, warm and trustworthy. Paper pages, sage tiles behind the bottles, olive buttons, thin lines, plenty of space, and a rounded arch behind titles and bottles.
- **Colours** (`src/styles.css`): from the owner's brand guide. Warm paper `#f3eee3`, charcoal ink `#232522`, deep olive `#445247`, muted sage (used as the pale tints `#e4e5da` and `#e2e5d5`), tarnished brass `#b79862`. Rust `#a4634b` is a shade darker (`#964c35`) for error messages, so they are easy to read. Brass is too pale for words on paper: use olive. The site stays light when a phone or computer is in dark mode.
- **Welcome photo**: `src/assets/welcome.webp`, supplied by the site owner. To change it, replace that file with a wide picture that is dark on the left, where the words go.
- **Lettering**: Newsreader for headings and DM Sans for reading and prices, both free to use under the Open Font License. `src/assets/fonts` holds a small cut of Newsreader Italic for the tagline.
- **Pieces**: `src/components/Compass.tsx` holds the logo, the compass on the home page and the small dials.

## Flavour wheel

`src/lib/flavours.ts` holds the wheel's families, types and example words, and the rules that find each type in the tasting notes in `src/data/distilleries.json`. The notes are per brand, so every bottle of a brand gets the same flavours. Bottles with their own notes in `details.json` use those instead. Bottles with neither do not appear in the wheel's results.

## Descriptions and tasting notes

`src/data/details.json` holds notes for exact bottles, by whisky key: a short description in our own words, strength, size, and what you smell, taste and are left with. Always give the `source` and its `url`. A bottle's own notes are used on its page, in search, in the filters and on the flavour wheel. Other bottles use the notes for their brand.

## Refreshing prices, notes and photos

`scripts/whiskybrother.py` reads Whisky Brother's public product list. Run its steps in order: `download`, `merge`, `photos`, `emblems`. It adds whiskeys that are in stock, updates that shop's prices, and fills in notes and photos for bottles we already list. When the shop names a bottle differently, add the pair to `SAME` at the top of the script. A hand-written entry in `details.json` is kept if it has `"by": "hand"`.

`scripts/normangoodfellows.py` does the same for Norman Goodfellows, a shop with more everyday brands. Run it after `whiskybrother.py`: `download`, `merge`, `photos`, then `emblems` from `whiskybrother.py`. `scripts/ngf-names.txt` pairs its names with ours by hand. New names are printed, not added, so nothing is matched by guesswork.

Other shops were left out on purpose. The terms of Pick n Pay, Liquor City, Mothercity Liquor and Guzzle (TOPS) do not allow collecting or reusing their prices or photos, Makro blocks automated visits, and so does Checkers, WhiskyShop is behind an age check, and Whisky Twins allows no copying without written consent. Ask a shop for permission or a price list before adding it.

`scripts/checkers.py` holds a hand-typed list of what Checkers sells, taken from public web search results. It adds the bottles no other shop here had and marks the rest, so "At local stores" can find them. Run it before `normangoodfellows.py`, and edit the lists in it when the range changes. `scripts/stores.py` does the same marking for Pick n Pay, TOPS at SPAR, Liquor City, Ultra Liquors and Makro. It adds no bottles, and can be run at any time.

`scripts/southafrica.py` adds South African bottles from the makers' own sites and Whisky Brother's sold-out list. Run it after `checkers.py`.

`scripts/decanter.py` does the same for Decanter Liquor, a shop with many older and rare bottles. Run it last: `download`, `merge`, `photos`, then `scripts/unbox.py`, which cuts a bottle out of a photo that shows it with its box, then `emblems` from `whiskybrother.py`. `scripts/decanter-names.txt` pairs its names with ours by hand.

`scripts/links.py` finds each bottle's own page at Whisky Brother, Norman Goodfellows and Decanter Liquor, for the Buy button. Run it last, after the shop scripts.

`scripts/notes.py` holds short hand-written tasting notes for well known bottles whose shops give none. Run it after the shop scripts.

Bottles with no tasting notes get a hand-judged position from `JUDGED` in `scripts/whiskybrother.py`, or stay off the map.

Map positions for new bottles are estimates, worked out from the brand's other bottles, the shop's style tag and the tasting notes. They are marked as estimates on the site.

## Pictures

Pictures are found by file name, so adding one needs no code:

- `src/assets/bottles/<whisky key>.webp`: a photo of that exact bottle with the background removed. The key is the last part of the whisky's web address.
- `src/assets/emblems/<start of the key>.webp`: the brand's logo or emblem in a square, used on the map and on drawn bottles. `scripts/brandlogos.py` makes most of them from the logos on brands' own websites, and lists where each came from. The rest are cut from bottle photos, as set in `scripts/emblem-crops.json`.

Whiskeys without a photo get a drawing, and brands without an emblem show initials on the map.

Some pictures come from Open Food Facts contributors under CC BY-SA 3.0, and most from Whisky Brother. Pictures from a shop are listed under `shops` in the credits file, belong to the shop or brand, and are not covered by that licence. `src/data/image-credits.json` lists the source barcode of each one, the Picture credits page shows them, and a test fails if a picture has no credit. Only add pictures you have permission to use: photos on Google Images and shop sites usually belong to someone. Brand names and emblems are trademarks of their owners and are used only to identify the whisky.

## Data and limits

- Map positions were transcribed by eye from two third party flavour charts. Extra bottles are estimates.
- Prices are a December 2026 snapshot, from buywhisky.co.za, whiskybrother.com and ngf.co.za, plus some Makro, Checkers and Takealot listings.
- Tasting notes and history are general brand notes, not independently checked.
- Personal use.
