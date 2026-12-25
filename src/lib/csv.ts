import { toKey, type Imported } from './whisky';

function parseRows(text: string): string[][] {
  const first = text.split('\n')[0];
  const sep = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
  const out: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      out.push(row);
      row = [];
      cell = '';
    } else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) out.push([...row, cell]);
  return out;
}

/** Reads a CSV, TSV or semicolon table. Returns null when there is no Whisky or Name column. */
export function parseWhiskyTable(text: string): Imported[] | null {
  const [head = [], ...body] = parseRows(text.replace(/^\uFEFF/, ''));
  const heads = head.map((h) => h.toLowerCase().replace(/[^a-z]/g, ''));
  const col = (...names: string[]) => heads.findIndex((h) => names.includes(h));
  const nameCol = col('whisky', 'name', 'whiskey', 'bottle');
  if (nameCol < 0) return null;
  const cols = {
    s: col('smoky'),
    r: col('rich'),
    score: col('metacritic', 'score', 'rating'),
    cost: col('cost', 'price'),
    country: col('country'),
    type: col('type'),
  };
  const out: Imported[] = [];
  for (const row of body) {
    const name = (row[nameCol] || '').trim().slice(0, 90);
    if (!toKey(name)) continue;
    const text = (c: number) => (c < 0 ? '' : (row[c] || '').trim().slice(0, 90));
    const num = (c: number) => {
      const v = text(c);
      return v !== '' && isFinite(+v) ? Math.min(100, Math.max(0, +v)) : null;
    };
    out.push({
      name,
      s: num(cols.s),
      r: num(cols.r),
      score: text(cols.score),
      cost: text(cols.cost),
      country: text(cols.country),
      type: text(cols.type),
    });
  }
  return out;
}

export function mergeImports(have: Imported[], incoming: Imported[]) {
  return [...new Map([...have, ...incoming].map((r) => [toKey(r.name), r])).values()];
}
