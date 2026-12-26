import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { mergeImports, parseWhiskyTable } from '../lib/csv';
import { ratingGroup } from '../lib/filters';
import { useApp } from '../state/AppState';

const list = (...items: [string, string][]) => (
  <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[11rem_1fr]">
    {items.map(([term, text]) => (
      <div key={term} className="contents">
        <dt className="font-bold">{term}</dt>
        <dd className="-mt-2 sm:mt-0">{text}</dd>
      </div>
    ))}
  </dl>
);

const TOPICS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: 'start',
    title: 'Start here',
    body: 'Whisky is grain, water and yeast, distilled and aged in oak. Scotch must age at least 3 years. An age on the label is the youngest whisky in the bottle. Older is not automatically better.',
  },
  {
    id: 'types',
    title: 'Types',
    body: list(
      ['Single malt', 'Malted barley, one distillery.'],
      ['Blend', 'Several distilleries, malt and grain.'],
      ['Blended malt', 'Several malts, no grain.'],
      ['Single grain', 'One distillery, other grains allowed.'],
      ['Irish pot still', 'Malted and unmalted barley.'],
      ['Bourbon', 'At least 51% corn, new charred oak.'],
    ),
  },
  {
    id: 'regions',
    title: 'Scotch regions',
    body: list(
      ['Speyside', 'Fruity and sweet.'],
      ['Highlands', 'Wide range.'],
      ['Lowlands', 'Light and soft.'],
      ['Islay', 'Peat and sea.'],
      ['Campbeltown', 'Briny and oily.'],
      ['Islands', 'Coastal, often some smoke.'],
    ),
  },
  {
    id: 'peat',
    title: 'Peat and smoke',
    body: 'Peat is old compacted plant matter. Burning it to dry malted barley gives smoke flavour. Higher on the map means smokier.',
  },
  {
    id: 'casks',
    title: 'Casks',
    body: list(
      ['Ex bourbon', 'Vanilla, coconut, honey.'],
      ['Sherry', 'Raisins, spice, chocolate.'],
      ['Port and wine', 'Red fruit.'],
      ['Finish', 'A last spell in a second cask.'],
    ),
  },
  {
    id: 'tasting',
    title: 'How to taste',
    body: (
      <>
      <ol className="list-decimal space-y-2 pl-6">
        <li>Pour about 25ml into a tulip glass.</li>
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
      </>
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
    <div className="wrap grid gap-x-16 py-8 lg:grid-cols-[14rem_minmax(0,42rem)] lg:py-12">
      <title>A short guide to whisky | Potstill</title>
      <h1 className="text-5xl lg:col-span-2">A short guide to whisky</h1>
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
