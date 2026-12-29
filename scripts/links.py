"""Find each bottle's own page at the three shops whose whole list we have read, so the Buy button opens the right one.

Run after the shop scripts have downloaded and merged: python3 scripts/links.py
Writes src/data/links.json: our key, then the last part of the address at each shop.
"""
import html
import json

import decanter as dl
import normangoodfellows as ngf
import whiskybrother as wb


def closest(found, price):
    """Of several pages for one bottle, the one in stock at the price we show."""
    return min(found, key=lambda f: (not f[1], min((abs(p - price) for p in f[1]), default=0)))[0]


def main():
    catalogue = wb.load('whiskies')
    by_name, by_simple = {w['name']: w for w in catalogue}, {ngf.simple(w['name']): w for w in catalogue}
    found = {}
    add = lambda w, shop, handle, now: found.setdefault((w['key'], shop), []).append((handle, now))

    pairs, _ = wb.pair(catalogue, wb.products())
    for w in catalogue:
        if w['key'] in pairs:
            add(w, 'Whisky Brother', pairs[w['key']]['handle'], wb.in_stock(pairs[w['key']]))
    table = ngf.names()
    for p in ngf.products():
        title = ngf.short(p['title'])
        ours = table.get(title, [''])[0]
        if ngf.EXTRAS.search(p['title']) or ours == '-':
            continue
        w = by_name.get(ours.lstrip('=')) if ours else by_simple.get(ngf.simple(title))
        if w:
            add(w, 'Norman Goodfellows', p['handle'], wb.in_stock(p))
    table = dl.names()
    for p in {p['id']: p for p in json.load(open(dl.LIST))}.values():
        w = by_name.get(table.get(html.unescape(p['name']), '-').lstrip('='))
        if w:
            add(w, 'Decanter Liquor', p['permalink'].removeprefix(dl.HOME + 'shop/').strip('/'), [int(p['prices']['price'] or 0) / 100] if p['is_in_stock'] else [])

    links, bare = {}, []
    for w in catalogue:
        for o in ([w['price']] if w['price'] else []) + w['chains']:
            if (w['key'], o['shop']) in found:
                links.setdefault(w['key'], {})[o['shop']] = closest(found[w['key'], o['shop']], o['rand'])
            elif o['shop'] in ('Whisky Brother', 'Norman Goodfellows', 'Decanter Liquor'):
                bare.append(f"{w['name']} at {o['shop']}")
    json.dump(links, open(f'{wb.DATA}/links.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    print(sum(map(len, links.values())), 'links for', len(links), 'bottles. Without one:', len(bare), bare[:12])


if __name__ == '__main__':
    main()
