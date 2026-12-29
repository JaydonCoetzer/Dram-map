"""Make the map badges from brands' own logos and website icons.

Save each logo as a PNG in .cache/logos first (SVGs drawn large, on a clear background), then run
`python3 scripts/brandlogos.py`. The whole logo is fitted inside the circle, on the brand's colour.
Brands listed here are credited to their own website, and are not cut from bottle photos.
"""
import glob
import json
import os

from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZE = 192
W = '#ffffff'
# brand: (file in .cache/logos, website, badge colour (None for the logo's own, 'fill' if it is a full picture), logo colour or None to keep it[, part to use])
LOGOS = {
    'aberargie': ('ic-aberargie*', 'morrisondistillers.com', '#f4efe4', None),
    'aberfeldy': ('ic-aberfeldy*', 'aberfeldy.com', '#1d1a17', None),
    'aberlour': ('ic-aberlour*', 'aberlour.com', W, None),
    'amrut': ('ic-amrut__amrutd*', 'amrutdistilleries.com', '#14213d', None),
    'ancnoc': ('ic-ancnoc*', 'ancnoc.com', None, None),
    'ardbeg': ('ardbeg', 'www.ardbeg.com', W, None),
    'ardnamurchan': ('ic-ardnamurchan*', 'ardnamurchandistillery.com', None, None),
    'arran': ('arran.svg', 'www.arranwhisky.com', '#f3efe9', None),
    'auchentoshan': ('ic-auchentoshan*', 'auchentoshan.com', None, None),
    'balblair': ('ic-balblair*', 'balblair.com', None, None),
    'balvenie': ('ic-balvenie*', 'www.thebalvenie.com', None, None),
    'benriach': ('benriach', 'www.benriachdistillery.com', W, None),
    'benromach': ('benro3.svg', 'www.benromach.com', W, '#c8102e'),
    'blairathol': ('malts-Blair*', 'www.malts.com', '#8c1d2c', None),
    'blantons': ('blantons', 'www.blantonsbourbon.com', '#f3ead7', None),
    'boplaas': ('boplaas', 'boplaas.co.za', W, None, (0.25, 0, 0.75, 0.62)),
    'bowmore': ('bowmore.svg', 'www.bowmore.com', '#1c1c1e', None),
    'brora': ('malts-Brora*', 'www.malts.com', '#7a2e1d', None),
    'brothersbond': ('ic-brothersbond*', 'brothersbondbourbon.com', '#e9dfc8', None),
    'bruichladdich': ('bruichladdich', 'www.bruichladdich.com', '#6fc7c8', None),
    'buffalotrace': ('buffalo4', 'www.buffalotracedistillery.com', '#f3ead7', None),
    'bulleit': ('bulleit.svg', 'www.bulleit.com', '#e2701e', None),
    'bunnahabhain': ('bunnahabhain', 'bunnahabhain.com', '#14313a', None),
    'caolila': ('malts-Caol*', 'www.malts.com', '#3b6474', None),
    'cardhu': ('malts-cardhu*', 'www.malts.com', '#7c1f2b', None),
    'chivas': ('ic-chivas*', 'chivas.com', '#f4efe4', None),
    'clynelish': ('malts-Clynelish*', 'www.malts.com', '#b8892b', None),
    'compassbox': ('compassbox', 'www.compassboxwhisky.com', W, None),
    'cragganmore': ('malts-Craggen*', 'www.malts.com', '#3f3a34', None),
    'dalmore': ('ic-dalmore*', 'thedalmore.com', None, None),
    'dalwhinnie': ('malts-Dal*', 'www.malts.com', '#24476b', None),
    'deanston': ('ic-deanston*', 'deanstonmalt.com', W, None),
    'dewars': ('ic-dewars*', 'dewars.com', '#f6efe2', None),
    'drambuie': ('ic-drambuie*', 'drambuie.com', '#f4efe4', None),
    'famousgrouse': ('ic-famousgrouse*', 'thefamousgrouse.com', '#5a1420', None),
    'fercullen': ('ic-fercullen*', 'powerscourtdistillery.com', '#e6eef4', None),
    'fettercairn': ('ic-fettercairn*', 'fettercairnwhisky.com', '#1a1a1a', None),
    'fourroses': ('ic-fourroses*', 'fourrosesbourbon.com', '#f6efdc', None),
    'glenallachie': ('ic-glenallachie*', 'theglenallachie.com', W, None),
    'glendalough': ('glendalough', 'www.glendaloughdistillery.com', '#f6f5ef', None),
    'glendronach': ('ic-glendronach*', 'glendronachdistillery.com', None, None),
    'glenfarclas': ('ic-glenfarclas*', 'glenfarclas.com', W, None),
    'glenfiddich': ('ic-glenfiddich*', 'glenfiddich.com', None, None),
    'glengarioch': ('ic-glengarioch*', 'glengarioch.com', '#f4efe4', None),
    'glenglassaugh': ('ic-glenglassaugh*', 'glenglassaugh.com', None, None),
    'glengoyne': ('ic-glengoyne*', 'glengoyne.com', None, None),
    'glenkinchie': ('malts-Gleckinchie*', 'www.malts.com', '#7d8a3c', None),
    'glenmorangie': ('glenmorangie', 'www.glenmorangie.com', None, None),
    'glenmoray': ('ic-glenmoray*', 'glenmoray.com', W, None),
    'glenrothes': ('ic-glenrothes*', 'theglenrothes.com', 'fill', None),
    'glenscotia': ('glenscotia2', 'www.glenscotia.com', W, None),
    'glenturret': ('ic-glenturret*', 'theglenturret.com', W, None),
    'grants': ('grants.svg', 'www.grantswhisky.com', W, None),
    'greenspot': ('ic-spot*', 'spotwhiskey.com', '#f6f5ef', None),
    'hazelburn': ('hazelburn.svg', 'www.springbank.scot', '#dcead9', None),
    'heavensdoor': ('ic-heavensdoor*', 'heavensdoor.com', '#141210', None),
    'hinch': ('ic-hinch__*', 'hinchdistillery.com', '#15172b', None),
    'holyrood': ('ic-holyrood*', 'holyrooddistillery.co.uk', None, None),
    'irishman': ('ic-irishman*', 'theirishman.com', None, None),
    'isleofraasay': ('ic-isleofraasay*', 'raasaydistillery.com', None, None),
    'jackdaniel': ('jackdaniels.svg', 'www.jackdaniels.com', '#111111', None, (0, 0, 1, 0.62)),
    'jameson': ('ic-jameson*', 'www.jamesonwhiskey.com', '#f3ecd9', None),
    'jimbeam': ('ic-jimbeam*', 'jimbeam.com', W, None),
    'johnniewalker': ('johnniewalker', 'www.johnniewalker.com', None, None),
    'jura': ('jura.svg', 'www.jurawhisky.com', W, None),
    'kaiyo': ('ic-kaiyo*', 'kaiyowhisky.com', W, None),
    'kavalan': ('ic-kavalan*', 'kavalanwhisky.com', None, None),
    'kilkerran': ('ic-kilkerran__kilkerran.*', 'kilkerran.scot', None, None),
    'kingsbarns': ('ic-kingsbarns*', 'kingsbarnsdistillery.com', None, None),
    'knappoguecastle': ('ic-knappogue*', 'knappoguewhiskey.com', None, None),
    'knobcreek': ('ic-knobcreek*', 'knobcreek.com', '#1c1a17', None),
    'lagavulin': ('malts-Lagavulin*', 'www.malts.com', '#2f4a3c', None),
    'lagg': ('ic-lagg*', 'laggwhisky.com', None, None),
    'laphroaig': ('ic-laphroaig*', 'www.laphroaig.com', None, None),
    'legendary': ('ic-legendary*', 'sliabhliagdistillers.com', '#f6efe2', None),
    'littlemill': ('ic-littlemill*', 'littlemilldistillery.com', None, None),
    'lochlea': ('ic-lochlea*', 'lochleadistillery.com', None, None),
    'lochlomond': ('lochlomond', 'www.lochlomondwhiskies.com', W, None),
    'longrow': ('longrow.svg', 'www.springbank.scot', '#f3e9d2', None),
    'macallan': ('ic-macallan*', 'www.themacallan.com', None, None),
    'marskasei': ('ic-marskasei*', 'www.hombo.co.jp', None, None),
    'milkhoney': ('ic-milkhoney*', 'mh-distillery.com', W, None),
    'monkeyshoulder': ('ic-monkeyshoulder*', 'monkeyshoulder.com', None, None),
    'mortlach': ('malts-Mortlach*', 'www.malts.com', '#1d2b3a', None),
    'newharbour': ('ic-newharbour*', 'newharbourdistillery.com', W, None),
    'nikka': ('ic-nikka*', 'www.nikka.com', None, None),
    'oban': ('malts-Oban*', 'www.malts.com', '#1f3a4d', None),
    'paddy': ('ic-paddy*', 'paddywhiskey.com', None, None),
    'pauljohn': ('ic-pauljohn*', 'pauljohnwhisky.com', '#f6efe2', None),
    'penderyn': ('ic-penderyn*', 'www.penderyn.wales', W, None),
    'pogues': ('ic-pogues*', 'thepoguesirishwhiskey.com', None, None),
    'portellen': ('malts-Port*', 'www.malts.com', '#35505c', None),
    'powers': ('ic-powers*', 'powerswhiskey.com', None, None),
    'propernotwelve': ('ic-propernotwelve__properwhiskey*', 'properwhiskey.com', None, None),
    'redbreast': ('ic-redbreast*', 'redbreastwhiskey.com', None, None),
    'rosebank': ('ic-rosebank*', 'rosebank.com', None, None),
    'royalbrackla': ('ic-royalbrackla*', 'royalbrackla.com', None, None),
    'royalsalute': ('ic-royalsalute*', 'royalsalute.com', '#eef0f4', None),
    'sazerac': ('sazerac', 'www.buffalotracedistillery.com', '#5c1a1b', None),
    'scapa': ('ic-scapa*', 'scapawhisky.com', '#e4eef0', None),
    'scottishleader': ('ic-scottishleader*', 'scottishleader.com', None, None),
    'sexton': ('ic-sexton*', 'thesextonwhiskey.com', None, None),
    'singleton': ('malts-Singleton*', 'www.malts.com', '#2c5d73', None),
    'smokehead': ('ic-smokehead__smokehead.com*', 'smokehead.com', '#0c0a08', None),
    'speyburn': ('speyburn.svg', 'www.speyburn.com', '#173a37', None),
    'springbank': ('ic-springbank*', 'www.springbank.scot', None, None),
    'talisker': ('malts-Talisker*', 'www.malts.com', '#1c3f5e', None),
    'tamdhu': ('ic-tamdhu*', 'tamdhu.com', None, None),
    'tamnavulin': ('ic-tamnavulin*', 'tamnavulinwhisky.com', '#3b1c2a', None),
    'teeling': ('ic-teeling*', 'teelingwhiskey.com', '#f3ecd9', None),
    'tobermory': ('ic-tobermory*', 'tobermorydistillery.com', W, None),
    'togouchi': ('ic-togouchi*', 'sakuraodistillery.com', None, None),
    'tomatin': ('ic-tomatin*', 'tomatin.com', '#1b1b1b', None),
    'tullamore': ('ic-tullamore*', 'tullamoredew.com', '#f0e6c8', None),
    'twostacks': ('twostacks', 'twostackswhiskey.com', None, None),
    'williamlawsons': ('ic-williamlawson*', 'williamlawsons.com', W, None),
    'woodford': ('ic-woodford*', 'woodfordreserve.com', '#f3ead7', None),
    'yellowrose': ('ic-yellowrose*', 'yellowrosedistilling.com', '#2a1d14', None),
}


def badge(file, ground, ink, part=(0, 0, 1, 1)):
    im = Image.open(sorted(glob.glob(f'{ROOT}/.cache/logos/{file}.png'))[0]).convert('RGBA')
    im = im.crop([round(v * (im.width, im.height)[i % 2]) for i, v in enumerate(part)])
    if ground == 'fill':
        return im.convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
    corners = [im.getpixel((x, y)) for x in (1, im.width - 2) for y in (1, im.height - 2)]
    if ground is None:
        ground = '#%02x%02x%02x' % max(corners, key=corners.count)[:3]
    page = Image.new('RGBA', im.size, ground)
    page.alpha_composite(im)
    page = page.convert('RGB')
    # Without a logo's own background, its shape comes from what is not see-through.
    if min(c[3] for c in corners) < 200:
        mask = im.getchannel('A').point(lambda a: 255 if a > 40 else 0)
    else:
        mask = ImageChops.difference(page, Image.new('RGB', im.size, page.getpixel((1, 1)))).convert('L').point(lambda d: 255 if d > 24 else 0)
        ground = page.getpixel((1, 1))
    if ink:
        flat = Image.new('RGB', im.size, ground)
        flat.paste(ink, (0, 0, *im.size), im.getchannel('A'))
        page = flat
    box = mask.getbbox()
    logo, mask = page.crop(box), mask.crop(box)
    # The furthest inked point from the middle touches the edge of the circle, less a small margin.
    cx, cy = logo.width / 2, logo.height / 2
    small = mask.copy()
    small.thumbnail((120, 120))
    k = logo.width / small.width
    px = small.load()
    reach = max(((x * k + k / 2 - cx) ** 2 + (y * k + k / 2 - cy) ** 2) ** 0.5 for x in range(small.width) for y in range(small.height) if px[x, y] > 100)
    scale = SIZE / 2 * 0.86 / reach
    logo = logo.resize((max(1, round(logo.width * scale)), max(1, round(logo.height * scale))), Image.LANCZOS)
    out = Image.new('RGB', (SIZE, SIZE), ground)
    out.paste(logo, ((SIZE - logo.width) // 2, (SIZE - logo.height) // 2))
    return out


def main():
    at = lambda f: f'{ROOT}/src/data/image-credits.json' if f == 'credits' else f'{ROOT}/scripts/emblem-crops.json'
    credits, crops = json.load(open(at('credits'))), json.load(open(at('crops')))
    for brand, (file, _, *rest) in LOGOS.items():
        badge(file, *rest).save(f'{ROOT}/src/assets/emblems/{brand}.webp', quality=90, method=6)
        crops.pop(brand, None)
        credits['emblems'].pop(brand, None)
        for shop in credits['shops'].values():
            if brand in shop['emblems']:
                shop['emblems'].remove(brand)
    credits['brands'] = {brand: spec[1] for brand, spec in sorted(LOGOS.items())}
    print(len(LOGOS), 'brand logos')
    return credits, crops, at


if __name__ == '__main__':
    credits, crops, at = main()
    with open(at('credits'), 'w') as f:
        f.write(json.dumps(credits, indent=1, ensure_ascii=False) + '\n')
    with open(at('crops'), 'w') as f:
        f.write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in crops.items()) + '\n}\n')
