"""Short tasting notes for well known bottles whose shops give none.

    python3 scripts/notes.py

Our own few words for what several published tastings agree on (December 2026: Master of Malt, Whisky for Everyone,
Distiller, Difford's Guide, Whiskeyful and the brands' own pages). Bottles sold in more than one version, such as
Macallan 12 and Glen Grant, are left out, because the notes could be for the wrong one.
"""
import whiskybrother as wb

# Name | about, if we have none | smell | taste | finish
NOTES = """
Bell's|A Scotch blended whisky, and one of South Africa's best known.|Malted barley, fudge, a little smoke.|Cereal, nuts, soft fruit, light spice.|Short, with pepper and smoke.
Famous Grouse||Honey, heather, soft fruit, a wisp of smoke.|Soft fruit, malt, light spice.|Dry, with a faint hint of smoke.
J&B Rare||Toffee apple, orange zest, walnut, malt.|Fruit, a little toffee and malt.|Medium, with oak and cinnamon.
Grant's Triple Wood||Toffee, vanilla, cereal, pear.|Honey, banana, malt, oak.|Sweet, with caramel and a hint of smoke.
Three Ships Select||Vanilla, marshmallow.|Light and simple, with vanilla.|Short and gently sweet.
White Horse||Soft peat smoke, malted barley, heather.|Malt, honey, toffee, fruit.|Fairly long, with spicy oak and vanilla.
Vat 69||Caramel, malt, pear, a hint of spice.|Almond, malt, biscuit, pear, a little pepper.|Malt, with a trace of smoke.
Black & White||Citrus, biscuit.|Vanilla, caramel, lemon, dried fruit.|Short, with a touch of honey.
Harrier||Honey, toffee, biscuit.|Gentle sweetness, cereal, coffee, light spice.|A touch of smoke.
Tullamore DEW 12||Vanilla, citrus, nuts, spice.|Dried fruit, nuts, chocolate, vanilla.|Long, with raisin, marzipan and citrus.
Proper No. Twelve||Baked apple, honey, ripe berries.|Vanilla, honey, toasted wood.|Warm, with creamy toffee.
Glen Moray 12||Orchard fruit, vanilla, light honey, flowers.|Malt, honey, lemon zest, baked apple.|Medium, with vanilla and light oak.
"""


def merge():
    catalogue, known = wb.load('whiskies'), wb.load('details')
    by_name = {w['name']: w for w in catalogue}
    for line in NOTES.strip().split('\n'):
        name, about, nose, palate, finish = line.split('|')
        w = by_name[name]
        old = known.get(w['key'], {})
        assert old.get('by') == 'hand' or not old.get('nose'), name
        known[w['key']] = {**old, 'about': about or old['about'], 'nose': nose, 'palate': palate, 'finish': finish, 'source': 'Potstill', 'url': '', 'by': 'hand'}
    wb.save('details', dict(sorted(known.items())))


if __name__ == '__main__':
    merge()
