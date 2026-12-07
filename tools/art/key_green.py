import sys
from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage
src,dst,prev=sys.argv[1:4]
a=np.asarray(Image.open(src).convert('RGB')).astype(float)
bg=np.median(np.concatenate([a[:8,:8].reshape(-1,3),a[:8,-8:].reshape(-1,3),a[-8:,:8].reshape(-1,3),a[-8:,-8:].reshape(-1,3)]),axis=0)
d=np.sqrt(((a-bg)**2).sum(2))
lab,_=ndimage.label(d<70)
border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
bgmask=np.isin(lab,list(border))
# enclosed pockets of background colour (holes in loops, gaps between ornaments)
lab2,n2=ndimage.label(d<45)
sizes=ndimage.sum(np.ones_like(lab2),lab2,range(1,n2+1))
for i,sz in enumerate(sizes):
    if sz>25: bgmask|=(lab2==i+1)
alpha=np.clip((d-35)/(110-35),0,1)
alpha=np.where(bgmask&(d<35),0,alpha)
alpha=np.where(~ndimage.binary_dilation(bgmask,iterations=3),1,alpha)
r,g,b=a[...,0],a[...,1],a[...,2]
# anything distinctly lime (green well above red and blue) is background, wherever it is
lime=np.clip((g-r-6)/18,0,1)*np.clip((g-b-40)/30,0,1)
alpha=np.minimum(alpha,1-lime)
g2=np.where(alpha<0.999,np.minimum(g,np.maximum(r,b)*1.02),g)
o=Image.fromarray(np.dstack([r,g2,b,alpha*255]).clip(0,255).astype(np.uint8),'RGBA')
R,G,B,A=o.split(); A=A.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.6)); o=Image.merge('RGBA',(R,G,B,A))
if len(sys.argv)>4 and sys.argv[4]=='full':
    o.save(dst); print('full', o.size); sys.exit(0)
o=o.crop(o.getbbox()); s=max(o.size); sq=Image.new('RGBA',(s,s)); sq.paste(o,((s-o.width)//2,(s-o.height)//2))
sq=sq.resize((768,768),Image.LANCZOS); sq.save(dst,optimize=True)
pv=Image.new('RGBA',sq.size,(18,26,58,255)); pv.alpha_composite(sq); pv.convert('RGB').save(prev)
print('bg',bg)
