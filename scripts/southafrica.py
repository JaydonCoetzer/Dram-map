"""Add South African whiskeys, including sold-out ones that people may have had or still find.

    python3 scripts/southafrica.py          update src/data and data/whiskies.csv
    python3 scripts/southafrica.py photos   cut out missing photos (needs Pillow, numpy and, for photos on a busy background, rembg)

Sold-out bottles come from the Whisky Brother list that `whiskybrother.py download` keeps in .cache. The rest is typed in by
hand: from the makers' own sites (Boplaas, Qualito, Toor), whose pictures we credit, and from public articles. Helden,
Drayman's, New Harbour and The Whisky Library do not allow their pictures to be reused, so theirs are not used here.
"""
import json, sys
import whiskybrother as wb

KIND = 'South African'

# Our name | the shop's title. All sold out there.
SOLD = """
Three Ships 12 Double Wood|Three Ships 12 Year Old Double Wood
Three Ships 9 Fino Finish|Three Ships 9 Year Old Fino Finish
Three Ships 8 Oloroso Finish|Three Ships 8 Year Old Oloroso Finish
Three Ships 15 Pinotage Finish|Three Ships 15 Year Old Pinotage Finish
Three Ships 7 Moscato WhiskyBrother Exclusive|Three Ships 7 Year Old Moscato WB
Three Ships 8 WhiskyBrother Exclusive|Three Ships 8 Year Old WB
Three Ships 10 First Release 2003|Three Ships 10 Year Old 2003
Three Ships 100% Scotch Malt 1980s|Three Ships 100% Scotch Malt 1980s
Bain's 7 Symphony|Bain's 7 Year Old Symphony
Bain's 10 Shiraz Finish|Bain's 10 Year Old Shiraz Finish
Bain's 10 WhiskyBrother Exclusive|Bain's 10 Year Old Exclusive
Boplaas 6 Year Single Malt|Boplaas 6 Year Old Single Cask
Boplaas 6 Year WhiskyBrother Exclusive|Boplaas 6 Year Old Single Cask WB
Boplaas 7 Year WhiskyBrother Exclusive|Boplaas 7 Year Old Single Cask Exclusive
Boplaas 8 Year Single Malt|Boplaas 8 Year Old Single Cask
Boplaas 8 Year Virgin Oak Finish|Boplaas 8 Year Old Virgin Oak Finish
Boplaas 10 Year Rum Cask|Boplaas 10 Year Old Rum Cask
Boplaas 12 Year Rum Cask|Boplaas 12 Year Old Rum Cask
Metanoia Single Cask WhiskyBrother Exclusive|Metanoia Single Cask Exclusive
Helden African Bonfire|Helden African Bonfire
Helden Malt Spirit WhiskyBrother Exclusive|Helden Single Malt Spirit WB
Limpopo Reserve 3|Limpopo Reserve 3 Year Old
The Inventer 8|The Inventer 8 Year Old
"""

# Name | type | price | shop | our estimate of rich,smoky | strength | size | about | nose | palate | finish | page
HAND = """
Boplaas 10 Year Single Malt Port Cask|South African|1500|Boplaas|68,26|46%|750ml|A 10 year old South African single malt. Aged in bourbon and port casks. 400 bottles were made.|Dried fruit, honey, a little smoke, apricot, peach, chocolate.|Malt, white peach, citrus, dried fruit, chocolate.|Long and smooth, with warm oak spice.|https://boplaas.co.za/product/boplaas-single-malt-whisky/
Boplaas 9 Year Single Malt Noble Late Harvest|South African||||||A 9 year old South African single malt, finished in sweet Constantia wine casks. 300 bottles were made.||||
Limpopo Reserve 5|South African|580|Qualito|58,12|43%|750ml|A 5 year old South African single barrel whisky from Phalaborwa, next to the Kruger Park. Aged in red wine casks.||||https://www.qualito.co.za/
Limpopo Reserve 10|South African|1440|Qualito|66,14|43%|750ml|A 10 year old South African single barrel whisky from Phalaborwa, next to the Kruger Park. Aged in red wine casks.||||https://www.qualito.co.za/
Limpopo Reserve 12|South African|2500|Qualito||||A 12 year old South African whisky from Phalaborwa, next to the Kruger Park. From a single barrel.||||https://www.qualito.co.za/
Heimer Whisky|South African|460|Qualito|56,10|||A South African single grain whisky from Phalaborwa. It may turn slightly cloudy with ice or water, which is normal.|Hazelnut, butterscotch.|||https://www.qualito.co.za/
Toor Kameeldoring|South African|||52,22||750ml|A South African single grain whisky, aged in bourbon casks and finished in casks made of kameeldoring (camel thorn) wood.||Layered, with gentle spice.||https://toorwhisky.co.za/
Toor Rooibos|Liqueur||||40%|750ml|A South African grain whisky flavoured with rooibos.||Rooibos, honey, caramel, spice.||https://toorwhisky.co.za/
The Inventer Oloroso Finish|South African|1469|Norman Goodfellows|70,14|51.6%|750ml|A 9 year old South African single malt. Aged in bourbon and oloroso sherry casks. 600 bottles were made.||||
Aerotude The Original Flyer|South African|559|Norman Goodfellows|56,12|43%|750ml|A whisky from Cape Town, finished in French oak, Cape brandy and sherry casks.||||
Bain's 18 PX Finish|South African|||80,12|50.5%|1 litre|An 18 year old South African grain whisky, finished in sweet sherry casks. 1,900 bottles were made.||Dark fruit, honey.||
Bain's 18 Oloroso Finish|South African|||74,12||1 litre|An 18 year old South African grain whisky, finished in oloroso sherry casks. Released in 2019.||||
Bain's 18 Fino Finish|South African|||54,12|50.5%|1 litre|An 18 year old South African grain whisky, finished in dry fino sherry casks. Released in 2019.||||
Three Ships 12 Master Distiller's Private Collection|South African|||56,24|46.3%||A 12 year old South African single malt, sold in the United Kingdom.|Toffee apple, nuts, lemon, marmalade, banana, coconut.|Citrus, cinnamon, salted peanuts.|Long.|
Three Ships Virgin Oak Cask|South African|||60,30|48.6%||A South African single malt, aged in new American oak and sold by Pick n Pay. 2,480 bottles were made.|Peach, malva pudding, caramel, hay.|White pepper, a little smoke, cinnamon, apple, butterscotch.|Warm, with spice, vanilla and oak.|
Three Ships 6 Boutique-y Whisky Company|South African||||53.7%|500ml|A 6 year old South African single malt. Bottled by an independent company, not the distillery.||||
Three Ships 7 Private Barrel Co.|South African|||54,28|63.8%|750ml|A 7 year old South African single malt. Aged in bourbon casks and bottled for Checkers. 186 bottles were made.|Vanilla, toffee, fruit, a little smoke.|Honey, pear, pepper, oak.|Long and warm, with spice and a hint of smoke.|
Lexicon Shiver Me Timbers|South African|||54,10|43%|750ml|A South African whisky made from barley and wheat at Incendo Distillery. Aged in bourbon and rum casks. 320 bottles were made.|Toffee, custard, spice, citrus.||Long, with a rum character.|
Lexicon Picnic in the Forest|South African||||46%||A South African whisky from Lexicon, sold in small numbers.||||
Lexicon Picnic in the Forest Cask Strength|South African||||60%||A stronger bottling of Lexicon's Picnic in the Forest, sold in small numbers.||||
Lexicon Tropical Rum Spice|South African||||43%||A South African whisky from Lexicon, sold in small numbers.||||
Three Ships 10 Single Malt Vintage 2007|South African||||||A 10 year old South African single malt, made in 2007.||||
Helden The Enigma|South African||||||A South African whisky from Parys in the Free State. From a single cask, released in 2025.||||
Drayman's Solera|South African||||||A whisky from Drayman's in Pretoria, first sold in 2009. Older and younger whiskies are mixed in stages, as sherry makers do.||||
Pienaar & Son Tiny Batch Six|South African||||46.4%|500ml|A 6 year old whiskey from Cape Town, made in the style of an American bourbon. Aged in a heavily charred barrel.||||
Pienaar & Son Tiny Batch Medium Char|South African||||||A whiskey from Cape Town, made in the style of an American bourbon. Aged in new American oak.||||
New Harbour Bushveldt|South African||||||A smoked single grain whisky from Cape Town.||||
Copper Republic Single Grain|South African||||43%||A South African single grain whisky, made in small batches.||||
"""

# Where the shop's text is easy to misread, written out by hand.
FACTS = {
    'Boplaas 6 Year WhiskyBrother Exclusive': 'A 6 year old South African grain whisky. Aged in bourbon casks. From a single cask. 259 bottles were made. No colour added.',
    'Boplaas 7 Year WhiskyBrother Exclusive': 'A 7 year old South African grain whisky. Aged in bourbon and new oak casks. 276 bottles were made. No colour added.',
    'Boplaas 6 Year Single Malt': "Boplaas's first single malt, made from smoky Scottish malt. Aged in bourbon and sweet Constantia wine casks. 500 bottles were made. No colour added.",
    'Boplaas 8 Year Single Malt': 'An 8 year old South African single malt, made from smoky Scottish malt. Aged in bourbon and port casks. 500 bottles were made. No colour added.',
    'Three Ships 8 WhiskyBrother Exclusive': 'An 8 year old South African single malt. Aged in bourbon casks. From a single cask. 179 bottles were made. No colour added.',
    'Three Ships 12 Double Wood': 'A 12 year old South African blended whisky. Aged in American oak and amontillado sherry casks. 2,760 bottles were made.',
    'Three Ships 15 Pinotage Finish': 'A 15 year old South African blended whisky, finished in Pinotage wine casks. 4,000 bottles were made. No colour added.',
    'Three Ships 10 First Release 2003': 'The first South African single malt ever sold, in 2003. 10 years old and aged in bourbon and sherry casks. 6,500 bottles were made. No colour added.',
    'Three Ships 100% Scotch Malt 1980s': 'A Scotch single malt sold in South Africa in the 1980s under the Three Ships name.',
    'Helden African Bonfire': 'A 3 year old South African whisky made from sorghum and barley. Aged in French oak and camel thorn wood. 100 bottles were made. No colour added.',
    'Helden Malt Spirit WhiskyBrother Exclusive': 'A young South African malt spirit, bottled before it was old enough to be called whisky. Aged in a red wine cask. 165 bottles were made. No colour added.',
}
# Too little to go on for a place on the map.
OFF_MAP = {'Three Ships 100% Scotch Malt 1980s', 'Helden Malt Spirit WhiskyBrother Exclusive'}

# Prices from the maker for bottles we already list.
MAKER = {'Boplaas': {'Boplaas 6 Year Tawny Port Finish': 595, 'Boplaas Single Grain': 360}}
ALSO = {'The Inventer 8': ('Norman Goodfellows', 1255), 'The Inventer 10': ('Norman Goodfellows', 1359)}

BOP, QUA, TOOR, CDN = ('https://boplaas.co.za/wp-content/uploads/', 'https://www.qualito.co.za/wp-content/uploads/',
                       'https://toorwhisky.co.za/sitepad-data/uploads/2026/04/', 'https://cdn.shopify.com/s/files/1/0764/2592/0651/files/')
PICTURES = {
    'Boplaas': ('https://boplaas.co.za/', {'Boplaas 10 Year Single Malt Port Cask': BOP + '2026/09/Boplaas-Single-Malt-10-YO-Port-Cask.webp',
                                              'Boplaas Single Grain': BOP + '2023/02/Boplaas-Whisky-New.png'}),
    'Qualito': ('https://www.qualito.co.za/', {
        'Limpopo Reserve 5': QUA + '2023/10/5-Jaar-600x898-1.jpg', 'Limpopo Reserve 10': QUA + '2023/10/10-Jaar-600x898-1.jpg',
        'Limpopo Reserve 12': QUA + '2026/07/Barrel2_Product_Image_2.png', 'Heimer Whisky': QUA + '2021/04/Heimer-2023.jpg'}),
    'Toor': ('https://toorwhisky.co.za/', {
        'Toor Original Grain': TOOR + 'The-Og.png', 'Toor Kameeldoring': TOOR + 'kameeldoring.png', 'Toor Rooibos': TOOR + 'rooibos.png'}),
    'Norman Goodfellows': ('https://ngf.co.za/', {
        'The Inventer Oloroso Finish': CDN + 'the-inventer-oloroso-single-malt-whisky-750ml.jpg',
        'Aerotude The Original Flyer': CDN + 'aerotude-the-original-flyer-whisky-750ml.png'}),
}
# Only this part of the picture: left, top, right, bottom.
PART = {'Limpopo Reserve 10': (200, 0, 500, 800), 'The Inventer Oloroso Finish': (0, 0, 1707, 2130)}
# On a busy background, so cut out with rembg.
BUSY = {'Limpopo Reserve 5', 'Limpopo Reserve 10', 'Heimer Whisky'}


def merge():
    catalogue, known = wb.load('whiskies'), wb.load('details')
    by_name = {w['name']: w for w in catalogue}
    titles = {p['title']: p for p in wb.products()}
    tags = {}

    def add(name, what=KIND):
        if name not in by_name:
            w = {'key': wb.to_key(name), 'name': name, 'type': what, 'rich': None, 'smoky': None, 'estimated': False, 'price': None, 'chains': []}
            assert all(w['key'] != x['key'] for x in catalogue), name
            if what == 'Liqueur':
                w['region'] = 'Liqueurs and flavoured'
            catalogue.append(w)
            by_name[name] = w
        return by_name[name]

    pictures = {}
    for line in SOLD.strip().split('\n'):
        name, title = line.split('|')
        w, p = add(name), titles[title]
        known[w['key']] = wb.details(p)
        if name in FACTS:
            known[w['key']]['about'] = FACTS[name]
        if not w['price']:
            w['price'] = {'rand': int(float(p['variants'][0]['price'])), 'shop': wb.SHOP, 'note': wb.SOLD_OUT}
        if name not in OFF_MAP:
            tags[w['key']] = set(p['tags'])
        pictures[w['key']] = p['images'][0]['src']
    toor = titles['Toor 5 Year Old']
    known['toororiginalgrain'] = wb.details(toor)
    tags['toororiginalgrain'] = set(toor['tags'])
    for line in HAND.strip().split('\n'):
        name, what, price, shop, spot, strength, size, about, nose, palate, finish, page = (line.split('|') + [''] * 12)[:12]
        w = add(name, what)
        facts = {'about': about, 'strength': strength, 'size': size, 'nose': nose, 'palate': palate, 'finish': finish}
        known[w['key']] = {**{k: v for k, v in facts.items() if v}, 'source': shop if page else 'Potstill', 'url': page, 'by': 'hand'}
        if page and not shop:
            known[w['key']]['source'] = 'Toor'
        if spot:
            w['rich'], w['smoky'], w['estimated'] = *map(int, spot.split(',')), True
        if price:
            wb.offer(w, shop, [float(price)])
    for shop, prices in MAKER.items():
        for name, rand in prices.items():
            wb.offer(by_name[name], shop, [rand])
    for name, (shop, rand) in ALSO.items():
        wb.offer(by_name[name], shop, [rand])
    json.dump(pictures, open(wb.CACHE + '/southafrica-photos.json', 'w'))
    wb.finish(catalogue, known, tags)
    print(len(catalogue), 'whiskies,', sum(w['type'] == KIND for w in catalogue), 'South African')


def with_neck(body, whole, remove, new_session):
    """The Limpopo Reserve 10 stands among copper pipes, so its cork and neck are cut out on their own."""
    from PIL import Image, ImageChops, ImageDraw
    top = remove(whole.crop((235, 0, 480, 420)), session=new_session('isnet-general-use')).getchannel('A')
    neck = Image.new('L', whole.size)
    neck.paste(top, (235, 0))
    keep = Image.new('L', whole.size)
    draw = ImageDraw.Draw(keep)
    draw.rectangle((246, 0, 406, 82), fill=255)
    draw.rectangle((275, 82, 379, 188), fill=255)
    alpha = Image.new('L', whole.size)
    alpha.paste(body.getchannel('A'), PART['Limpopo Reserve 10'][:2])
    ImageDraw.Draw(alpha).rectangle((0, 0, whole.width, 187), fill=0)
    out = whole.convert('RGBA')
    out.putalpha(ImageChops.lighter(alpha, ImageChops.multiply(neck, keep)))
    return out


def photos():
    import io, os, urllib.request
    from PIL import Image
    wb.photos(listing='/southafrica-photos.json')
    credits = wb.load('image-credits')
    for shop, (home, pictures) in PICTURES.items():
        mine = credits['shops'].setdefault(shop, {'url': home, 'bottles': [], 'emblems': []})
        for name, url in pictures.items():
            key = wb.to_key(name)
            path = f'{wb.ROOT}/src/assets/bottles/{key}.webp'
            if not os.path.exists(path):
                with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'whisky-guide/1.0'}), timeout=60) as r:
                    im = Image.open(io.BytesIO(r.read()))
                clear = im.mode in ('RGBA', 'LA', 'P') and im.convert('RGBA').getchannel('A').getextrema()[0] < 20
                im = im.convert('RGBA')
                whole = im.convert('RGB')
                if name in PART:
                    im = im.crop(PART[name])
                if name in BUSY:
                    from rembg import new_session, remove
                    im = remove(im.convert('RGB'), session=new_session('isnet-general-use'))
                    clear = True
                if name == 'Limpopo Reserve 10':
                    im = with_neck(im, whole, remove, new_session)
                if clear:
                    alpha = im.getchannel('A').point(lambda v: max(0, min(255, round((v - 60) * 255 / 160))))
                    im.putalpha(alpha)
                    im = im.crop(alpha.point(lambda v: 255 * (v > 120)).getbbox())
                    im = im.resize((round(im.width * 640 / im.height), 640), Image.LANCZOS)
                else:
                    im = wb.cut_out(im.convert('RGB'))
                im.save(path, quality=85, method=6)
                print(key, im.size)
            if key not in mine['bottles']:
                mine['bottles'] = sorted([*mine['bottles'], key])
    wb.save('image-credits', credits)


if __name__ == '__main__':
    photos() if sys.argv[1:] == ['photos'] else merge()
