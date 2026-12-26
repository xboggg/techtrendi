# Makes src/components/home/jobsMapPaths.ts (the homepage Jobs map).
#   python scripts/jobs-map/make_paths.py countries-50m.json src/components/home/jobsMapPaths.ts
# countries-50m.json: https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json (Natural Earth, public domain)
import json,math,re,sys
from collections import Counter
import numpy as np
T=json.load(open(sys.argv[1],encoding="utf-8")); sc,tr=T["transform"]["scale"],T["transform"]["translate"]
AF="""Algeria|Angola|Benin|Botswana|Burkina Faso|Burundi|Cameroon|Central African Rep.|Chad|Congo|Côte d'Ivoire|Dem. Rep. Congo|Djibouti|Egypt|Eq. Guinea|Eritrea|eSwatini|Ethiopia|Gabon|Gambia|Ghana|Guinea|Guinea-Bissau|Kenya|Lesotho|Liberia|Libya|Madagascar|Malawi|Mali|Mauritania|Morocco|Mozambique|Namibia|Niger|Nigeria|Rwanda|Senegal|Sierra Leone|Somalia|Somaliland|South Africa|S. Sudan|Sudan|Tanzania|Togo|Tunisia|Uganda|W. Sahara|Zambia|Zimbabwe""".split("|")
G={g["properties"]["name"]:g for g in T["objects"]["countries"]["geometries"]}
print("missing",[a for a in AF if a not in G],file=sys.stderr)
L0,P0=math.radians(17),math.radians(1)
def proj(lo,la):
    l,p=math.radians(lo)-L0,math.radians(la)
    k=math.sqrt(2/(1+math.sin(P0)*math.sin(p)+math.cos(P0)*math.cos(p)*math.cos(l)))
    return k*math.cos(p)*math.sin(l),-k*(math.cos(P0)*math.sin(p)-math.sin(P0)*math.cos(p)*math.cos(l))
def arc(i):
    x=y=0;o=[]
    for dx,dy in T["arcs"][i]: x+=dx;y+=dy;o.append(proj(x*sc[0]+tr[0],y*sc[1]+tr[1]))
    return o
def rings(n):
    g=G[n]; return [r for p in (g["arcs"] if g["type"]=="MultiPolygon" else [g["arcs"]]) for r in p[:1]]
idx=lambda a:a if a>=0 else ~a
main={n:rings(n) for n in AF}
for n in AF: main[n]=[r for r in main[n] if max(q[1] for a in r for q in arc(idx(a)))<0.62]  # Prince Edward Islands are 1,900 km south
raw={idx(a):arc(idx(a)) for n in AF for r in main[n] for a in r}
pts=[p for v in raw.values() for p in v if p[0]>-0.62]
x0,x1=min(p[0] for p in pts),max(p[0] for p in pts); y0,y1=min(p[1] for p in pts),max(p[1] for p in pts)
S=672/(y1-y0); ox,oy=14-x0*S,14-y0*S
print("width",(x1-x0)*S,file=sys.stderr)
raw={k:[(x*S+ox,y*S+oy) for x,y in v] for k,v in raw.items()}
def dp(p,t):
    if len(p)<3: return p
    a,b=p[0],p[-1]; L=math.hypot(b[0]-a[0],b[1]-a[1]); m=0;mi=0
    for i in range(1,len(p)-1):
        q=p[i]; d=abs((b[0]-a[0])*(a[1]-q[1])-(a[0]-q[0])*(b[1]-a[1]))/L if L>1e-9 else math.hypot(q[0]-a[0],q[1]-a[1])
        if d>m: m,mi=d,i
    return [a,b] if m<t else dp(p[:mi+1],t)[:-1]+dp(p[mi:],t)
key={idx(a) for n in("Ghana","Nigeria") for r in main[n] for a in r}
sim={k:dp(v,0.25 if k in key else 0.75) for k,v in raw.items()}
def stitch(r,s=sim):
    o=[]
    for a in r:
        q=s[idx(a)]; q=q if a>=0 else q[::-1]; o+=q if not o else q[1:]
    return o
def area(p): return abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1])))/2
def d(p,close=False):
    q=[(round(x,1),round(y,1)) for x,y in p]; o=f"M{q[0][0]:g} {q[0][1]:g}l"; seg=[]
    for a,b in zip(q,q[1:]):
        if a!=b: seg.append(f"{round(b[0]-a[0],1):g} {round(b[1]-a[1],1):g}")
    return o+re.sub(r"(?<!\d)0\.","."," ".join(seg)).replace(" -","-")+("z" if close else "")
keep=[(n,r) for n in AF for r in main[n] if area(stitch(r,raw))>6]
cnt=Counter(idx(a) for n,r in keep for a in r)
drop={idx(a) for r in main["Somaliland"] for a in r}&{idx(a) for r in main["Somalia"] for a in r}
les={idx(a) for r in main["Lesotho"] for a in r}  # wholly inside South Africa: a border, not a coast
inner=[k for k in cnt if (cnt[k]==2 or k in les) and k not in drop]; outer=[k for k in cnt if cnt[k]==1 and k not in les]
def chain(ks,s):  # join outline arcs into closed rings
    left=[s[k] for k in ks]; out=[]
    R=lambda p:(round(p[0],3),round(p[1],3))
    while left:
        c=left.pop()
        while R(c[0])!=R(c[-1]):
            for i,q in enumerate(left):
                if R(q[0])==R(c[-1]): c=c+q[1:];left.pop(i);break
                if R(q[-1])==R(c[-1]): c=c+q[::-1][1:];left.pop(i);break
            else: print("OPEN",len(c),file=sys.stderr);break
        out.append(c)
    return out
coast=chain(outer,sim); print("rings",len(coast),file=sys.stderr)
def country(n):
    r=max((stitch(r) for m,r in keep if m==n),key=area); q=np.array(r); a=np.roll(q,-1,0); cr=q[:,0]*a[:,1]-a[:,0]*q[:,1]
    c=((q+a)*cr[:,None]).sum(0)/(3*cr.sum()); return d(r[:-1],True),c.round(1).tolist()
gh,gc=country("Ghana"); ng,nc=country("Nigeria")
# decorative contour lines (NOT real terrain)
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
X,Y=np.meshgrid(np.linspace(0,680,170),np.linspace(0,700,175)); rs=np.random.RandomState(7); Z=0*X
for _ in range(16):
    cx,cy,w=rs.uniform(40,640),rs.uniform(20,680),rs.uniform(60,130); Z+=rs.choice([-1,1])*np.exp(-((X-cx)**2+(Y-cy)**2)/(2*w*w))
from matplotlib.path import Path
cs=plt.contour(X,Y,Z,levels=11); big=Path(max(coast,key=area)); wav=[]
for segs in cs.allsegs:
    for s in segs:
        run=[]
        for p,i in zip(s,big.contains_points(s)):
            if i: run.append(tuple(p))
            elif run: wav.append(run);run=[]
        if run: wav.append(run)
wav=[dp(w,.5) for w in wav if len(w)>14]
o={"AFRICA":"".join(d(r[:-1],True) for r in coast),"BORDERS":"".join(d(sim[k]) for k in inner),"CONTOURS":"".join(d(w) for w in wav),"GHANA":gh,"NIGERIA":ng}
print({k:len(v) for k,v in o.items()},"GH",gc,"NG",nc,file=sys.stderr)
h="""// Africa for the homepage Jobs map. GENERATED, do not edit by hand.
// Borders: Natural Earth 1:50m (public domain), taken from world-atlas 2.0.2, drawn in an equal-area
// projection and simplified. Units: the 900 x 700 viewBox of JobsMap.tsx.
// CONTOURS are decoration only; they are not real hills or heights.
"""
open(sys.argv[2],"w",encoding="utf-8",newline="\n").write(h+"".join(f'export const {k} =\n  "{v}";\n' for k,v in o.items())+f"export const CENTRE = {{ GH: [{gc[0]}, {gc[1]}], NG: [{nc[0]}, {nc[1]}] }} as const;\n")
