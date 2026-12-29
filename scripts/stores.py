"""Mark which walk-in liquor stores list each bottle.

    python3 scripts/stores.py

Nothing is read from the stores' sites: Makro blocks automated visits, the terms of Pick n Pay, Liquor City and
Guzzle (TOPS) do not allow collecting, and TOPS has no price list. The names below were found through public web
search results in December 2026 and typed in by hand. The prices there disagreed, so they are left out. Checkers has
its own list in checkers.py.
"""
import whiskybrother as wb

STORES = {
    'Pick n Pay': """
Glenlivet 12 | Glenlivet 15 | Glenlivet 18 | Glenfiddich 12 | Glenfiddich 15 | Glenfiddich 18 | Macallan 12 Double Cask | Glenmorangie 12
Singleton 12 | Lagavulin 16 | Laphroaig 10 | Laphroaig Oak Select | Ardbeg 10 | Talisker 10 | Bowmore 12 | Smokehead | Dalmore 12
Balvenie 12 DoubleWood | Aberlour 12 | Auchentoshan American Oak | Tamnavulin Double Cask | Tamnavulin Sherry Cask | Glen Grant
Loch Lomond Original | Monkey Shoulder | Johnnie Walker Red Label | Johnnie Walker Black Label | Johnnie Walker Double Black
Johnnie Walker Gold Label Reserve | Johnnie Walker Green Label | Johnnie Walker Blue Label | Johnnie Walker Blonde | Johnnie Walker 18
Bell's | J&B Rare | Famous Grouse | Grant's Triple Wood | Vat 69 | Black & White | Ballantine's Finest | Chivas Regal 12
Scottish Leader Original | Jameson | Jameson Select Reserve | Tullamore D.E.W. | Tullamore DEW Rum Cask | Bushmills Original
Proper No. Twelve | Redbreast 12 | Jack Daniel's | Gentleman Jack | Jack Daniel's Single Barrel | Jack Daniel's Tennessee Honey
Jack Daniel's Tennessee Apple | Jack Daniel's Tennessee Fire | Jim Beam | Maker's Mark | Buffalo Trace | Bulleit Bourbon
Woodford Reserve | Three Ships Select | Three Ships 5 | Three Ships Bourbon Cask | Three Ships Virgin Oak Cask | Bain's Cape Mountain | Harrier | Firstwatch
Suntory Toki | Southern Comfort | Drambuie
""",
    'TOPS at SPAR': """
Monkey Shoulder | Glenfiddich 12 | Glenlivet 12 | Glenlivet Founders Reserve | Singleton 12 | Balvenie 12 DoubleWood
Johnnie Walker Red Label | Johnnie Walker Black Label | Johnnie Walker Double Black | Johnnie Walker Gold Label Reserve
Bell's | Bell's Special Reserve | Chivas Regal 12 | Vat 69 | Famous Grouse | Ballantine's Finest | Jameson | Jameson Select Reserve
Jack Daniel's | Buffalo Trace | Woodford Reserve | Three Ships Select | Three Ships 5 | Three Ships Bourbon Cask
Bain's Cape Mountain | Harrier | Firstwatch
""",
    'Liquor City': """
Glenfiddich 12 | Glenfiddich 15 | Glenlivet 12 | Glenlivet Founders Reserve | Glenmorangie 10 Original | Glen Moray 12 | Singleton 12
Monkey Shoulder | J&B Rare | Ballantine's Finest | Johnnie Walker Red Label | Johnnie Walker Black Label | Johnnie Walker Double Black
Chivas Regal 12 | Vat 69 | Black & White | Grant's Triple Wood | Jameson | Jameson Select Reserve | Tullamore D.E.W. | Bushmills Original
Paddy | Redbreast 12 | Redbreast 15 | Jack Daniel's | Jack Daniel's Tennessee Honey | Jim Beam | Three Ships Select | Three Ships 5
Bain's Cape Mountain | Harrier | Firstwatch
""",
    'Ultra Liquors': """
Glenfiddich 12 | Glenfiddich 15 | Glenlivet 12 | Glenlivet 15 | Glenlivet 18 | Glenmorangie 18 | Singleton 12 | Singleton 15
Balvenie 12 DoubleWood | Balvenie 14 Caribbean Cask | Ardbeg 10 | Ardbeg Wee Beastie 5 | Bowmore 12 | Monkey Shoulder
Johnnie Walker Red Label | Johnnie Walker Black Label | Johnnie Walker Blue Label | Bell's | Famous Grouse | Ballantine's Finest
Grant's Triple Wood | Black & White | Vat 69 | J&B Rare | Chivas Regal 12 | Jameson | Jameson Select Reserve | Kilbeggan
Tullamore D.E.W. | Tullamore DEW 12 | Bushmills Original | Bushmills Black Bush | Jack Daniel's | Jack Daniel's Tennessee Honey
Jack Daniel's Tennessee Fire | Jim Beam | Maker's Mark | Bain's Cape Mountain | Three Ships Select | Harrier | Firstwatch
Southern Comfort | Southern Comfort Lime
""",
    'Makro': """
Glenfiddich 12 | Glenfiddich 15 | Glenlivet 12 | Glenlivet 25 | Glenmorangie 12 | GlenDronach 12 | Glenbrynth Single Malt | Dalwhinnie 15
Balvenie 12 DoubleWood | Laphroaig 10 | Lagavulin 16 | Monkey Shoulder | Johnnie Walker Red Label | Johnnie Walker Black Label
Johnnie Walker 18 | Vat 69 | Chivas Regal 12 | Chivas Regal 18 | Famous Grouse | J&B Rare | Bell's | Black & White | Jameson
Tullamore D.E.W. | Bushmills Original | Jack Daniel's | Jim Beam | Maker's Mark | Woodford Reserve | Woodford Reserve Rye
Three Ships Select | Three Ships 5 | Three Ships Bourbon Cask | Bain's Cape Mountain
""",
}


def merge():
    catalogue = wb.load('whiskies')
    by_name = {w['name']: w for w in catalogue}
    for w in catalogue:
        w.pop('stores', None)
    for store, names in STORES.items():
        for name in dict.fromkeys(n.strip() for line in names.strip().split('\n') for n in line.split('|')):
            by_name[name].setdefault('stores', []).append(store)
    wb.save('whiskies', catalogue)
    for store in STORES:
        print(store, sum(store in w.get('stores', ()) for w in catalogue))


if __name__ == '__main__':
    merge()
