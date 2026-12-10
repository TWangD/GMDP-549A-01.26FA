"""Key frames for the scroll-driven melt on the piece 2 poster.
Reads the stage graphics (project-3/img/ink-03..07.png), lines them up on one sheet, and writes a signed
distance field per stage (16-bit, packed in R and G). The page blends neighbouring fields to draw
any number of in-between frames. Also writes the tone map of the dried drawing.
Run from the repo root:  python3 tools/index-melt-frames.py"""
import json
from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage as ndi
SW,SH=1016,1524                     # sheet in px (2:3)
RX0,RX1,RY0,RY1=.36,.98,0.,.64      # region of the sheet that ever holds ink (fractions of width / height)
GW,GH=630,975                       # grid of the region
def load(k):
    a=Image.open(f'project-3/img/ink-{k}.png').split()[3].resize((SW,SH),Image.LANCZOS)
    return np.asarray(a).astype(float)/255
def bbox(m):
    ys,xs=np.where(m);return xs.min(),xs.max(),ys.min(),ys.max()
ref=load('07');rx0,rx1,ry0,ry1=bbox(ref>.16)
meta={'grid':[GW,GH],'stages':[]}
for k in ['03','04','05','06','07']:
    a=load(k);x0,x1,y0,y1=bbox(a>.16)
    s=1.0
    if k=='06': s=(ry1-ry0)/(y1-y0)          # this photo was framed wider: match the dried drawing's height
    # anchor: the left and bottom edge of the base puddle, which never moves
    im=Image.fromarray((a*255).astype('uint8'))
    # output(x,y) <- input((x-rx0)/s+x0, (y-ry1)/s+y1)
    im=im.transform((SW,SH),Image.AFFINE,(1/s,0,x0-rx0/s,0,1/s,y1-ry1/s),Image.BICUBIC)
    c=im.crop((int(RX0*SW),int(RY0*SH),int(RX1*SW),int(RY1*SH)))
    if k=='07':                             # black ink whose alpha is the dried drawing's tone
        t=c.resize((GW*2,GH*2),Image.LANCZOS).filter(ImageFilter.GaussianBlur(.6));z=Image.new('L',t.size,0)
        Image.merge('RGBA',(z,z,z,t)).save('project-3/melt/tone-07.png',optimize=True)
    g=np.asarray(c.resize((GW,GH),Image.LANCZOS)).astype(float)/255
    m=g>.16
    sdf=ndi.distance_transform_edt(~m)-ndi.distance_transform_edt(m)
    sdf=ndi.gaussian_filter(sdf,1.8)
    v=np.clip(sdf*64+32768,0,65535).astype(np.uint16)
    rgb=np.zeros((GH,GW,3),'uint8');rgb[...,0]=v>>8;rgb[...,1]=v&255
    Image.fromarray(rgb).save(f'project-3/melt/sdf-{k}.png',optimize=True)
    ys,xs=np.where(m);meta['stages'].append({'k':k,'cx':round(float(xs.mean()),1),'cy':round(float(ys.mean()),1),'r':round(float(np.sqrt(m.sum()/np.pi)),1)})
    print(k,'scale',round(s,3),bbox(m))
json.dump(meta,open('project-3/melt/meta.json','w'))
print(meta)
