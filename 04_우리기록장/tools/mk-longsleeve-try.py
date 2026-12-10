import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
base=Image.open('human_base2.png').convert('RGB'); L=np.array(base.convert('L')).astype(float)
tee=Image.open('layers/top_tee.png').convert('RGBA'); ta=np.array(tee)[:,:,3]>20
H,W=L.shape
Y0,Y1=400,772
nonwhite=L<238
tor=ndi.binary_dilation(ta,iterations=2)
M=np.zeros((H,W),bool)
yy,xx=np.mgrid[0:H,0:W]
left=(xx<352)&(xx>262); right=(xx>636)&(xx<740)
sel=(yy>=Y0)&(yy<Y1)&(left|right)&nonwhite
M=sel&~((yy>425)&tor)
M=ndi.binary_closing(M,iterations=3)
M=ndi.binary_fill_holes(M)
lab,n=ndi.label(M)
sz=ndi.sum(M,lab,range(1,n+1)); keep=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>2000]); M=keep
# 위쪽(소매 아래)부터 소매통을 아래로 갈수록 팔 폭에 맞게 4px 두껍게
D=ndi.binary_dilation(M,structure=ndi.generate_binary_structure(2,1),iterations=5)
D&=(yy<Y1)&(yy>=Y0-5)&(left|right)
D&=~((yy>428)&ndi.binary_erosion(ta,iterations=1)&False)
# 몸통 쪽으로 파고들지 않게: 몸통 옷 영역은 소매가 덮지 않음(위에 tee가 올라감)
# 명암: 팔 안쪽(몸 쪽)은 어둡고 바깥은 밝게 + 원래 팔 음영 + 팔꿈치·손목 주름
dist=ndi.distance_transform_edt(D)
wid=np.where(D,1,0)
rowmax=np.zeros(H)
for y in range(H):
    for part in (left,right):
        pass
sh=np.clip((L-150)/105,0,1)
shade=ndi.gaussian_filter(1-sh,2.0)
edge_d=np.clip(1-dist/14,0,1)          # 가장자리일수록 어둡게(둥근 통 느낌)
fab=252-edge_d*26-shade*20
rng=np.random.RandomState(3)
for cx,cy in ((310,560),(690,560)):      # 팔꿈치 주름(가로 비스듬한 선 4~5개)
    for k in range(5):
        y=cy-24+k*11
        for x in range(cx-34,cx+34):
            yy_=int(y+(x-cx)*0.10+rng.randint(-1,2))
            if 0<=yy_<H and D[yy_,x]:
                fab[yy_:yy_+2,x]-=34
fab=ndi.gaussian_filter(fab,0.8)
rgb=np.stack([fab,fab,fab+2],-1)
alpha=ndi.gaussian_filter(D.astype(float),0.8)
edge=D&~ndi.binary_erosion(D,iterations=3)
edge=ndi.gaussian_filter(edge.astype(float),0.7)
line=np.array([95,95,100.])
rgb=rgb*(1-edge[...,None]*0.9)+line*edge[...,None]*0.9
# 소맷단(끝에서 위로 26px): 접힌 선 + 가는 주름
for y0,w in ((Y1-26,2),(Y1-8,1)):
    band=D&(yy>=y0)&(yy<y0+w)
    b=ndi.gaussian_filter(band.astype(float),0.6)
    rgb=rgb*(1-b[...,None]*0.7)+line*b[...,None]*0.7
cuff=D&(yy>=Y1-26)
for x in range(0,W,5):
    c=cuff&(xx==x); c=ndi.gaussian_filter(c.astype(float),0.5)
    rgb=rgb*(1-c[...,None]*0.18)
out=np.dstack([np.clip(rgb,0,255),alpha*255]).astype(np.uint8)
sl=Image.fromarray(out,'RGBA')
res=sl.copy(); res.alpha_composite(tee)   # tee 위에
res.save('layers_raw/top_longsleeve_try.png')
c=base.convert('RGBA'); c.alpha_composite(res)
c.crop((200,200,820,900)).save(r'C:/Users/drage/AppData/Local/Temp/claude/g------------/0fb807fe-6f3f-4946-9b2e-b82a893675ac/scratchpad/long1.png')
