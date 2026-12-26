import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import barley from '../assets/photos/barley.webp';
import bog from '../assets/photos/bog.webp';
import casks from '../assets/photos/casks.webp';
import coast from '../assets/photos/coast.webp';
import glass from '../assets/photos/glass.webp';
import still from '../assets/photos/still.webp';
import tasting from '../assets/photos/tasting.webp';
import { Bottle } from '../components/Bottle';
import { PhotoBanner, Pour } from '../components/Photos';
import { mergeImports, parseWhiskyTable } from '../lib/csv';
import { ratingGroup } from '../lib/filters';
import { useApp } from '../state/AppState';

/** Each idea next to a real bottle that shows it. Tap the bottle to read more. */
function Examples({ items }: { items: [term: string, text: string, key: string][] }) {
  const { byKey } = useApp();
  return (
    <dl className="grid grid-cols-1 gap-3 wrap-anywhere sm:grid-cols-2">
      {items.map(([term, text, key]) => {
        const w = byKey.get(key);
        return (
          <div key={term} className="relative flex items-center gap-4 rounded-lg bg-band p-3">
            <span className="grid h-26 w-18 flex-none place-items-center rounded-lg bg-tile">
              {w && <Bottle whisky={w} className="h-22 w-auto max-w-15 object-contain" />}
            </span>
            <div className="min-w-0">
              <dt className="font-display text-xl leading-tight">{term}</dt>
              <dd className="mt-1 text-base leading-snug">{text}</dd>
              {w && (
                <dd className="mt-1.5 text-base leading-snug">
                  <Link to={`/whiskies/${w.key}`} className="link after:absolute after:inset-0 after:rounded-lg">
                    {w.name}
                  </Link>
                </dd>
              )}
            </div>
          </div>
        );
      })}
    </dl>
  );
}

const list = (...items: [string, string][]) => (
  <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-[12rem_1fr]">
    {items.map(([term, text]) => (
      <div key={term} className="sm:contents">
        <dt className="font-bold">{term}</dt>
        <dd>{text}</dd>
      </div>
    ))}
  </dl>
);

const MADE = [
  [barley, 'Ripe barley in a field', 'Grow', 'Barley is soaked until it sprouts, then dried. Drying it over peat gives a smoky whisky.'],
  [still, 'A copper pot still', 'Distil', 'It is mashed with hot water, fermented with yeast, then heated in stills to draw off the alcohol.'],
  [casks, 'Oak casks stacked on wooden racks', 'Age', 'Years in oak casks give whisky its colour and much of its flavour.'],
  [glass, 'A glass of whisky on a bar', 'Bottle', 'Most whisky gets a little water before bottling. Then it is ready to pour.'],
] as const;

const wide = 'mb-5 w-full rounded-lg bg-tile object-cover';

const TOPICS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: 'start',
    title: 'Start here',
    body: 'Whisky is grain, water and yeast, distilled and aged in oak. Scotch must age at least 3 years. An age on the label is the youngest whisky in the bottle. Older is not automatically better.',
  },
  {
    id: 'made',
    title: 'How whisky is made',
    body: (
      <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(10rem,40%)),1fr))] gap-x-4 gap-y-7">
        {MADE.map(([src, alt, title, text]) => (
          <li key={title}>
            <img src={src} alt={alt} loading="lazy" width="640" height="640" className="aspect-square h-auto sm:aspect-3/2 w-full rounded-lg bg-tile object-cover" />
            <h3 className="mt-3 text-2xl">{title}</h3>
            <p className="mt-1 text-base leading-snug">{text}</p>
          </li>
        ))}
      </ol>
    ),
  },
  {
    id: 'types',
    title: 'Types',
    body: (
      <Examples
        items={[
          ['Single malt', 'Malted barley, from one distillery.', 'glenfiddich12'],
          ['Blend', 'Malt and grain whiskies from several distilleries.', 'johnniewalkerblacklabel'],
          ['Blended malt', 'Several single malts mixed, no grain whisky.', 'monkeyshoulder'],
          ['Single grain', 'One distillery, other grains allowed.', 'bainscapemountain'],
          ['Irish pot still', 'Malted and unmalted barley together.', 'redbreast12'],
          ['Bourbon', 'American, at least 51% corn, new charred oak.', 'makersmark'],
        ]}
      />
    ),
  },
  {
    id: 'regions',
    title: 'Scotch regions',
    body: (
      <>
      <img src={coast} alt="Cliffs and sea on the coast of Scotland" loading="lazy" width="900" height="483" className={`aspect-2/1 h-auto ${wide}`} />
      <Examples
        items={[
          ['Speyside', 'Fruity and sweet.', 'aberlour12'],
          ['Highlands', 'A wide range, from light to rich.', 'glenmorangie12'],
          ['Lowlands', 'Light and soft.', 'auchentoshan12'],
          ['Islay', 'Peat smoke and sea air.', 'laphroaig10'],
          ['Campbeltown', 'Salty and a little oily.', 'glenscotiadoublecaskrumfinish'],
          ['Islands', 'Coastal, often with some smoke.', 'talisker10'],
        ]}
      />
      </>
    ),
  },
  {
    id: 'peat',
    title: 'Peat and smoke',
    body: (
      <>
        <img src={bog} alt="A peat bog at sunrise" loading="lazy" width="1100" height="557" className={`aspect-2/1 h-auto ${wide}`} />
        <p>
          Peat is old, compacted plant matter dug from bogs. Burning it to dry malted barley gives a smoky flavour. Most
          Scotch is not smoky. On our map, higher means smokier.
        </p>
      </>
    ),
  },
  {
    id: 'casks',
    title: 'Casks',
    body: (
      <Examples
        items={[
          ['Bourbon cask', 'Vanilla, coconut, honey.', 'auchentoshanamericanoak'],
          ['Sherry cask', 'Raisins, spice, chocolate.', 'glendronach12'],
          ['Port or wine cask', 'Red fruit.', 'boplaas6yeartawnyportfinish'],
          ['Finish', 'A last spell in a second cask, here sherry.', 'balvenie12doublewood'],
        ]}
      />
    ),
  },
  {
    id: 'label',
    title: 'Words on the label',
    body: list(
      ['12 years old', 'The youngest whisky in the bottle is 12. The rest may be older.'],
      ['No age shown', 'The distillery mixed younger and older casks. It is not a bad sign.'],
      ['Cask strength', 'Bottled with little or no water added, so it is stronger. Add your own water.'],
      ['Single cask', 'All from one cask, so only a few hundred bottles exist.'],
      ['Small batch', 'Made from a limited number of casks. There is no fixed rule for how many.'],
      ['Non chill-filtered', 'It may turn cloudy with ice or water. That is normal.'],
      ['Whisky or whiskey', 'Ireland and most American brands add the "e". The rest leave it out.'],
    ),
  },
  {
    id: 'tasting',
    title: 'How to taste',
    body: (
      <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-8">
      <Pour className="max-w-60" />
      <div>
      <ol className="list-decimal space-y-2 pl-6">
        <li>Pour about 25ml. A tulip-shaped glass gathers the smell, but any glass will do.</li>
        <li>Look, then smell with your mouth slightly open.</li>
        <li>Take a small sip and hold it.</li>
        <li>Add a few drops of water and try again.</li>
        <li>Note how long the flavour lasts.</li>
      </ol>
      <p className="mt-4">
        Hard to put a name to it? The{' '}
        <Link to="/flavours" className="link">
          flavour wheel
        </Link>{' '}
        gives you the words.
      </p>
      </div>
      </div>
    ),
  },
  {
    id: 'match',
    title: 'About the match %',
    body: 'It measures how close two bottles sit on the flavour map. 100% means the same spot. It is a guide to style, not a lab test or a quality score. Badges with a dashed ring are placed by our own judgement, so treat their matches as rougher.',
  },
];

export function Guide() {
  return (
    <>
    <title>A short guide to whisky | Potstill</title>
    <PhotoBanner src={tasting} alt="Three small glasses of whisky set out for a tasting" title="A short guide to whisky">
      How it's made, what the label means and how to taste it, in plain words.
    </PhotoBanner>
    <div className="wrap grid grid-cols-1 gap-x-16 py-6 lg:grid-cols-[14rem_minmax(0,42rem)] lg:py-10">
      <nav aria-label="In this guide" className="mt-5 lg:sticky lg:top-28 lg:self-start">
        <ul className="flex flex-wrap gap-x-5 lg:block">
          {[...TOPICS, { id: 'add', title: 'Add more whiskies' }].map((t) => (
            <li key={t.id}>
              <a href={`#${t.id}`} className="link inline-block py-2.5">
                {t.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-4 divide-y divide-line">
        {TOPICS.map((t) => (
          <section key={t.id} id={t.id} className="py-8">
            <h2 className="mb-3 text-3xl">{t.title}</h2>
            <div className="text-lg leading-relaxed">{t.body}</div>
          </section>
        ))}
        <AddWhiskies />
      </div>
    </div>
    </>
  );
}

function AddWhiskies() {
  const { all, shelf, imports, setImports, user, canEdit } = useApp();
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');

  const load = (table: string) => {
    const rows = parseWhiskyTable(table);
    if (!rows) return setMessage('No Whisky or Name column found. Check the first row holds the headings.');
    if (!rows.length) return setMessage('We found the headings but no whiskies below them.');
    const kept = setImports(mergeImports(imports, rows));
    setMessage(
      `Added ${rows.length} ${rows.length === 1 ? 'row' : 'rows'}.` +
        (kept ? '' : ' Too large to save, so they last until you close the page.'),
    );
    setText('');
  };
  const copy = async () => {
    const rated = all
      .filter((w) => shelf[w.key]?.stars)
      .map((w) => `${w.name}: ${shelf[w.key].stars} out of 5 (${ratingGroup(w, shelf).toLowerCase()})`)
      .join('\n');
    if (!rated) return setMessage('No ratings yet.');
    try {
      await navigator.clipboard.writeText(rated);
      setMessage('Ratings copied. You can paste them into an email or document.');
    } catch {
      setMessage(rated);
    }
  };

  return (
    <section id="add" className="py-8">
      <h2 className="mb-3 text-3xl">Add more whiskies</h2>
      <p className="text-lg">Have your own list in a spreadsheet? You can add it to Potstill.</p>
      <details className="mt-4 rounded-lg bg-band px-5 py-2">
        <summary className="py-3 font-semibold">Add from a spreadsheet</summary>
      <p>
        Export a table from{' '}
        <a className="link" href="https://whiskyanalysis.com/index.php/database/" target="_blank" rel="noreferrer">
          WhiskyAnalysis
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        , save it as CSV and load it here.
      </p>
      <fieldset disabled={!canEdit} className="mt-5 mb-4 space-y-5">
        <div>
          <label htmlFor="csv" className="font-bold">
            Choose a CSV file
          </label>
          <input
            id="csv"
            type="file"
            accept=".csv,.tsv,.txt"
            className="field mt-1 file:mr-4 file:rounded-pill file:border-0 file:bg-tint file:px-4 file:py-1.5 file:font-semibold file:text-ink"
            onChange={(e) => {
              void e.target.files?.[0]?.text().then(load);
              e.target.value = '';
            }}
          />
        </div>
        <div>
          <label htmlFor="rows" className="font-bold">
            Or paste rows, headings first
          </label>
          <p id="rows-help" className="text-mute">
            Needs a Whisky or Name column. Optional: Smoky and Rich (0 to 100), Meta Critic, Cost, Country, Type.
          </p>
          <textarea
            id="rows"
            rows={5}
            aria-describedby="rows-help"
            className="field mt-1"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-main" disabled={!text.trim()} onClick={() => load(text)}>
            Add pasted rows
          </button>
          <button
            className="btn"
            disabled={!imports.length}
            onClick={() => {
              setImports([]);
              setMessage('Imported bottles removed.');
            }}
          >
            Remove imported
          </button>
        </div>
      </fieldset>
      </details>
      <button className="btn mt-4" onClick={() => void copy()}>
        Copy my ratings
      </button>
      <p role="status" className="mt-4 font-semibold whitespace-pre-line">
        {message}
      </p>
      <p className="mt-2 text-mute">
        {user ? 'Ratings and imports save to your account.' : 'Ratings and imports save in this browser only.'}
      </p>
    </section>
  );
}
