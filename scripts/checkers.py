"""Mark what Checkers lists, and add the bottles only Checkers seems to have.

    python3 scripts/checkers.py          update src/data and data/whiskies.csv
    python3 scripts/checkers.py photos   cut out missing photos from the other shops' lists (needs Pillow and numpy)

Checkers blocks automated visits, so nothing is read from its site. The names below were found through public web
search results in December 2026 and typed in by hand. Its shelf prices change often, so they are left out, except
for bottles that no other shop here sells.
"""
import json, sys
import whiskybrother as wb

SHOP = 'Checkers'
NOTE = 'seen online in 2026, may have changed'

# Bottles we list that Checkers lists too.
LISTED = """
Black & White | Johnnie Walker Black Label | Vat 69 | Ballantine's Finest | Johnnie Walker Blue Label | Johnnie Walker Blonde
Johnnie Walker Red Label | Johnnie Walker Double Black | Johnnie Walker Green Label | Johnnie Walker Black Ruby | Johnnie Walker 18
Chivas Regal 12 | Famous Grouse | J&B Rare | Bell's | Grant's Triple Wood | Scottish Leader Original | Glenbrynth 3 | Monkey Shoulder
Glenfiddich 12 | Glenfiddich 15 | Glenfiddich 18 | Glenfiddich 21 | Glenlivet 12 | Glenlivet 15 | Glenlivet 18 | Glenlivet Founders Reserve
Macallan 12 Double Cask | Macallan 15 | Rhino Whisky | Balvenie 12 DoubleWood | Aberlour 12 | Tamnavulin Double Cask | Tamnavulin Sherry Cask
Glen Grant Arboralis | Singleton 12 | Singleton 15 | Glenmorangie 10 Original | Glenmorangie 12 | Glenmorangie Triple Cask Reserve
Dalwhinnie 15 | Auchentoshan American Oak | Glen Scotia Double Cask PX Finish | Loch Lomond Peated Grainstorm | Loch Lomond Unpeated Grainstorm
Laphroaig 10 | Caol Ila 12 | Lagavulin 16 | Talisker 10 | Smokehead | Smokehead Sherry Cask Blast | Smokehead Terminado Tequila Cask
Jameson | Jameson Select Reserve | Jameson Triple Triple | Tullamore D.E.W. | Tullamore DEW 12 | Bushmills Original | Paddy | The Pogues
Proper No. Twelve | Redbreast 12
Jack Daniel's | Gentleman Jack | Jack Daniel's Single Barrel | Jim Beam | Buffalo Trace | Bulleit Bourbon | Maker's Mark | Woodford Reserve
1792 Small Batch | Sazerac Rye
Bain's Cape Mountain | Three Ships Select | Three Ships 5 | Three Ships Bourbon Cask | Boplaas Single Grain | Harrier | Firstwatch
Suntory Toki | Nikka from the Barrel | Hibiki Harmony
Jack Daniel's Tennessee Honey | Jack Daniel's Tennessee Apple | Southern Comfort | Southern Comfort Black | Drambuie | Grant's Tropical Fiesta
"""

# name | type | region | price seen, if nobody else sells it | our estimate of rich,smoky, or nothing when we cannot tell | about | nose | palate | finish
NEW = """
Scottish Collie|Blend|Blends and other|209.99|42,14|A blended Scotch whisky, aged three years in oak casks.|||
High Commissioner|Blend|Blends and other||42,14|A blended Scotch whisky.||Peach, pear, caramel.|
Scottish Leader Signature|Blend|Blends and other||50,34|A blended Scotch whisky with island malts and a little smoke.|||
Dewar's 12|Blend|Blends and other||46,10||||
Bell's Special Reserve|Blend|Blends and other||44,38||||
Ballantine's 12|Blend|Blends and other||42,14|A 12 year old blended Scotch whisky.||Vanilla, oak, floral notes.|
Haig Club Clubman|Blend|Blends and other||32,8|A single grain Scotch whisky. Aged in bourbon casks.|||
Cardhu 12|Scotch|Speyside||36,18|A 12 year old single malt from Speyside.||Apple, pear.|Dry, with a little smoke.
Caol Ila 7 Private Barrel Co.|Scotch|Islay and Islands||34,72|A 7 year old single malt from Islay, with a smoky taste. Bottled for Checkers.|||
Private Barrel Co. 12 Year (No. 62)|Scotch|Blends and other|429.99||A 12 year old single malt Scotch. Aged in bourbon casks. Bottled for Checkers.|||
Private Barrel Co. 10 Year (No. 71)|Scotch|Blends and other|499.99||A 10 year old single malt Scotch. Bottled for Checkers.|||
Private Barrel Co. 8 Year (No. 104)|Scotch|Blends and other|399.99||An 8 year old single malt Scotch. Bottled for Checkers.|||
Private Barrel Co. Irish (No. 127)|Irish||349.99||A blended Irish whiskey. Bottled for Checkers.|||
Jameson Caskmates Stout|Irish|||48,14|A blended Irish whiskey, finished in barrels that held stout beer.||Coffee, chocolate, butterscotch.|
Jameson Caskmates IPA|Irish|||32,10|A blended Irish whiskey, finished in barrels that held craft beer.||Hops, citrus, floral notes.|
Tommy Ballard's Irish|Irish|||30,9|A triple distilled Irish whiskey.|||
Tenjaku Whisky|Japanese|||40,24||||
Tenjaku Pure Malt|Japanese|||42,26||||
"""


def rows():
    for line in NEW.strip().split('\n'):
        yield (line.split('|') + [''] * 9)[:9]


def merge():
    catalogue, known = wb.load('whiskies'), wb.load('details')
    by_name = {w['name']: w for w in catalogue}
    for name, what, region, price, spot, about, *sips in rows():
        w = by_name.get(name)
        if not w:
            w = {'key': wb.to_key(name), 'name': name, 'type': what, 'rich': None, 'smoky': None, 'estimated': False, 'price': None, 'chains': []}
            if region:
                w['region'] = region
            if spot:
                w['rich'], w['smoky'] = map(int, spot.split(','))
                w['estimated'] = True
            assert all(w['key'] != x['key'] for x in catalogue), name
            catalogue.append(w)
            by_name[name] = w
        if about:
            known[w['key']] = {'about': about, **{k: v for k, v in zip(('nose', 'palate', 'finish'), sips) if v}, 'source': 'Potstill', 'url': '', 'by': 'hand'}
        if price and not w['price']:
            w['price'] = {'rand': float(price), 'shop': SHOP, 'note': NOTE}
        w['checkers'] = True
    pairs, _ = wb.pair([by_name[r[0]] for r in rows()], wb.products())
    for key, p in pairs.items():
        w = next(w for w in catalogue if w['key'] == key)
        if key not in known:
            known[key] = wb.details(p)
        if wb.in_stock(p):
            wb.offer(w, wb.SHOP, wb.in_stock(p))
        elif not w['price']:
            w['price'] = {'rand': int(float(p['variants'][0]['price'])), 'shop': wb.SHOP, 'note': wb.SOLD_OUT}
    json.dump({k: p['images'][0]['src'] for k, p in pairs.items()}, open(wb.CACHE + '/checkers-photos.json', 'w'))
    for name in (n.strip() for line in LISTED.strip().split('\n') for n in line.split('|')):
        by_name[name]['checkers'] = True
    wb.finish(catalogue, known, {})
    print(len(catalogue), 'whiskies,', sum(bool(w.get('checkers')) for w in catalogue), 'at Checkers')


if __name__ == '__main__':
    wb.photos(listing='/checkers-photos.json') if sys.argv[1:] == ['photos'] else merge()
