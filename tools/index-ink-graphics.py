import sys
from PIL import Image, ImageFilter, ImageChops
import numpy as np
src=Image.open('/mnt/project-files/index-project/source/part-a-photo-sequence-screenshot.png').convert('RGB')
out=sys.argv[1]
boxes={'02':(420,96,705,477),'03':(718,96,1003,477),'04':(122,489,409,873),'05':(420,489,705,870),'06':(718,492,1003,873),'07':(1016,96,1586,873)}
S=4
for k,b in boxes.items():
    c=src.crop(b); a=np.asarray(c).astype(float)
    lum=a.mean(2); sat=a.max(2)-a.min(2)
    paper=(lum>150)&(sat<40)
    # paper bbox from rows/cols mostly paper
    cols=np.where(paper.mean(0)>.3)[0]; rows=np.where(paper.mean(1)>.3)[0]
    x0,x1,y0,y1=cols[0]+3,cols[-1]-2,rows[0]+3,rows[-1]-2
    c=c.crop((x0,y0,x1,y1)); a=np.asarray(c).astype(float)
    lum=a.mean(2); sat=a.max(2)-a.min(2)
    # remove wood/towel leaking at edges: floodless approach, ink must be dark or coloured
    dark=np.clip((165-lum)/95,0,1); col=np.clip((sat-22)/50,0,1)*np.clip((240-lum)/120,0,1)
    al=np.maximum(dark,col)
    # kill border band (paper edges / floor)
    m=6; al[:m,:]=0;al[-m:,:]=0;al[:,:m]=0;al[:,-m:]=0
    A=Image.fromarray((al*255).astype('uint8')).resize((c.width*S,c.height*S),Image.BICUBIC).filter(ImageFilter.GaussianBlur(S*.7))
    # keep only the largest blob region: threshold mask dilated
    mask=A.point(lambda v:255 if v>40 else 0)
    from PIL import ImageDraw
    if np.asarray(mask).max()>0:
        sm=A.filter(ImageFilter.GaussianBlur(S*6)); idx=np.unravel_index(np.argmax(np.asarray(sm)),an_shape:=np.asarray(sm).shape)
        ff=mask.copy(); ImageDraw.floodfill(ff,(int(idx[1]),int(idx[0])),128)
        big=ff.point(lambda v:255 if v==128 else 0).filter(ImageFilter.MaxFilter(9))
    else: big=mask
    an=np.asarray(A).astype(float)/255*(np.asarray(big)>0)
    tone=np.clip(an*1.15,0,1)**.8
    # contour lines at several levels
    line=np.zeros_like(an)
    for lv,w in ((.16,1.0),(.45,.55),(.75,.4)):
        mk=Image.fromarray(((an>lv)*255).astype('uint8'))
        edge=ImageChops.difference(mk.filter(ImageFilter.MaxFilter(3)),mk.filter(ImageFilter.MinFilter(3))).filter(ImageFilter.GaussianBlur(.6))
        line=np.maximum(line,np.asarray(edge).astype(float)/255*w)
    alpha=np.clip(np.maximum(tone*.92,line),0,1)
    rgba=np.zeros(an.shape+(4,),'uint8'); rgba[...,3]=(alpha*255).astype('uint8')
    Image.fromarray(rgba).save(f'{out}/ink-{k}.png',optimize=True)
    print(k,c.size,rgba.shape,round(float((an>.16).mean()),4))
