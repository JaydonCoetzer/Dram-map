"""Refresh prices and add whiskeys, facts and photos from Decanter Liquor's public shop list. Run whiskybrother.py first.

    python3 scripts/decanter.py download   fetch the product list into .cache/
    python3 scripts/decanter.py merge      update src/data and data/whiskies.csv
    python3 scripts/decanter.py photos     fetch and cut out missing bottle photos (needs Pillow and numpy)

decanter-names.txt pairs the names. A title that is new to us is printed, not added, so that nothing is matched by guesswork.
The shop's texts are its own: we keep only facts and the main flavours, in our own words, with a link to its page.
"""
import collections, html, json, os, re, sys, time, urllib.parse, urllib.request
import whiskybrother as wb

SHOP, HOME = 'Decanter Liquor', 'https://decanterliquor.co.za/'
LIST = wb.CACHE + '/decanter.json'
AGENT = {'User-Agent': 'whisky-list-refresh (automated script)'}
ABROAD = {'Kavalan': 'Taiwanese', 'Paul John': 'Indian', 'Penderyn': 'Welsh', 'Milk & Honey': 'Israeli', 'Three Ships': 'South African',
          'Boplaas': 'South African', "Bain's": 'South African', 'Goalong': 'Chinese'}
BLENDS = re.compile(r"^(Ballantine|Bell's|Big Peat|Black Bull|Chivas|Coachbuilt|Compass Box|Crabbie & Cree|Dimple|Glenbrynth 40|Highland Journey|Invergordon|"
                    r"Islay Journey|Johnnie Walker|MacNair|Royal Salute|The Deacon|The Epicurean|Timorous|Tweeddale)")
IRISH = re.compile(r"^(Bushmills|Dunville|Gelston|Gold Spot|Green Spot|Hyde|Jameson|Knappogue|Powers|Teeling|Tullamore|W\.D\.|Waterford)")
AMERICAN = re.compile(r"^(Boulder|Brother|Bulleit|Eagle|Four Roses|Heaven|Jack Dan|Jim Beam|Yellow Rose)")
JAPANESE = re.compile(r"^(Akashi|Hakushu|Hibiki|Kaiyo|Kura|Mars|Nikka|Sanmi|Shinobu|Suntory|Togouchi|Yamaza)")
ISLANDS = re.compile(r"^(Ardbeg|Arran|Bowmore|Bruichladdich|Bunnahabhain|Caol|Highland Park|Isle of|Jura|Kilchoman|Lagavulin|Laphroaig|Ledaig|Smokehead|Talisker)")
SPEYSIDE = re.compile(r"^(Aberlour|Balvenie|BenRiach|Benromach|Cardhu|Cragganmore|Dailuaine|Glen (?:Elgin|Grant|Moray)|GlenAllachie|Glenburgie|Glenfarclas|"
                      r"Glenfiddich|Glenlivet|Glenlossie|Glenrothes|Inchgower|Linkwood|MacPhail|Macallan|Mannochmore|Mortlach|Singleton|Tamnavulin)")
ISLAY = re.compile(r'^(Ardbeg|Bowmore|Bruichladdich|Bunnahabhain|Caol|Kilchoman|Lagavulin|Laphroaig|Smokehead)')
# Bottled by someone other than the distillery.
OTHERS = re.compile(r'Old Particular|Duncan Taylor|Hunter Laing|Gordon & MacPhail|Distiller\'s Art|O\'Connell|MacPhail')


ABOUT = {
    'Akashi Sake Cask': 'A Japanese single malt, finished in sake casks.',
    'Springbank 10 Amontillado Cask': 'A 10 year old single malt from Campbeltown, finished in amontillado sherry casks.',
    'Jim Beam Honey': 'A sweet liqueur made with bourbon and honey.',
}
# [rich, smoky] judged by hand, where the notes or the brand's other bottles point the wrong way.
JUDGED = {
    'Jura Loch': (58, 30), 'Jura Paps': (66, 19), 'Jura Sound': (68, 16), 'Jura Road': (60, 21), 'Jura Prophecy': (50, 66), "Jura 16 Diurachs' Own": (58, 17),
    'Jura 10': (46, 22), 'Jura 12': (58, 28), 'Jura Journey': (44, 24), 'Jura Seven Wood': (62, 28), 'Jura 21': (63, 18), 'Jura 12 Hunter Laing': (56, 27), 'Ledaig 17 Old Particular': (42, 82), 'Ledaig Sinclair Series Rioja Finish': (50, 74),
    'Bunnahabhain Toiteach A Dhà': (62, 68), 'Bunnahabhain Cruach-Mhona': (54, 64), 'BenRiach 10 Curiositas': (44, 73), 'BenRiach Birnie Moss': (28, 74),
    'BenRiach Smoky Quarter Cask': (48, 66), 'Kilkerran 16': (50, 37), 'Kilkerran 8': (46, 41), "Ballantine's 21": (54, 20), "Ballantine's 30": (60, 22),
    'Linkwood 12': (34, 13), 'Cardhu 15': (45, 13), "Jack Daniel's McLaren Edition": (50, 17), 'Big Peat 15th Anniversary': (47, 84), 'Big Peat Christmas 2023': (45, 88),
    'Bruichladdich Black Art': (66, 17), 'Glenglassaugh Torfa': (48, 61), 'Nikka Session': (42, 27), 'Talisker Surge': (62, 60), 'Coachbuilt': (62, 38),
    'Bowmore 33': (62, 46), 'Bowmore 36 No. 1 Vaults': (58, 48), 'Isle of Raasay While We Wait': (48, 42), 'Glenturret 33 Provenance Lalique': (64, 21),
    'Glen Grant 16': (22, 8), 'Glen Grant 18': (28, 9), 'Macallan No. 6': (86, 27), 'Hibiki 40': (72, 20), 'Yamazaki Distillers Reserve': (54, 15),
    'Yamazaki Limited Edition 2016': (80, 20), 'Yamazaki Kogei Peated Malt 2024': (64, 56), "Hakushu Distiller's Reserve": (26, 27), 'Nikka Taketsuru Pure Malt': (56, 28),
}
# These take their place from the whisky that they are an edition of.
LIKE = ('Johnnie Walker Blue Label', 'Johnnie Walker Black Label', 'Balvenie 14 Caribbean Cask', 'Cardhu 12')
# Photos of a scene or a dark case, where the bottle is hard to see. These stay drawings.
SCENES = {'glenlivet55winchestercollection', 'royalsalute53timechamber', 'macallan81thereach', 'macallan50redcollection', 'dalmore40'}
LIQUEURS = {'Jim Beam Honey'}


def names():
    rows = [l.rstrip('\n').split('|') for l in open(wb.ROOT + '/scripts/decanter-names.txt') if l.strip() and l[0] != '#']
    return dict(rows)


def ask(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60)


def download():
    os.makedirs(wb.CACHE, exist_ok=True)
    api = HOME + 'wp-json/wc/store/v1/products'
    group = next(c['id'] for c in json.load(ask(api + '/categories?per_page=100')) if c['slug'] == 'whisky')
    out, page, pages = [], 1, 1
    while page <= pages:
        with ask(f'{api}?category={group}&per_page=50&page={page}') as r:
            pages = int(r.headers['X-WP-TotalPages'])
            out += json.load(r)
        page += 1
        time.sleep(0.5)
    json.dump(out, open(LIST, 'w'))
    print(len(out), 'products')


def kind(name):
    for start, what in ABROAD.items():
        if name.startswith(start):
            return what
    for rule, what in ((IRISH, 'Irish'), (AMERICAN, 'American'), (JAPANESE, 'Japanese'), (BLENDS, 'Blend')):
        if rule.match(name):
            return what
    return 'Scotch'


def place_name(name):
    return 'Islay and Islands' if ISLANDS.match(name) else 'Speyside' if SPEYSIDE.match(name) else 'Highlands and Lowlands'


def facts(p, name, what):
    """The shop's page as wb.details() expects it."""
    lines = lambda t: re.sub(r'<(?:br|/p|/div|/li|/h\d)[^>]*>', '\n', t or '')
    text = html.unescape(re.sub(r'<[^>]+>', '', lines(p['short_description']) + '\n' + lines(p['description']))).replace('\xa0', ' ')
    text = re.sub(r'For alternative payment[^\n]*|[^.\n]*(?:Decanter Liquor|[Bb]uy [Ww]hisky)[^.\n]*\.?', '', text)
    text = re.sub(r'\s*\b(Nose|Aroma|Palate|Taste|Finish)\s*(?:\([^)]*\))?:', r'\n\1:', text)
    low = wb.plain(text)
    # "Rye", "grain" and the like also turn up in talk about other bottles, so go by the name first, then the opening lines.
    first = low[:420]
    group = wb.plain(name) + ' ' + first
    tags = {what if what not in ('Blend', 'Chinese') else 'Scotch'}
    if what == 'Blend':
        tags.add('Blended Malt' if re.search(r'blended malt|vatted malt|pure malt', group) else 'Grain' if re.search(r'single grain', group) else 'Blended Whisky')
    elif what == 'American':
        tags.add('Single Malt' if 'Single Malt' in name else 'Rye' if re.search(r'\brye\b', wb.plain(name)) else 'Bourbon' if re.search(r'bourbon', group) and not name.startswith('Jack') else 'American')
    elif what == 'Scotch':
        tags.add('Single Malt')
    elif re.search(r'pure malt|blended malt', group):
        tags.add('Blended Malt')
    elif re.search(r'pot still irish|single pot still', group):
        tags.add('Single Pot Still')
    elif re.search(r'single malt', group):
        tags.add('Single Malt')
    elif re.search(r'blended|\bblend\b', group):
        tags.add('Blended Whisky')
    elif re.search(r'grain', group):
        tags.add('Grain')
    if what == 'Scotch':
        area = place_name(name)
        tags.add({'Speyside': 'Speyside', 'Islay and Islands': 'Islands'}.get(area, 'Highlands'))
        if ISLAY.match(name):
            tags = tags - {'Islands'} | {'Islay'}
        if area == 'Highlands and Lowlands' and re.search(r'lowland', first):
            tags = tags - {'Highlands'} | {'Lowlands'}
        if re.match('Springbank|Longrow|Kilkerran|Hazelburn', name):
            tags = tags - {'Highlands'} | {'Campbeltown'}
    if OTHERS.search(name):
        tags.add('Independent Bottling')
    fake = {'title': re.sub(r'^(\D*)(?<!No\. )(?<!Edition )(?<!Number )(?<!Volume )(?<!Folio )(?<!Collection Vat )(\d{1,2})\b', r'\1\2 Year Old', name),
            'body_html': text, 'tags': tags, 'product_type': '', 'handle': p['slug']}
    d = wb.details(fake)
    if what == 'Chinese':
        d['about'] = d['about'].replace('Scotch', 'Chinese')
    strength = re.search(r'(\d{2}(?:[.,]\d{1,2})?) ?% ?(?:abv|alcohol|vol)', low)
    if strength and 'strength' not in d and 35 <= float(strength[1].replace(',', '.')) <= 75:
        d['strength'] = strength[1].replace(',', '.') + '%'
    size = next((t['name'] for t in p['tags'] if re.fullmatch(r'\d+(?:ML|L)', t['name'])), None)
    if size and 'size' not in d:
        d['size'] = size.lower() if size.endswith('ML') else size[:-1] + ' litre'
    if not any(d.get(k) for k in ('nose', 'palate', 'finish')):
        # No tasting notes: the flavours in the short text, but not the woods and wines of the casks.
        short = re.sub(r'(?:[\w-]+[ ,]+(?:and )?){0,4}(?:casks?|barrels?|butts?|barriques?|wood|oak finish)\b', ' ', wb.plain(html.unescape(re.sub(r'<[^>]+>', ' ', p['short_description']))).split('for alternative')[0])
        # Nor the words of the name, or the "malt" of single malt.
        short = re.sub(r'\b(single|blended|pure|scotch|irish|speyside|highland|islay)[ -]malts?\b|\b(?:rye|malt|corn|barley|grain) (?:whisk|spirit|distill|and grain|maturation)\w*', ' ', short)
        for word in re.findall(r'[a-z]{3,}', wb.plain(name)):
            short = re.sub(rf'\b{word}\b', ' ', short)
        taste = wb.flavours(short)
        if taste and taste not in ('Malt.', 'Oak.', 'Spice.', 'Sherry.'):
            d['palate'] = taste
    if what == 'American':
        d['about'] = re.sub(r'bourbon(?:, | and )(?=[^.]*casks)', '', d['about']).replace(' Aged in bourbon casks.', '')
    if name in ABOUT:
        d['about'] = ABOUT[name]
    d['source'], d['url'] = SHOP, p['permalink']
    return d


def merge():
    catalogue, known, table = wb.load('whiskies'), wb.load('details'), names()
    by_name, keys = {w['name']: w for w in catalogue}, {w['key'] for w in catalogue}
    prices, pages, last = collections.defaultdict(list), {}, {}
    unknown = []
    for p in {p['id']: p for p in json.load(open(LIST))}.values():
        title = html.unescape(p['name'])
        ours, now = table.get(title), p['is_in_stock']
        if not ours:
            unknown += [title] if now else []
        if not ours or ours == '-':
            continue
        name, cost = ours.lstrip('='), int(p['prices']['price'] or 0) / 100
        if now and cost:
            prices[name].append(cost)
        elif cost:
            last[name] = cost
        # Of two pages for one whisky, keep the one in stock, then the longer one.
        if name not in pages or (now, len(p['description'])) > (pages[name]['is_in_stock'], len(pages[name]['description'])):
            pages[name] = p
    tags, photos, added, fresh = {}, {}, 0, []
    for name, p in pages.items():
        w = by_name.get(name)
        if not w:
            what = kind(name)
            w = {'key': wb.to_key(name), 'name': name, 'type': what, 'rich': None, 'smoky': None, 'estimated': False, 'price': None, 'chains': []}
            assert w['key'] not in keys, name
            keys.add(w['key'])
            if name in LIQUEURS:
                w['type'], w['region'] = 'Liqueur', 'Liqueurs and flavoured'
            elif what == 'Scotch':
                w['region'] = place_name(name)
            elif what == 'Blend':
                w['region'] = 'Blends and other'
            catalogue.append(w)
            by_name[name] = w
            added += 1
            fresh.append(w)
        old = known.get(w['key'], {})
        if (old.get('source') == SHOP or not any(old.get(k) for k in ('nose', 'palate', 'finish'))) and (w['type'] != 'Liqueur' or name in LIQUEURS):
            mine = facts(p, name, kind(name) if w['type'] == 'Liqueur' else w['type'])
            known[w['key']] = mine if old.get('source') == SHOP or not old.get('about') else {**mine, **old, 'source': SHOP, 'url': mine['url']}
            if known[w['key']].get('by') == 'hand':
                del known[w['key']]['by']
        tags[w['key']] = set()
        wb.offer(w, SHOP, prices[name])
        if not w['price'] and name in last:
            w['price'] = {'rand': round(last[name]), 'shop': SHOP, 'note': wb.SOLD_OUT}
        if w['key'] not in SCENES:
            photos[w['key']] = p['images'][0]['src']
    charted = {wb.family(w['name']) for w in catalogue if w.get('charts') and w['rich'] is not None}
    for w in catalogue:
        d = known.get(w['key'], {})
        words = sum(d.get(k, '').count(',') + 1 for k in ('nose', 'palate', 'finish') if d.get(k))
        # One or two flavours and no other bottle of the brand to go by: too little for a place on the map.
        if w['key'] in tags and (not d or words < 3 and wb.family(w['name']) not in charted):
            del tags[w['key']]
        spot = JUDGED.get(w['name'])
        base = next((by_name[b] for b in LIKE if w['name'].startswith(b + ' ')), None)
        if not spot and base and base['rich'] is not None and w in fresh:
            n = sum(map(ord, w['name']))
            spot = round(base['rich'] + n % 7 - 3, 1), round(base['smoky'] + n // 7 % 7 - 3, 1)
        if spot:
            w['rich'], w['smoky'], w['estimated'] = *spot, True
    settled = {w['key'] for w in fresh if w['key'] in tags and w['rich'] is None}
    wb.finish(catalogue, known, tags)
    # Bottles with the same few notes land on one spot. These are estimates, so set them slightly apart.
    for w in catalogue:
        if w['key'] in settled and w['rich'] is not None:
            n = sum(i * ord(c) for i, c in enumerate(w['key'], 1))
            w['rich'], w['smoky'] = (round(min(97, max(3, v + d)), 1) for v, d in ((w['rich'], n % 5 - 2), (w['smoky'], n // 5 % 5 - 2)))
    wb.finish(catalogue, known, {})
    json.dump(photos, open(wb.CACHE + '/decanter-photos.json', 'w'))
    print(added, 'added,', len(pages), 'matched,', len(catalogue), 'in all,', sum(w['rich'] is not None for w in catalogue), 'on the map. Not in decanter-names.txt:', unknown)


if __name__ == '__main__':
    if sys.argv[1] == 'photos':
        wb.photos(SHOP, HOME, '/decanter-photos.json')
    else:
        {'download': download, 'merge': merge}[sys.argv[1]]()
