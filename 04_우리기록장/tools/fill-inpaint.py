import sys,shutil,os
from PIL import Image
import numpy as np
from gradio_client import Client, handle_file
tok=open(os.path.expanduser('~/.cache/huggingface/token')).read().strip()
img,mask,prompt,out=sys.argv[1:5]
m=np.array(Image.open(mask).convert('L'))>127
lay=np.zeros(m.shape+(4,),np.uint8); lay[m]=[255,255,255,255]
Image.fromarray(lay,'RGBA').save('_layer.png')
c=Client("black-forest-labs/FLUX.1-Fill-dev",token=tok,verbose=False)
r=c.predict(edit_images={"background":handle_file(img),"layers":[handle_file('_layer.png')],"composite":None},
            prompt=prompt,seed=42,randomize_seed=False,width=1024,height=1536,guidance_scale=30,num_inference_steps=28,api_name="/infer")
p=r[0] if isinstance(r,(list,tuple)) else r
shutil.copy(p,out); print('ok',Image.open(out).size)
