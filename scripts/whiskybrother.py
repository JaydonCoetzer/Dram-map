"""Refresh the whisky list from Whisky Brother's public product list.

    python3 scripts/whiskybrother.py download   fetch the product list into .cache/
    python3 scripts/whiskybrother.py merge      update src/data and data/whiskies.csv
    python3 scripts/whiskybrother.py photos     fetch and cut out missing bottle photos (needs Pillow and numpy)
    python3 scripts/whiskybrother.py emblems    cut brand marks for the map from those photos, as set in emblem-crops.json

Adds every whisky that is in stock, and fills in notes and photos for bottles already listed.
Descriptions are put together from facts. Tasting notes are cut down to the flavours they name.
"""
import collections, csv, glob, html, io, json, os, re, sys, time, urllib.parse, urllib.request
from statistics import mean

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, '.cache')
DATA = os.path.join(ROOT, 'src/data')
SHOP, HOME = 'Whisky Brother', 'https://www.whiskybrother.com/'
SOLD_OUT = 'sold out when we checked'

# Our name -> the shop's name, where the two differ. None: not the same bottle, whatever the names suggest.
SAME = {
    'Three Ships 12 Double Wood': 'Three Ships 12 Year Old Double Wood',
    'Three Ships 9 Fino Finish': 'Three Ships 9 Year Old Fino Finish',
    'Three Ships 8 Oloroso Finish': 'Three Ships 8 Year Old Oloroso Finish',
    'Three Ships 15 Pinotage Finish': 'Three Ships 15 Year Old Pinotage Finish',
    'Three Ships 7 Moscato WhiskyBrother Exclusive': 'Three Ships 7 Year Old Moscato WB',
    'Three Ships 8 WhiskyBrother Exclusive': 'Three Ships 8 Year Old WB',
    'Three Ships 10 First Release 2003': 'Three Ships 10 Year Old 2003',
    "Bain's 7 Symphony": "Bain's 7 Year Old Symphony",
    "Bain's 10 Shiraz Finish": "Bain's 10 Year Old Shiraz Finish",
    "Bain's 10 WhiskyBrother Exclusive": "Bain's 10 Year Old Exclusive",
    'Boplaas 6 Year Single Malt': 'Boplaas 6 Year Old Single Cask',
    'Boplaas 6 Year WhiskyBrother Exclusive': 'Boplaas 6 Year Old Single Cask WB',
    'Boplaas 7 Year WhiskyBrother Exclusive': 'Boplaas 7 Year Old Single Cask Exclusive',
    'Boplaas 8 Year Single Malt': 'Boplaas 8 Year Old Single Cask',
    'Boplaas 8 Year Virgin Oak Finish': 'Boplaas 8 Year Old Virgin Oak Finish',
    'Boplaas 10 Year Rum Cask': 'Boplaas 10 Year Old Rum Cask',
    'Boplaas 12 Year Rum Cask': 'Boplaas 12 Year Old Rum Cask',
    'Metanoia Single Cask WhiskyBrother Exclusive': 'Metanoia Single Cask Exclusive',
    'Helden Malt Spirit WhiskyBrother Exclusive': 'Helden Single Malt Spirit WB',
    'Limpopo Reserve 3': 'Limpopo Reserve 3 Year Old',
    'The Inventer 8': 'The Inventer 8 Year Old',
    'Toor Original Grain': 'Toor 5 Year Old',
    "Shanky's Whip": "Shanky's Whip Black Irish Whiskey Liqueur",
    'Aberlour 18 Double Sherry Cask': 'Aberlour 18 Year Old',
    'Ardbeg Smoketrails Napa Valley': 'Ardbeg Smoketrails Napa Valley Edition',
    'Auchroisk 30 Signatory': "Auchroisk 30 Year Old Symington's Choice Signatory",
    "Bain's 23 Pinotage Cask": "Bain's 23 Year Old Pinotage Cask Finish",
    'Balblair 12 WhiskyBrother Exclusive': 'Balblair 12 Year Old',
    'Balvenie Caribbean Cask': 'Balvenie 14 Year Old Caribbean Cask',
    'Ben Nevis 10 Signatory': 'Ben Nevis Charity Bottling Signatory Exclusive',
    'BenRiach 12': 'BenRiach 12 Year Old The Twelve',
    'Benromach 2014 Single Cask': 'Benromach 2014 Single Cask Exclusive',
    'Boplaas 13 Year Christmas Cask': 'Boplaas 13 Year Old Christmas Cask',
    'Boplaas 15 Year Bourbon Cask': 'Boplaas 15 Year Old',
    'Boplaas 6 Year Tawny Port Finish': 'Boplaas 6 Year Old Port Finish',
    'Boplaas 8 Year Muscadel Cask': 'Boplaas 8 Year Old Muscadel Cask WB',
    'Boplaas 8 Year Port Finish': 'Boplaas 8 Year Old Port Finish',
    'Boplaas 8 Year Rum Cask': 'Boplaas 8 Year Old Rum Cask WB',
    'Bruichladdich Laddie Classic': 'Bruichladdich Classic Laddie',
    'Bulleit Bourbon': 'Bulleit',
    "Deanston 14 Maggie's Collection": "Deanston 14 Year Old Maggie's Collection Exclusive",
    'Edradour 10': 'Edradour 10 Year Old Small Batch',
    'Elector 12 Blended Irish': 'Elector 12 Year Old',
    'Glen Garioch 2012 Single and Single': 'Glen Garioch 2012 Single & Single',
    'Glen Ord 14': 'Glen Ord 14 Year Old 2024 Release',
    'Glen Scotia 12': 'Glen Scotia 12 Year Old Glass Pack',
    'Glen Scotia 8 Port Finish': 'Glen Scotia 8 Year Old Port Finish Exclusive',
    'GlenAllachie 2017 Single Cask': 'GlenAllachie 2017 Single Cask Exclusive',
    'Glenbrynth Sherry Cask': 'Glenbrynth Double Oak Sherry Cask',
    'Glenfarclas 105 Cask Strength 1L': 'Glenfarclas 105 Cask Strength (1 Litre)',
    'Glenfiddich 15': 'Glenfiddich 15 Year Old Solera',
    'Glenfiddich 18': 'Glenfiddich 18 Year Old Small Batch Reserve',
    'Glenfiddich 21': 'Glenfiddich 21 Year Old Gran Reserva',
    'Glengoyne Legacy Chapter Two': 'Glengoyne Legacy Series Chapter Two',
    'Glenlivet 21': 'Glenlivet 21 Year Old Archive',
    'Glenlivet 21 Sample Room': 'Glenlivet 21 Year Old The Sample Room Collection',
    'Glenmorangie 10 Original': 'Glenmorangie 10 Year Old',
    'Glenmorangie Lasanta': 'Glenmorangie 15 Year Old Lasanta',
    'Glenmorangie Quinta Ruban': 'Glenmorangie 14 Year Old Quinta Ruban',
    'Helden 3 Year Single Malt 500ml': 'Helden Single Malt',
    'Helden Cherrywood Malt Spirit 500ml': 'Helden Cherrywood Single Malt Spirit',
    'Helden Hickory Malt Spirit 500ml': 'Helden Hickory Single Malt Spirit',
    'Highland Park 12 WhiskyBrother Exclusive': None,
    'Holyrood 2021 Duncan Taylor': 'Holyrood 2021 Duncan Taylor Exclusive',
    'Inchmurrin 12': 'Loch Lomond Inchmurrin 12 Year Old',
    'Jameson': 'Jameson Original',
    'Jim Beam': 'Jim Beam White Label',
    'Kamiki Blended Malt': 'Kamiki',
    'Kentucky Owl The Wiseman': 'Kentucky Owl The Wiseman Bourbon',
    'Laphroaig 10 Signatory Un-chillfiltered': 'Laphroaig 10 Year Old Un-Chillfiltered Signatory',
    'Laphroaig Quarter Cask': 'Laphroaig Quarter Casks',
    'Linkwood 2011 Berry Bros': 'Linkwood 2011 Berry Bros. Exclusive',
    'Loch Lomond 12 Louis Oosthuizen': 'Loch Lomond 12 Year Old Louis Oosthuizen Edition',
    'Loch Lomond 2011 Limousin Oak': 'Loch Lomond 2011 Limousin Oak Finish',
    'Loch Lomond Open 2022': 'Loch Lomond Open Special Edition 2022',
    'Loch Lomond Open 2023': 'Loch Lomond Open Special Edition 2023',
    'Loch Lomond Steam and Fire': 'Loch Lomond Steam & Fire',
    'Macallan 15 Double Cask': 'Macallan 15 Year Old Double Cask Collection',
    'Macallan 18 Double Cask 2026': 'Macallan 18 Year Old Double Cask 2026 Release',
    'Macallan Harmony Jing Edition': 'Macallan Harmony Collection Jing Edition',
    'Macallan Rare Cask 2023': 'Macallan Rare Cask 2023 Release',
    'Metanoia Klein Karoo Rye': 'Metanoia Signature Single Rye',
    'Metanoia Klein Karoo Single Malt': 'Metanoia Signature Single Malt',
    'Redbreast Lustau': 'Redbreast Lustau Edition',
    'Singleton 12': 'Singleton of Dufftown 12 Year Old',
    'Singleton 15': 'Singleton of Dufftown 15 Year Old',
    'Templeton 6 Rye': 'Templeton 6 Year Old',
    'Three Ships 10 PX Cask': 'Three Ships 10 Year Old PX Finish',
    'Three Ships 10 Single Malt': 'Three Ships 10 Year Old Non Vintage',
    'Three Ships 11 WhiskyBrother Exclusive': 'Three Ships 11 Year Old WB',
    'Three Ships 21 Millennium (out of stock)': 'Three Ships 21 Year Old Millenium',
    'Three Ships 8 Agave Cask': 'Three Ships 8 Year Old Agave Cask Finish',
    'Three Ships 9 WhiskyBrother Exclusive': 'Three Ships 9 Year Old WB',
    'Woodford Reserve Malt': 'Woodford Reserve Straight Malt',
    "Writers' Tears Copper Pot Distiller's Edition": "Writers' Tears Copper Pot",
}
LIQUEURS = {'Magnum Cream Liqueur', "Shanky's Whip Black Irish Whiskey Liqueur"}  # the ones made with whisky
SKIP = {'Helden New Make Spirit', 'The Kinship Collection 2019'}  # not whisky yet, and a set of six
PAIRS = {'mcconnells5sherrycask', 'jura10', 'jurajourney'}  # photographed as two bottles for an offer
KINDS = {'Scotch', 'Irish', 'South African', 'American', 'Japanese', 'Taiwanese', 'Indian', 'Israeli', 'Welsh', 'English',
         'Swedish', 'New Zealand', 'Whisky', 'Irish Blended Whiskey', 'Blended Scotch Whisky', 'Scotch Malt Whisky',
         'Blended Japanese Whisky', 'Bourbon'}

# Flavours a taster might name, longest first when they overlap. "a>b" writes a as b.
WORDS = """
peat smoke, wood smoke, bonfire smoke, tobacco smoke, smoky bacon, smoked meat, smoked fish, smoked salmon, bonfire, campfire,
barbecue, smokiness>smoke, smoky>smoke, smoke, smouldering embers>embers, embers, peatiness>peat, peaty>peat, peat, ashes>ash, ashy>ash, ash,
charred oak, charcoal, soot, iodine, antiseptic, medicinal, seaweed, sea spray, sea salt, sea air, salted caramel, salty>salt, saltiness>salt,
salinity>salt, saline>salt, salt, briny>brine, brine, maritime, coastal>sea air, tar, engine oil, linseed, waxy>wax, beeswax, candle wax, wax, oily, buttery>butter,
dark chocolate, milk chocolate, white chocolate, bitter chocolate>dark chocolate, chocolate, cocoa, espresso, coffee, mocha, black tea, earl grey, tea,
toasted almonds, roasted almonds>toasted almonds, almonds>almond, almond, marzipan, hazelnuts>hazelnut, hazelnut, walnuts>walnut, walnut, pecans>pecan, pecan, pistachio,
roasted nuts, toasted nuts>roasted nuts, nuttiness>nuts, nutty>nuts, nuts, malted barley>malt, barley sugar, barley, malty>malt, maltiness>malt, malt, biscuits>biscuit, biscuity>biscuit, biscuit, shortbread,
digestive, porridge, oatmeal, oats, cereal, toast, brioche, fresh bread>bread, bread, pastry, gingerbread, popcorn, corn, rye,
creme brulee, vanilla custard, custard, vanilla pod>vanilla, vanilla ice cream>vanilla, vanilla, coconut, butterscotch, sticky toffee pudding>sticky toffee, sticky toffee, toffee apple, toffee, fudge, burnt sugar, caramelised brown sugar>brown sugar,
caramelised sugar>caramel, caramel, brown sugar, demerara>brown sugar, honeycomb, heather honey, honey, maple syrup, golden syrup, syrup, molasses, treacle, nougat, marshmallow,
icing sugar, candyfloss, bubblegum, liquorice, licorice>liquorice, aniseed, fennel, sweet spice, baking spice, christmas spice, warm spice>spice, spices>spice, spicy>spice, spiciness>spice, spice, christmas cake,
black pepper, white pepper, pink peppercorn, chilli, peppery>pepper, pepper, cinnamon, nutmeg, cloves>clove, clove, stem ginger>ginger, ginger, cardamom, allspice, star anise,
fruit cake, fruitcake>fruit cake, christmas pudding, mince pie, dried fruits>dried fruit, dried fruit, raisins>raisin, raisin, sultanas>sultana, sultana, dates>date, figs>fig, fig, prunes>prune, prune,
stewed fruits>stewed fruit, stewed fruit, tropical fruits>tropical fruit, tropical fruit, orchard fruits>orchard fruit, orchard fruit, citrus fruits>citrus, summer fruits>summer fruit, summer fruit, dark fruits>dark fruit, dark fruit, stone fruits>stone fruit, stone fruit, ripe fruits>ripe fruit, red fruits>red berries,
red berries, dark berries, summer berries, berries, red apples>red apple, red apple, green apples>green apple, green apple, baked apple, apples>apple, apple, pears>pear, pear, dried apricot, apricots>apricot, apricot, white peach>peach, peaches>peach, peach, nectarine,
plums>plum, plum, black cherries>black cherry, black cherry, cherries>cherry, cherry, strawberries>strawberry, strawberry, raspberries>raspberry, raspberry, blackberries>blackberry, blackberry, blackcurrants>blackcurrant, blackcurrant, blueberries>blueberry, blueberry, cranberry, redcurrant,
ripe banana, bananas>banana, banana, pineapple, mango, papaya, passion fruit, melon, kiwi, litchi, lychee>litchi, guava, grapefruit, lemon zest, lemon curd, lemon peel, lemons>lemon, lemon, limes>lime, lime, orange zest, orange peel, candied orange, blood orange, oranges>orange, orange, marmalade, tangerine, mandarin, citrus,
grapes>grape, grape, jam, rhubarb, pomegranate, quince,
heather, floral>flowers, flowers, blossom, rose petals>rose, roses>rose, rose, violet, lavender, jasmine, honeysuckle, potpourri, perfumed>perfume, grass, grassy>grass, hay, mint, menthol, eucalyptus, pine, herbal>herbs, herbs, moss, mushroom, earthy>earth, truffle,
toasted oak, virgin oak>oak, sweet oak>oak, old oak>oak, oak, oaky>oak, cedar, sandalwood, sandal wood>sandalwood, incense, cigar box, cigar, tobacco leaf>tobacco, tobacco, old leather>leather, leather, polished wood, resin,
dark rum, rum raisin, rum, sherry, port wine, red wine, cream, creamy>cream, olive, soy sauce, balsamic, yoghurt
"""
VOCAB = {}
for w in re.split(r'\s*,\s*', WORDS.strip().replace('\n', ' ')):
    a, _, b = w.partition('>')
    VOCAB[a.strip()] = (b or a).strip()
VOCAB_RE = re.compile(r'\b(' + '|'.join(re.escape(w) for w in sorted(VOCAB, key=len, reverse=True)) + r')\b')

plain = lambda s: s.lower().translate(str.maketrans('éèêëáàâäíîïóôöúûüñç’', "eeeeaaaaiiiooouuunc'"))


def to_key(name):
    """The same rule as toKey in src/lib/whisky.ts."""
    n = re.sub(r'\(.*?\)', '', name.lower())
    n = re.sub(r'^the ', '', n)
    n = re.sub(r'(\d+)\s*(yo|year old|years old)\b', r'\1', n)
    return re.sub(r'[^a-z0-9]', '', n)


def tidy(title):
    n = re.sub(r'\s*\((?:Buy|But) 1.*?\)', '', title).strip()
    n = re.sub(r'(\d+)\s*(?:yo|[Yy]ear [Oo]ld)\b', r'\1', n)
    n = re.sub(r'\((Release No\. ?\d+)\)', r'\1', n)
    n = re.sub(r'\bWB$', 'WhiskyBrother Exclusive', n)
    for a, b in (('S&S', 'Single & Single'), ('TBWC', 'Boutique-y Whisky Company'), ('OMC', 'Old Malt Cask'),
                 ('SMWS', 'Scotch Malt Whisky Society')):
        n = re.sub(rf'\b{re.escape(a)}\b', b, n)
    return re.sub(r'\s+', ' ', n)


def body(p):
    t = re.sub(r'<(?:br|/p|/div|/li|/h\d|hr)[^>]*>', '\n', p['body_html'] or '')
    t = html.unescape(re.sub(r'<[^>]+>', '', t)).replace('\xa0', ' ')
    return re.sub(r'[ \t]+', ' ', t).split('#')[0]


def flavours(text, most=7):
    out = []
    for m in VOCAB_RE.finditer(plain(text)):
        before = plain(text)[max(0, m.start() - 12):m.start()]
        w = VOCAB[m[1]]
        if re.search(r'\b(no|without|not)\s+(\w+\s)?$', before) or w in out:
            continue
        out.append(w)
    # "oak" says nothing next to "toasted oak".
    out = [w for w in out if not any(w != o and re.search(rf'\b{re.escape(w)}\b', o) for o in out)][:most]
    s = ', '.join(out)
    return s[:1].upper() + s[1:] + '.' if s else ''


def notes(text):
    found = {}
    label = {'nose': 'nose', 'aroma': 'nose', 'palate': 'palate', 'taste': 'palate', 'finish': 'finish'}
    parts = re.split(r'(?im)^\s*(nose|aroma|palate|taste|finish|colour|body|overall|conclusion|notes from[^\n]*|[A-Z ]{8,})\s*[:\-–]?', text)
    for head, rest in zip(parts[1::2], parts[2::2]):
        k = label.get(head.strip().lower())
        if k and k not in found and (f := flavours(rest.strip().split('\n')[0])):
            found[k] = f
    return found


CASKS = [('bourbon', r'bourbon'), ('oloroso sherry', r'oloroso'), ('sweet sherry', r'pedro xim|\bpx\b'), ('sherry', r'sherry'),
         ('port', r'\bport (?:pipe|cask|wine|barrel)|\bport[- ]?(?:finish|seasoned)|(?:tawny|ruby) port|ex-port'), ('rum', r'\brum\b'), ('Madeira', r'madeira'),
         ('Marsala', r'marsala'), ('Sauternes', r'sauternes'), ('Tokaji', r'tokaji'), ('red wine', r'red wine|bordeaux|rioja|pinotage|shiraz|cabernet|pinot noir|amarone|barolo'),
         ('white wine', r'white wine|chardonnay|sauvignon blanc'), ('muscadel', r'musca[dt]el'), ('brandy', r'brandy|cognac'), ('beer', r'stout|beer|\bipa\b'),
         ('new oak', r'virgin|new (?:american |charred )?oak'), ('mizunara oak', r'mizunara'), ('rye', r'rye (?:cask|whiskey cask|barrel)|ex-rye')]
AND = lambda xs: xs[0] if len(xs) == 1 else ', '.join(xs[:-1]) + ' and ' + xs[-1]
PLACES = {'Speyside': 'Speyside', 'Highlands': 'the Highlands', 'Islay': 'Islay', 'Islands': 'the Scottish islands',
          'Lowlands': 'the Lowlands', 'Campbeltown': 'Campbeltown'}
ADJ = {'Scotch': 'Scotch', 'Irish': 'Irish', 'American': 'American', 'Japanese': 'Japanese', 'South African': 'South African',
       'Taiwanese': 'Taiwanese', 'Indian': 'Indian', 'Israeli': 'Israeli', 'Welsh': 'Welsh', 'English': 'English'}


def kind(p):
    t = p['product_type']
    for k in ADJ:
        if k in t or k in p['tags']:
            return k
    return 'American' if t == 'Bourbon' else 'Scotch'


def details(p):
    text, tags = body(p), set(p['tags'])
    k = kind(p)
    low = plain(text)
    what = next((v for t, v in (('Blended Malt', 'blended malt'), ('Blended Whisky', 'blended whisky'), ('Single Pot Still', 'single pot still whiskey'),
                                ('Bourbon', 'bourbon'), ('Rye', 'rye whiskey'), ('Single Malt', 'single malt'), ('Grain', 'grain whisky')) if t in tags), 'whisky')
    if k in ('Irish', 'American'):
        what = what.replace('whisky', 'whiskey')
    years = re.search(r'\b(\d{1,2})\s*(?:yo|year old)\b', p['title'], re.I)
    place = next((PLACES[t] for t in PLACES if t in tags), None) if what == 'single malt' else None
    head = f"{years[1]} year old " if years else ''
    head += what if place and k == 'Scotch' else f'{ADJ[k]} {what}'
    n = years and int(years[1])
    article = 'An' if (n in (8, 11, 18) or n and 80 <= n < 90 or not years and head[0] in 'AEIOaeio') else 'A'
    about = [f"{article} {head}" + (f' from {place}' if place and k == 'Scotch' else '')]
    if 'SmokyPeaty' in tags:
        about[0] += ', with a smoky taste'
    about[0] += '.'
    aged = ' '.join(s for s in re.split(r'(?<=[.!?])\s', low.split('nose:')[0]) if re.search(r'matur|cask|barrel|finish|aged|hogshead|butt', s))
    aged += ' ' + plain(p['title'])
    casks = [n for n, r in CASKS if re.search(r, aged)]
    if 'sherry' in casks and any(c in casks for c in ('oloroso sherry', 'sweet sherry')):
        casks.remove('sherry')
    if 0 < len(casks) <= 4 and not (casks == ['bourbon'] and 'Bourbon' in tags):
        about.append(f'Aged in {AND(casks)} casks.')
    one = 'Single Cask' in tags
    if 'Independent Bottling' in tags:
        about.append('Bottled by an independent company, not the distillery' + (', from a single cask.' if one else '.'))
    elif one:
        about.append('From a single cask.')
    m = re.search(r'(?:only|just|total of|limited to|one of)\s+(?:an? |some |approximately |around )?(\d[\d, ]{1,7}\d)\s+(?:individually numbered |numbered )?bottles', low)
    if m:
        about.append(f"{int(re.sub(r'[, ]', '', m[1])):,} bottles were made.")
    if 'naturally coloured' in low or 'natural colour' in low:
        about.append('No colour added.')
    d = {'about': ' '.join(about)}
    abv = re.search(r'(?:bottled|strength|abv)[^.%]{0,60}?(\d{2}(?:\.\d{1,2})?)\s?%', low)
    if abv and 35 <= float(abv[1]) <= 75:
        d['strength'] = abv[1] + '%'
    size = re.search(r'bottle size:? ?(\d+(?:\.\d)?) ?(ml|l|litre)\b', low)
    if size:
        d['size'] = f"{size[1]}ml" if size[2] == 'ml' else f'{size[1]} litre'
    d.update(notes(text))
    d['source'], d['url'] = SHOP, f"{HOME}products/{p['handle']}"
    return d


LEAN = {'SmokyPeaty': (55, 74), 'RichRound': (74, 24), 'FruitySpicy': (57, 22), 'FragrantFloral': (30, 14), 'MaltyDry': (42, 20)}
RICH = r'sherry|raisin|sultana|fig\b|prune|date\b|chocolate|cocoa|coffee|espresso|toffee|fruit cake|christmas|treacle|molasses|leather|tobacco|walnut|dried fruit|brown sugar|dark|plum|clove'
LIGHT = r'citrus|lemon|lime|grass|hay|flowers|blossom|green apple|\bpear|\bapple|mint|heather|melon|vanilla|biscuit|cereal|pineapple|rose\b'
BOLD = r'spice|pepper|oak|leather|tobacco|salt|brine|earth|clove|walnut|coffee|espresso|dark chocolate|ginger'
SMOKY = r'smoke|peat|\bash\b|embers|bonfire|campfire|charcoal|soot|\btar\b|iodine|medicinal|barbecue|smoked'


# [rich, smoky] for bottles that no shop has tasting notes for, judged by hand from what they are known for.
JUDGED = {
    'Black & White': (32, 16), 'J&B Rare': (22, 8), 'Vat 69': (28, 10), 'White Horse': (38, 34), "William Lawson's": (36, 12),
    "Dewar's 15": (46, 10), "Grant's Triple Wood": (42, 12), "Grant's Triple Wood 12": (48, 14), 'King Robert II': (36, 12),
    'Scottish Leader Original': (44, 22), 'Scottish Leader Supreme': (46, 20), 'Scottish Leader 12': (48, 20),
    'Scottish Collie': (34, 14), 'High Commissioner': (38, 12), 'Glenbrynth 3': (36, 12), 'Harrier': (38, 14), 'Firstwatch': (36, 14),
    'The Gladstone Axe Black Axe': (52, 38), "Crabbie's Yardhead": (34, 10), 'Three Ships Mash Tun': (40, 16),
    'Boplaas Single Grain Brandy Cask Finish': (52, 10), 'Boplaas Framed Single Cask Edition 2': (42, 9),
    'Paddy': (24, 7), 'Proper No. Twelve': (36, 8), 'Teeling Single Grain': (58, 8), 'Yellow Spot 12': (66, 9), "Writers' Tears Red Head": (72, 10),
    'Longrow 21': (62, 66), 'Kilkerran Heavily Peated Batch 13': (44, 70), 'Mortlach 23 Rare Malts': (76, 26), 'Mortlach 10 100 Proof Signatory': (84, 26),
    'Clynelish 13 Thompson Bros. Exclusive': (44, 22), 'Mannochmore 12 James Eadie': (28, 10), "Aultmore 11 Maggie's Collection Exclusive": (26, 10),
    'Tullibardine 225 Sauternes Finish': (50, 10), 'FEW Bourbon': (68, 16), 'Old Rip Van Winkle 10': (72, 14),
    "Bain's 7 Symphony": (48, 12), "Bain's 10 Shiraz Finish": (66, 14), "Bain's 10 WhiskyBrother Exclusive": (50, 12),
    'Boplaas 6 Year Single Malt': (46, 48), 'Boplaas 8 Year Single Malt': (54, 48), 'Helden African Bonfire': (56, 34),
    'Metanoia Single Cask WhiskyBrother Exclusive': (72, 14), 'Three Ships 10 First Release 2003': (52, 24),
    'Three Ships 15 Pinotage Finish': (62, 20), 'Three Ships 8 WhiskyBrother Exclusive': (54, 24),
    'Three Ships 8 Oloroso Finish': (78, 50), 'Three Ships 9 Fino Finish': (62, 58),
    'Boplaas 6 Year WhiskyBrother Exclusive': (46, 11), 'Boplaas 7 Year WhiskyBrother Exclusive': (58, 12),
    "Parker's Heritage 10 2013": (74, 18), "Parker's Heritage 11 2017": (75, 17), "Parker's Heritage 13 2014": (64, 12),
}
# Where bottles with nothing to go on used to be put, all on top of each other. They stay off the map now.
GUESSES = {(52, 14), (57, 14), (52, 36), (55, 36), (60, 36)}


def place(d, tags, siblings):
    """A judged [rich, smoky] position, from the brand's other bottles, the shop's style tag and the notes. Or None."""
    text = plain(' '.join(d.get(k, '') for k in ('nose', 'palate', 'finish')))
    tag = next((LEAN[t] for t in LEAN if t in tags), None)
    if not (siblings or text):
        return None
    base = [(mean(s[0] for s in siblings), mean(s[1] for s in siblings))] * 2 if siblings else []
    base += [tag] * (2 if tag else 0)
    rich, smoky = (mean(b[i] for b in base) if base else (52, 18)[i] for i in (0, 1))
    count = lambda r: len(re.findall(r, text))
    if text:
        rich += 3.2 * (count(RICH) - count(LIGHT))
        s = count(SMOKY)
        smoky = smoky + 4 * (s - 1) if s else min(smoky, 40) - 4
        if s and not siblings and not tag:
            smoky = 34 + 9 * s
        # Bold, savoury bottles sit a little above soft, sweet ones even without smoke.
        smoky += 1.8 * (count(BOLD) - count(LIGHT))
    if re.search(r'sherry|port casks|Marsala|new oak', d['about']):
        rich += 5
    clamp = lambda v: round(min(92, max(9, v)), 1)
    return clamp(rich), clamp(smoky)


def region(tags, what):
    if what == 'Blend' or not tags & set(PLACES):
        return 'Blends and other'
    if 'Speyside' in tags:
        return 'Speyside'
    return 'Islay and Islands' if tags & {'Islay', 'Islands'} else 'Highlands and Lowlands'


def products():
    seen = {p['id']: p for f in sorted(glob.glob(CACHE + '/products-*.json')) for p in json.load(open(f))['products']}
    out = [p for p in seen.values() if (p['product_type'] in KINDS or p['title'] in LIQUEURS) and p['title'] not in SKIP and p['images']]
    return [p for p in out if not re.search(r'gift pack|drampack|calendar|course\b(?! collection)', p['title'], re.I) or p['title'] in SAME.values()]


def in_stock(p):
    return [float(v['price']) for v in p['variants'] if v['available'] and float(v['price']) > 0]


def pair(catalogue, items):
    """Each of our bottles with its shop product, then the in-stock products we do not list yet."""
    by_key, by_title = {}, {}
    for p in sorted(items, key=lambda p: bool(in_stock(p))):
        by_key[to_key(tidy(p['title']))] = by_key[to_key(p['title'])] = by_title[p['title']] = p
    pairs, used = {}, set()
    for w in catalogue:
        p = by_title.get(SAME[w['name']]) if w['name'] in SAME else by_key.get(w['key'])
        if p:
            pairs[w['key']] = p
            used.add(p['id'])
    return pairs, [p for p in items if in_stock(p) and p['id'] not in used]


def load(name):
    return json.load(open(f'{DATA}/{name}.json'))


def save(name, value):
    with open(f'{DATA}/{name}.json', 'w') as f:
        f.write(json.dumps(value, ensure_ascii=False, indent=1) + '\n')


def offer(w, shop, now):
    """Put one shop's price on a whisky, cheapest first. `now`: its prices for what is in stock."""
    listed = ([w['price']] if w['price'] else []) + w['chains']
    old = next((o for o in listed if o['shop'] == shop), None)
    mine = {'rand': min(now), 'shop': shop} if now else {**old, 'note': SOLD_OUT} if old else None
    offers = sorted([o for o in listed if o['shop'] != shop] + ([mine] if mine else []), key=lambda o: (SOLD_OUT == o.get('note'), o['rand']))
    for o in offers:
        o['rand'] = int(o['rand']) if o['rand'] == int(o['rand']) else o['rand']
    w['price'], w['chains'] = (offers[0], offers[1:]) if offers else (None, [])


def family(n):
    """The brand, as far as map positions go."""
    return ' '.join(re.sub('^The ', '', n).lower().split()[:2 if re.match(r'(glen|loch|old|port|isle|big|highland|three|johnnie|ben|milk|compass|jack|jim|wild|woodford|buffalo|black|chivas|famous|monkey) ', re.sub('^The ', '', n), re.I) else 1])


def finish(catalogue, known, tags):
    """Estimate missing map positions, then write the data files. `tags`: the shop's tags for each whisky to place."""
    # Positions read from the charts, or judged by hand, are what new ones are judged against.
    placed = collections.defaultdict(list)
    for w in catalogue:
        if w['rich'] is not None and w.get('charts'):
            placed[family(w['name'])].append((w['rich'], w['smoky']))
    for w in catalogue:
        noted = any(known.get(w['key'], {}).get(k) for k in ('nose', 'palate', 'finish'))
        if w['name'] in JUDGED and not w.get('charts'):
            w['rich'], w['smoky'], w['estimated'] = *JUDGED[w['name']], True
        elif w['estimated'] and not noted and (w['rich'], w['smoky']) in GUESSES and not placed.get(family(w['name'])):
            w['rich'], w['smoky'], w['estimated'] = None, None, False
    for w in catalogue:
        if w['rich'] is None and w['key'] in tags and w['type'] != 'Liqueur':
            at = place(known[w['key']], tags[w['key']], placed.get(family(w['name'])))
            if at:
                w['rich'], w['smoky'], w['estimated'] = *at, True
    catalogue.sort(key=lambda w: w['name'].lower())
    save('whiskies', catalogue)
    save('details', dict(sorted(known.items())))
    with open(ROOT + '/data/whiskies.csv', 'w', newline='') as f:
        out = csv.writer(f, lineterminator='\n')
        out.writerow(['Whisky', 'Type', 'Rich', 'Smoky', 'Price ZAR', 'Shop', 'Position estimated'])
        for w in catalogue:
            pos = ['NaN' if w[k] is None else round(w[k]) for k in ('rich', 'smoky')]
            out.writerow([w['name'], w['type'], *pos, (w['price'] or {}).get('rand', ''), (w['price'] or {}).get('shop', ''), 'yes' if w['estimated'] else 'no'])


def merge():
    catalogue, known = load('whiskies'), load('details')
    pairs, fresh = pair(catalogue, products())
    for w in catalogue:
        p = pairs.get(w['key'])
        if not p:
            continue
        if known.get(w['key'], {}).get('by') != 'hand':
            known[w['key']] = details(p)
        offer(w, SHOP, in_stock(p))
    keys = {w['key'] for w in catalogue}
    for p in fresh:
        name, tags, k = tidy(p['title']), set(p['tags']), kind(p)
        key = to_key(name)
        if key in keys:
            print('skipped, same key:', p['title'])
            continue
        keys.add(key)
        what = 'Blend' if k == 'Scotch' and tags & {'Blended Whisky', 'Blended Malt', 'Grain'} else k
        w = {'key': key, 'name': name, 'type': what, 'rich': None, 'smoky': None, 'estimated': False,
             'price': {'rand': min(in_stock(p)), 'shop': SHOP}, 'chains': []}
        w['price']['rand'] = int(w['price']['rand']) if w['price']['rand'] % 1 == 0 else w['price']['rand']
        if k == 'Scotch':
            w['region'] = region(tags, what)
        catalogue.append(w)
        pairs[key] = p
        known[key] = details(p)
    finish(catalogue, known, {k: set(p['tags']) for k, p in pairs.items()})
    json.dump({k: p['images'][0]['src'] for k, p in pairs.items()}, open(CACHE + '/photos.json', 'w'))
    print(len(catalogue), 'whiskies,', len(fresh), 'new,', len(known), 'with details,', sum(w['rich'] is not None for w in catalogue), 'on the map')


def download():
    os.makedirs(CACHE, exist_ok=True)
    for page in range(1, 40):
        with urllib.request.urlopen(f'{HOME}products.json?limit=250&page={page}', timeout=60) as r:
            data = r.read()
        if not json.loads(data)['products']:
            break
        open(f'{CACHE}/products-{page:02}.json', 'wb').write(data)
        time.sleep(0.5)


def whole(mask):
    """Put back white labels that ran into the white background: no gaps across, no bites out of the sides."""
    import numpy as np
    from PIL import Image
    m = np.asarray(mask) > 127
    m = m & (np.asarray(mask.resize((mask.width // 6, mask.height // 6), Image.BOX).resize(mask.size, Image.NEAREST)) > 40)
    rows = np.flatnonzero(m.any(1))
    if not len(rows):
        return mask
    top, end = rows[0], rows[-1] + 1
    span = m[top:end]
    some, every = np.flatnonzero(span.any(1)), np.arange(len(span))
    left = np.interp(every, some, span.argmax(1)[some]).astype(int)
    right = np.interp(every, some, (mask.width - 1 - span[:, ::-1].argmax(1))[some]).astype(int)
    h, wide = end - top, right.max() - left.min()
    half = int(h * 0.15)

    def level(edge, first, then, half):  # smooths away anything shorter than the window
        run = lambda e, f: f(np.lib.stride_tricks.sliding_window_view(np.pad(e, half, mode='edge'), 2 * half + 1), axis=1)
        return run(run(edge, first), then)

    left, right = level(left, np.max, np.min, h // 60), level(right, np.min, np.max, h // 60)  # specks beside the bottle
    body = (every > h * 0.42) & (every < h * 0.9)
    for edge, flat in ((left, level(left, np.min, np.max, half)), (right, level(right, np.max, np.min, half))):
        bite = body & (abs(edge - flat) > wide * 0.03)
        for run in np.split(every, np.flatnonzero(np.diff(bite)) + 1):
            # A label cuts in sharply. A waist in the glass curves in slowly.
            near = edge[max(0, run[0] - 4):run[-1] + 5]
            if bite[run[0]] and abs(near[3:] - near[:-3]).max() > wide * 0.03:
                edge[run] = flat[run]
    x = np.arange(mask.width)
    out = np.zeros(m.shape, np.uint8)
    out[top:end] = 255 * ((x >= left[:, None]) & (x <= right[:, None]))
    return Image.fromarray(out)


# A bottle that touches its box in the shop's photo: where it starts and ends across the picture.
BOTTLE = {
    'ardbeg13anthology': (0.22, 0.53),
    'dunvilles21palocortado': (0.37, 0.64),
    'fercullen20olorosocask': (0.372, 0.638),
    'fercullen21bourboncask': (0.36, 0.632),
    'jura12': (0.18, 0.53),
    'macallan30doublecask': (0.5, 0.72),
    'macallanclassiccut2021': (0.513, 0.69),
    'macallanclassiccut2022': (0.44, 1),
    'tullibardine225sauternesfinish': (0.03, 0.51),
}
# The same, where the box also shows beside the neck: the side of the bottle that is clear, and a patch over the
# box next to the cap (left, top, right, bottom). The clear side is mirrored to draw the other one.
CLEAR = {
    'ardbeg13anthology': ('left', (0.445, 0, 1, 0.36)),
    'jura12': ('left', (0.432, 0, 1, 0.26)),
    'macallan30doublecask': ('right', (0, 0, 0.578, 0.27)),
    'macallanclassiccut2022': ('right', (0, 0, 0.65, 0.2)),
    'tullibardine225sauternesfinish': ('left', (0.33, 0, 1, 0.34)),
    'dunvilles21palocortado': ('left', (0.557, 0, 1, 0.34)),
}
# A photo on a grey background needs a lower limit for what counts as white.
PALE = {
    'killowen5rumandraisin': 190,
    **dict.fromkeys(['twostacksblenderscutcaskstrength', 'twostacksdoublebarrelsinglegrain', 'twostacksdoublebarrelsinglemalt', 'twostacksfirstcut', 'twostackssmokemirrors'], 190),
}


def alone(solid):
    """Where the bottle is, when a box or a badge stands next to it: the part with the narrowest top."""
    import numpy as np
    a = np.asarray(solid) > 128
    ys = np.flatnonzero(a.any(axis=1))
    busy = a.sum(axis=0) > (ys[-1] - ys[0]) * 0.03
    edges = np.flatnonzero(np.diff(np.concatenate([[0], busy.view(np.int8), [0]])))
    parts = [(l, r) for l, r in zip(edges[::2], edges[1::2]) if r - l > busy.sum() * 0.12]
    if len(parts) < 2:
        return None

    def shape(part):
        own = a[:, part[0]:part[1]]
        rows = np.flatnonzero(own.any(axis=1))
        tall = rows[-1] - rows[0]
        widths = own[rows[0]:rows[-1]].sum(axis=1)
        top, middle = widths[int(tall * 0.04):int(tall * 0.15)].mean(), widths[int(tall * 0.5):int(tall * 0.8)].mean()
        return top / middle if tall > (ys[-1] - ys[0]) * 0.5 else 9

    return min(parts, key=shape)


def mirrored(solid, clear):
    """Draw one side of the bottle from the other. The cap gives the middle."""
    import numpy as np
    from PIL import Image
    a = np.asarray(solid) > 128
    if clear == 'right':
        a = a[:, ::-1]
    rows = np.flatnonzero(a.any(axis=1))
    left = a.argmax(axis=1)
    cap = rows[len(rows) // 50:len(rows) // 20]
    twice = np.median(left[cap] + a.shape[1] - 1 - a[cap][:, ::-1].argmax(axis=1))
    x = np.arange(a.shape[1])
    out = a.any(axis=1)[:, None] & (x >= left[:, None]) & (x <= (twice - left)[:, None])
    return Image.fromarray(((out[:, ::-1] if clear == 'right' else out) * 255).astype(np.uint8))


def cut_out(im, height=640, pale=232, clear=None):
    """Take a bottle off a plain white background."""
    from PIL import Image, ImageChops, ImageDraw, ImageFilter
    page = Image.new('RGB', (im.width + 20, im.height + 20), 'white')
    page.paste(im, (10, 10))
    r, g, b = page.split()
    darkest = ImageChops.darker(ImageChops.darker(r, g), b)
    white = darkest.point(lambda v: 255 if v > pale else 0)
    # Follow the white in from the corner on a small copy, which is quick, then sharpen the edge at full size.
    small = white.resize((page.width // 3, page.height // 3), Image.BOX).point(lambda v: 255 if v > 200 else 0)
    ImageDraw.floodfill(small, (0, 0), 128)
    outside = small.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(5)).resize(page.size, Image.NEAREST)
    solid = ImageChops.invert(ImageChops.darker(outside, white))
    part = None if clear else alone(solid)
    if part:
        only = Image.new('L', solid.size, 0)
        box = (max(0, part[0] - 2), 0, part[1] + 2, solid.height)
        only.paste(solid.crop(box), box)
        solid = only
    solid = mirrored(solid, clear) if clear else whole(solid)
    alpha = solid.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    page.putalpha(alpha)
    # Trim to the bottle, not to stray specks.
    page = page.crop(alpha.resize((page.width // 6, page.height // 6), Image.BOX).point(lambda v: 255 if v > 60 else 0).resize(page.size, Image.NEAREST).getbbox())
    return page.resize((round(page.width * height / page.height), height), Image.LANCZOS)


def photo(job):
    from PIL import Image
    key, url = job
    try:
        with urllib.request.urlopen(url + '&width=900' if '?' in url else urllib.request.Request(urllib.parse.quote(url, safe=':/%'), headers={'User-Agent': 'whisky-list-refresh (automated script)'}), timeout=30) as r:
            im = Image.open(io.BytesIO(r.read())).convert('RGBA')
        im = Image.alpha_composite(Image.new('RGBA', im.size, 'white'), im).convert('RGB')
        if key in PAIRS:
            im = im.crop((0, 0, im.width // 2, im.height))
        clear, patch = CLEAR.get(key, (None, None))
        if patch:
            im.paste('white', tuple(round(v * im.size[i % 2]) for i, v in enumerate(patch)))
        if key in BOTTLE:
            left, right = BOTTLE[key]
            im = im.crop((round(im.width * left), 0, round(im.width * right), im.height))
        cut_out(im, pale=PALE.get(key, 232), clear=clear).save(f'{ROOT}/src/assets/bottles/{key}.webp', quality=80, method=4)
        return key
    except Exception as e:
        print('no photo:', key, e)


def photos(shop=SHOP, home=HOME, listing='/photos.json'):
    from concurrent.futures import ProcessPoolExecutor
    credits = load('image-credits')
    mine = credits['shops'].setdefault(shop, {'url': home, 'bottles': [], 'emblems': []})
    listed = json.load(open(CACHE + listing))
    taken = {*credits['bottles'], *(k for n, s in credits['shops'].items() if n != shop for k in s['bottles'])}
    have = lambda k: os.path.exists(f'{ROOT}/src/assets/bottles/{k}.webp')
    with ProcessPoolExecutor(4) as pool:
        done = sum(1 for k in pool.map(photo, [(k, u) for k, u in listed.items() if not have(k)]) if k)
    mine['bottles'] = sorted({k for k in mine['bottles'] if have(k)} | {k for k in listed if have(k) and k not in taken})
    save('image-credits', credits)
    print(done, 'photos added')


def emblems():
    from PIL import Image
    credits = load('image-credits')
    crops = json.load(open(ROOT + '/scripts/emblem-crops.json'))
    for start, (key, middle, size) in crops.items():
        im = Image.open(f'{ROOT}/src/assets/bottles/{key}.webp').convert('RGBA')
        x, y, half = im.width / 2, im.height * middle, im.width * size / 2
        page = Image.new('RGBA', (round(half * 2),) * 2, '#efece6')
        page.alpha_composite(im.crop(tuple(round(v) for v in (x - half, y - half, x + half, y + half))).resize(page.size))
        page.convert('RGB').resize((176, 176), Image.LANCZOS).save(f'{ROOT}/src/assets/emblems/{start}.webp', quality=85)
    for shop in credits['shops'].values():
        shop['emblems'] = sorted(set(shop['emblems']) - set(crops) | {s for s, (key, *_) in crops.items() if key in shop['bottles']})
    save('image-credits', credits)
    print(len(crops), 'brand marks')


if __name__ == '__main__':
    {'download': download, 'merge': merge, 'photos': photos, 'emblems': emblems}[sys.argv[1]]()
