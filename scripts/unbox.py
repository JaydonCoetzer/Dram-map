"""Take the box out of Decanter Liquor's photos, so that only the bottle is left.

The bottle stands in front of its box, with one side of it against the plain white page. That side gives the outline,
and the other side is its mirror image. Run it after `decanter.py photos`:

    python3 scripts/unbox.py
"""
import io, json, os, sys, urllib.parse, urllib.request
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = f'{HERE}/src/assets/bottles'
SAVED = f'{HERE}/.cache/unbox'
# The side of the bottle that is clear of the box.
SIDE = dict.fromkeys("""
    aberlour10forest aberlour10oldparticular aberlourtriplecask akashiwhiteoak ardbegauriverdes arran10barleybatch001 arran10privatecask
    arranamaronefinish arranmachriemoor auchentoshan21oldparticular ballantines15glenburgie ballantines15miltonduff ballantines17 ballantines21
    balvenie12goldencask balvenie12homemaltedbarley balvenie14caribbeancaskvictongaiedition balvenie14curiouscasks balvenie15madeiracask
    balvenie18curiouscasks balvenie40 balvenie50 benriach10curiositas benriach21 benriachbirniemoss benromach12contrastshighenzyme
    benromach9contrastsunpeated blairathol23 bowmore17whitesands bruichladdichblackart bunnahabhainancladach bunnahabhaincruachmhona
    caolila8oldparticular caoliladistillersedition cardhu11 cardhu12200thanniversary cardhu15 cardhu18 cardhuamberrock cardhugoldreserve chivasregal25
    compassboxcanvas compassboxexperimentalgrain compassboxflamingheart cragganmoredistillersedition dalmorequartet dalmorequintet dalmoretrio
    dalwhinniedistillersedition deanston60thanniversary dimplegoldenselection fettercairn16 glenallachie10caskstrengthbatch10
    glenallachie10caskstrengthbatch9 glenallachie11palocortadofinish glenbrynthsinglemalt glendronach14olorosocaskstrength2011 glenelgin12 glenelgin18
    glenfarclas8 glenfiddich12rumcask glenfiddich19bourboncask glenfiddich19redwinecask glenfiddich30 glenfiddich50 glenfiddichfireandcane
    glenfiddichmaltmasteredition glenfiddichperpetualcollectionvat1 glenfiddichperpetualcollectionvat2 glenfiddichperpetualcollectionvat3
    glenfiddichperpetualcollectionvat4 glenfiddichsnowphoenix glenglassaughtorfa glengrant16 glengrant18 glenkinchie24 glenkinchiedistillersedition
    glenlivet13 glenlivetgroundbreaker glenmorangie16tribute glenmorangiegrandvintage1995 glenmorangiegrandvintage1997 glenmorangietayne glenmoray12
    glenrothesmansereserve goalongvigorous greenspotleovillebarton hakushudistillersreserve highlandpark10 highlandparkharald inchgower27
    invergordon21oldparticular jackdanielslegacyedition3 jackdanielswhiterabbitsaloon johnniewalkerblacklabelsherryfinish
    johnniewalkerbluelabelcitiesofthefutureberlin johnniewalkerbluelabelcitiesofthefuturelondon johnniewalkerbluelabelcitiesofthefuturemars
    johnniewalkerbluelabelcitiesofthefuturesydney johnniewalkerespressoroast johnniewalkerislandgreen johnniewalkerxr21 jurasound
    kavalan15thanniversarybourboncask kavalan15thanniversaryolorosocask kavalansherryoak kavalansolistbourboncask kurarumcask lagavulin122020release
    lagavulin122022release lagavulin122023release lagavulin8 laphroaig15 laphroaig1815legacyedition laphroaig231991 laphroaig25
    ledaigsinclairseriesriojafinish linkwood12 macallan10fineoak macallan12sherryoak macallan12triplecask macallan18colourcollection
    macallan1997fineandrare macallan77redcollection macallanarchivalseriesfolio7 macallanarchivalseriesfolio8 macallanartistheflower
    macallanboutiquecollection2020 macallanconceptnumber3 macallanenigma macallangolddoublecask macallanharmonyfreshcoconut
    macallanharmonyjinglapsangtea macallanharmonytoastedcoconut macallanhomecollectionriverspey macallanrarecask2022 macallanruby macallansienna
    macallanspeymalt2006gordonmacphail macallantalesofthemacallanvolume2 macallanterra macnairslumreek12 macphailsspeyside12 marskasei mortlach14
    nikka12 nikkacoffeymalt nikkasession nikkataketsurupuremaltolderlabel oban112023release oban21 oldpulteney10 oldpulteney16 pauljohnbold
    pauljohnbrilliance pauljohnedited portcharlotte singleton17 singleton18 singletonmastersart talisker14 talisker25 taliskerdarkstorm taliskerskye
    teeling12explorersedition waterfordballymorgan wdoconnellbillphil yamazaki18
""".split(), 'R') | dict.fromkeys("""
    aberlour12nonchillfiltered aberlour13 aberlourwhiteoak akashitakumi ardbeg19traighbhan ardbegblaaack auchentoshanbloodoak balvenie16triplecask
    balveniecreationofaclassic benriach12tawnyportcask benriach20gajabarolo1988 benromach10caskstrengthbatch2 benromachwoodfinish bowmore18astonmartin
    bunnahabhainstiuireadair cardhu14 chivasregal13irishcask chivasregal18japaneseoak dalmore21 dalmore30 dalmorekingalexanderiii dalmoreportwood
    fettercairn17 glenallachie8 glendronach10forgue glenfarclaschristmasedition2010 glenfiddichipaexperiment glenfiddichprojectxx
    glenmorangiecadbolllegends glenmorangiegrandvintage1998 hibiki40 jackdanielsmclarenedition2026 johnniewalkerblacklabeltriplecask juraloch
    kilchomansanaig kurayoshi12 kurayoshi18 laphroaig10sherryoak laphroaigfouroak laphroaigpxcask macallanarchivalseriesfolio5
    macallanarchivalseriesfolio6 macallaneditionno4 macallaneditionno6 macallanharmonysmootharabica royalbrackla24exceptionalcask togouchi15
    tweeddalegrainoftruth yamazakura
""".split(), 'L')
# The middle of the bottle across the photo, where it can't be found from the cap.
MIDDLE = {'arranamaronefinish': 0.611, 'balvenie50': 0.648, 'chivasregal13irishcask': 0.367, 'chivasregal25': 0.704, 'glenfarclas8': 0.622, 'glenfiddich19bourboncask': 0.722, 'glenrothesmansereserve': 0.763, 'hakushudistillersreserve': 0.648, 'highlandpark10': 0.748, 'invergordon21oldparticular': 0.581, 'johnniewalkerespressoroast': 0.496, 'kurarumcask': 0.678, 'macallan12sherryoak': 0.64, 'macallantalesofthemacallanvolume2': 0.811, 'mortlach14': 0.67, 'nikkacoffeymalt': 0.496, 'pauljohnbold': 0.593, 'togouchi15': 0.326, 'wdoconnellbillphil': 0.5, 'pauljohnedited': 0.6}
# What counts as the page, for photos on a grey one.
PALE = {'highlandpark10': 190, 'invergordon21oldparticular': 195, 'johnniewalkerespressoroast': 190, 'kurarumcask': 190, 'togouchi15': 200, 'wdoconnellbillphil': 190}


def picture(k, url):
    path = f'{SAVED}/{k}'
    if not os.path.exists(path):
        ask = urllib.request.Request(urllib.parse.quote(url, safe=':/%'), headers={'User-Agent': 'whisky-list-refresh (automated script)'})
        with urllib.request.urlopen(ask, timeout=30) as r:
            open(path, 'wb').write(r.read())
    src = Image.open(path).convert('RGBA')
    return Image.alpha_composite(Image.new('RGBA', src.size, 'white'), src).convert('RGB')


def one(job):
    k, im = job[0], picture(*job)
    if max(im.size) < 1000:im=im.resize([round(v*1000/max(im.size)) for v in im.size],Image.LANCZOS)
    if max(im.size)>1800:im.thumbnail((1800,1800),Image.LANCZOS)
    if SIDE[k]=='R':im=im.transpose(Image.FLIP_LEFT_RIGHT)          # the bottle always on the left from here
    a=np.asarray(im).astype(float);g=a.min(2);solid=nd.binary_closing(np.pad(g<PALE.get(k, 240),6),iterations=3)[6:-6,6:-6];lab,n=nd.label(solid)
    sz=nd.sum(solid,lab,range(1,n+1));solid=np.isin(lab,[j+1 for j in range(n) if sz[j]>.02*sz.max()])
    ys,xs=np.where(solid);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    a,g,solid=a[y0:y1,x0:x1],g[y0:y1,x0:x1],solid[y0:y1,x0:x1];H,W=solid.shape
    top=np.where(solid.any(0),solid.argmax(0),H);h=nd.median_filter((H-top).astype(float),max(3,W//200))
    win=max(6,W//25);c=None
    for x in range(W-win):
        if h[x]>.45*H and h[x]>=h[x:x+win].max()*.992 and h[x]>=h[:x+1].max()*.98:
            e=x
            while e<W-1 and abs(h[e]-h[x])<.012*H:e+=1
            l=x
            while l>0 and h[l-1]>h[x]*.8:l-=1
            c=l,e,int(H-h[x:min(e,x+win*4)+1].max());break
    if k in MIDDLE:
        m=(MIDDLE[k] if SIDE[k]=='L' else 1-MIDDLE[k])*im.width-x0;q=int(m);l=0;e=0
        t=int(np.median([H-h[z] for z in range(q-3,q+4)]))
    elif not c:return k,'no cap'
    else:l,e,t=c
    hb=H-t
    # Middle: where the neck and shoulders best mirror themselves.
    rows=np.arange(t+int(.02*hb),t+int(.4*hb));sm=nd.gaussian_filter(a,(1.5,1.5,0));edge=np.array([np.argmax(solid[r]) if solid[r].any() else W for r in range(H)])
    best=None
    for cx2 in (range(int(2*m-.04*hb),int(2*m+.04*hb)) if k in MIDDLE else range(2*l+int(.05*hb),2*l+int(.2*hb))):                  # twice the middle, so half pixels count
        d=[];
        for f in (.25,.6,.95,1.0):
            for r in rows[::4]:
                w=(cx2/2-edge[r])*f
                if w<4:continue
                L,Rr=int(cx2/2-w+ (2 if f==1 else 0)),int(cx2-(cx2/2-w)-(2 if f==1 else 0))
                if Rr>=W or L<0:continue
                d.append(np.abs(sm[r,L]-sm[r,Rr]).mean())
        if len(d)>40:
            v=np.mean(np.minimum(d,90))
            if best is None or v<best[0]:best=(v,cx2/2)
    if not best:return k,'no mirror'
    cx=best[1]
    half=np.maximum(cx-edge,0).astype(float);half[:t]=0
    half=nd.median_filter(half,9)
    # A pale label on the white page leaves notches in the outline: close them.
    plain = half.copy()
    n=int(.16*hb);cl=nd.grey_closing(np.pad(half,n,mode='edge'),size=n)[n:-n];low=np.arange(H)>t+.35*hb;half=np.where(low&(half<cl*.97),cl,half);half[:t]=0
    n2=max(2,int(.055*hb));c2=nd.grey_closing(np.pad(half,n2,mode='edge'),size=n2)[n2:-n2];half=np.where((np.arange(H)>t+.05*hb)&(half<c2*.9),c2,half)
    n3=int(.12*hb);c3=nd.grey_closing(np.pad(half,n3,mode='edge'),size=n3)[n3:-n3];half=np.where((np.arange(H)>t+.04*hb)&(half<c3*.45),c3,half)
    # The reflection under the bottle: pale all the way across.
    end=H
    for r in range(H-1,int(t+.86*hb),-1):
        L,Rr=int(cx-half[r]*.8),int(cx+half[r]*.8)
        if Rr-L>4 and (g[r,max(0,L):Rr]<185).mean()>.45:end=min(H,r+3);break
    half[end:]=0
    X=np.arange(W)[None,:];d=half[:,None]-np.abs(X-cx)
    al=np.clip((d-.2)/1.6,0,1)
    # White page left showing between the neck and the box, on the side that was mirrored.
    white, gone = a.min(2) > 232, np.zeros((H, W), bool)
    for r in range(t, int(t + .4 * hb)):
        if half[r] > plain[r] or half[r] < 4:
            continue
        x = int(cx + half[r])
        while x > cx + half[r] * .5 and (x >= W or white[r, x]):
            x -= 1
        gone[r, x + 1:] = x < int(cx + half[r]) - 1
    al = np.where(gone, 0, al)
    if k == 'macallantalesofthemacallanvolume2':     # a line of the box's edge above the stopper
        al[:t + int(.24 * hb)] = 0
    out=np.dstack([a,al*255]).astype('uint8');yy,xx=np.where(al>.5)
    o=Image.fromarray(out,'RGBA').crop((xx.min(),yy.min(),xx.max()+1,yy.max()+1))
    ratio=o.width/o.height
    if SIDE[k]=='R':o=o.transpose(Image.FLIP_LEFT_RIGHT)
    o.resize((max(1,round(o.width*640/o.height)),640),Image.LANCZOS).save(f'{OUT}/{k}.webp',quality=82,method=4)
    return k, ratio


# Photos of a bottle by itself that also show its reflection in the table.
REFLECTED = """
    brothersbondrye coachbuilt eaglerare10 eagleraresinglebarrel fourrosessinglebarrel fourrosessmallbatch gelstons25 hydeno6specialreserve
    jackdanielsbottledinbond johnniewalkerexplorersgoldroute kaiyomizunara kakubin timorousbeastielimitededition
""".split()


def stand(k):
    """Cut the reflection off, where the picture turns pale all the way across."""
    path = f'{OUT}/{k}.webp'
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im).astype(int)
    solid = a[..., 3] > 128
    dark = solid & (a[..., :3].min(2) < 150)
    share = nd.uniform_filter1d(dark.sum(1) / np.maximum(solid.sum(1), 1), 5)
    for r in range(im.height - 1, int(im.height * .8), -1):
        if share[r] > .5:
            break
    if r < im.height - 6:
        im = im.crop((0, 0, im.width, r + 4))
        im.resize((round(im.width * 640 / im.height), 640), Image.LANCZOS).save(path, quality=82, method=4)


if __name__ == '__main__':
    os.makedirs(SAVED, exist_ok=True)
    urls = json.load(open(f'{HERE}/.cache/decanter-photos.json'))
    jobs = [(k, urls[k]) for k in sys.argv[1:] or SIDE if k in urls]
    with ProcessPoolExecutor(4) as pool:
        print(len(jobs), 'bottles;', [r for r in pool.map(one, jobs) if isinstance(r[1], str) or r[1] > .55])
    if not sys.argv[1:]:
        for k in REFLECTED:
            stand(k)
