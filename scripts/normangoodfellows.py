"""Refresh prices, everyday brands and photos from Norman Goodfellows' public whisky list. Run whiskybrother.py first.

    python3 scripts/normangoodfellows.py download   fetch the product list into .cache/
    python3 scripts/normangoodfellows.py merge      update src/data and data/whiskies.csv
    python3 scripts/normangoodfellows.py photos     fetch and cut out missing bottle photos (needs Pillow and numpy)

This shop gives no descriptions. A new bottle takes its notes from Whisky Brother when that shop has described it.
ngf-names.txt pairs the names. A title that is new to us is printed, not added, so that nothing is matched by guesswork.
"""
import json, os, re, sys, time, urllib.request
import whiskybrother as wb

SHOP, HOME = 'Norman Goodfellows', 'https://ngf.co.za/'
LIST = wb.CACHE + '/ngf-{}.json'
EXTRAS = re.compile(r'moutai|zacapa|gift ?box|glass|g/box|twin pack|combo|\bpack\b|bar spoon|skatter|gift 1l', re.I)
# Whisky liqueurs and flavoured whisky, which the shop keeps outside its whisky list.
LIQUEURS = {
    'southern-comfort-750ml',
    'southern-comfort-lime-750ml',
    'southern-comfort-black-750ml',
    'fireball-no-6-spiced-liqueur-750ml',
    'fireball-salted-caramel-spiced-liqueur-750ml',
    'drambuie-750ml',
    'baileys-original-irish-cream-750ml',
    'shamrock-gold-whiskey-liqueur-750ml',
    'aerotude-fynbosity-whisky-liqueur-750ml',
    'odd-ball-whisky-and-peanut-butter-flavoured-liqueur-750ml',
}
# The shop shows another bottle here.
WRONG_PHOTO = {'Compass Box Brulee Royale'}
short = lambda t: re.sub(r'\s*\b750 ?ml\b.*', '', t, flags=re.I).strip()


def simple(name):
    """What is left of a name without the words that shops add or leave out."""
    n = re.sub(r'(\d+) ?(?:yr|yo|y|year)s?(?: old)*\b', r'\1', re.sub(r'\b\d+ ?(?:ml|l)\b', '', wb.plain(name)))
    n = re.sub(r'\b(single malt|blended|scotch|whiskey|whisky|irish|bourbon|highland|speyside|old|japanese|malt|the)\b', '', n.replace("'", ''))
    return ' '.join(sorted(re.findall(r'[a-z0-9]+', n)))


def names():
    rows = [l.rstrip('\n').split('|') for l in open(wb.ROOT + '/scripts/ngf-names.txt') if l.strip() and l[0] != '#']
    return {r[0]: r[1:] + [''] * (6 - len(r)) for r in rows}


def download():
    os.makedirs(wb.CACHE, exist_ok=True)
    for page in range(1, 9):
        ask = urllib.request.Request(f'{HOME}collections/whisky/products.json?limit=250&page={page}', headers={'User-Agent': 'whisky-list-refresh (automated script)'})
        with urllib.request.urlopen(ask, timeout=60) as r:
            data = r.read()
        if not json.loads(data)['products']:
            break
        open(LIST.format(page), 'wb').write(data)
        time.sleep(1)
    found = []
    for page in range(1, 40):
        ask = urllib.request.Request(f'{HOME}products.json?limit=250&page={page}', headers={'User-Agent': 'whisky-list-refresh (automated script)'})
        with urllib.request.urlopen(ask, timeout=60) as r:
            some = json.load(r)['products']
        found += [p for p in some if p['handle'] in LIQUEURS]
        if len(some) < 250:
            break
        time.sleep(0.5)
    json.dump({'products': found}, open(LIST.format('liqueurs'), 'w'))


def products():
    page = 1
    while os.path.exists(LIST.format(page)):
        yield from json.load(open(LIST.format(page)))['products']
        page += 1
    if os.path.exists(LIST.format('liqueurs')):
        yield from json.load(open(LIST.format('liqueurs')))['products']


def merge():
    catalogue, known = wb.load('whiskies'), wb.load('details')
    by_name, by_simple = {w['name']: w for w in catalogue}, {simple(w['name']): w for w in catalogue}
    described = {}
    for p in sorted(wb.products(), key=lambda p: bool(wb.in_stock(p))):
        described[wb.tidy(p['title'])] = p
    table, tags, photos, cleaner, unknown, added = names(), {}, {}, {}, [], 0
    for p in products():
        title, now = short(p['title']), wb.in_stock(p)
        if EXTRAS.search(p['title']):
            continue
        ours, notes, what, region, about = table.get(title, [''] * 5)
        if ours == '-':
            continue
        source = described[notes] if notes else None
        w = by_name[ours[1:]] if ours[:1] == '=' else by_name.get(ours) or (None if ours else by_simple.get(simple(title)))
        if not w:
            if not ours or not now:
                unknown += [title] if now else []
                continue
            w = {'key': wb.to_key(ours), 'name': ours, 'type': what, 'rich': None, 'smoky': None, 'estimated': False, 'price': None, 'chains': []}
            if source:
                t, k = set(source['tags']), wb.kind(source)
                w['type'] = 'Blend' if k == 'Scotch' and t & {'Blended Whisky', 'Blended Malt', 'Grain'} else k
                if k == 'Scotch':
                    w['region'] = wb.region(t, w['type'])
                known[w['key']] = wb.details(source)
            else:
                t = {'SmokyPeaty'} if re.search('smoky|peated', about) else set()
                if region or what == 'Blend':
                    w['region'] = region or 'Blends and other'
                known[w['key']] = {'about': about, 'source': SHOP, 'url': f"{HOME}products/{p['handle']}"}
            tags[w['key']] = t
            catalogue.append(w)
            by_name[ours] = w
            added += 1
        wb.offer(w, SHOP, now)
        if source and source['images']:  # one bottle on plain white, where this shop often adds the box
            cleaner[w['key']] = source['images'][0]['src']
        elif title not in WRONG_PHOTO:
            photos.setdefault(w['key'], p['images'][0]['src'])
    wb.finish(catalogue, known, tags)
    json.dump(photos, open(wb.CACHE + '/ngf-photos.json', 'w'))
    json.dump(cleaner, open(wb.CACHE + '/ngf-cleaner.json', 'w'))
    print(added, 'added,', len(photos), 'matched. Not in ngf-names.txt:', unknown)


if __name__ == '__main__':
    if sys.argv[1] == 'photos':
        wb.photos(listing='/ngf-cleaner.json')
        wb.photos(SHOP, HOME, '/ngf-photos.json')
    else:
        {'download': download, 'merge': merge}[sys.argv[1]]()
