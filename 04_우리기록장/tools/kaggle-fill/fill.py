# Kaggle 무료 GPU에서 도는 사람 옷 인페인팅(허깅페이스 Space 대신, 10-27). 직접 실행하지 말고 tools/kaggle-fill.sh로
# 입력 데이터셋: human_base2.png, mask_*.png, jobs.json([{mask, prompt, out}]), hf_token
# 설정은 fill-inpaint.py(허깅페이스 Space)와 같게: seed 42, guidance 30, 28단계, 1024x1536
import subprocess, sys, json, os, glob, time
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '-U', 'diffusers', 'bitsandbytes', 'accelerate', 'transformers', 'sentencepiece'], check=True)
import torch
from PIL import Image
from diffusers import FluxFillPipeline, FluxTransformer2DModel, AutoencoderKL, BitsAndBytesConfig
from transformers import T5EncoderModel, BitsAndBytesConfig as TBnb

src = os.path.dirname(glob.glob('/kaggle/input/**/jobs.json', recursive=True)[0])
tok = open(f'{src}/hf_token').read().strip()
os.environ['HF_TOKEN'] = tok  # transformers(T5)는 token= 인자를 안 넘겨 401(10-27) → 전체에 로그인
jobs = json.load(open(f'{src}/jobs.json'))
repo = 'black-forest-labs/FLUX.1-Fill-dev'
dt = torch.bfloat16
print('GPU', torch.cuda.get_device_name(0), flush=True)

# 16GB GPU에 맞게 큰 두 덩어리(그림 모델·T5 글 이해)를 4비트로 줄여 올림
# T4는 bf16에선 메모리 아끼는 어텐션을 못 써 한 번에 4GB씩 더 요구(10-27 OOM) → 그림 모델은 fp16.
# T5는 fp16에서 값이 넘쳐 깨지니 bf16으로 글만 먼저 계산해 두고 내려놓음
nf4 = lambda d: dict(load_in_4bit=True, bnb_4bit_quant_type='nf4', bnb_4bit_compute_dtype=d)
t5 = T5EncoderModel.from_pretrained(repo, subfolder='text_encoder_2', quantization_config=TBnb(**nf4(dt)), torch_dtype=dt)
txt = FluxFillPipeline.from_pretrained(repo, transformer=None, vae=None, text_encoder_2=t5, torch_dtype=dt).to('cuda')
emb = {}
with torch.no_grad():
    for j in jobs:
        pe, pp, _ = txt.encode_prompt(prompt=j['prompt'], prompt_2=None, max_sequence_length=512)
        emb[j['out']] = (pe.to(torch.float16), pp.to(torch.float16))
del txt, t5; import gc; gc.collect(); torch.cuda.empty_cache()
# fp16 그림 모델로 돌렸더니 새까만 그림(NaN, 10-27) → VAE는 fp32로 따로 두고(넘침 잦은 곳), 결과는 latent로 받아 NaN 검사.
# 그림 모델이 NaN을 내면 bf16으로 다시 올리고, T4가 bf16 어텐션을 한 번에 못 해(OOM) 머리 2개씩 나눠 계산
from types import SimpleNamespace
import torch.nn.functional as F
vae = AutoencoderKL.from_pretrained(repo, subfolder='vae', torch_dtype=torch.float32).to('cuda')
enc0 = vae.encode
vae.encode = lambda x, *a, **k: SimpleNamespace(latents=enc0(x.float()).latent_dist.mode().to(x.dtype))
_sdpa = F.scaled_dot_product_attention
def sdpa_chunk(query, key, value, *a, **kw):  # diffusers가 query=… 이름으로 넘김(10-27 TypeError)
    if query.dtype != torch.bfloat16 or query.dim() != 4: return _sdpa(query, key, value, *a, **kw)
    return torch.cat([_sdpa(query[:, i:i + 2], key[:, i:i + 2], value[:, i:i + 2], *a, **kw) for i in range(0, query.shape[1], 2)], 1)

def load(d):
    tr = FluxTransformer2DModel.from_pretrained(repo, subfolder='transformer', quantization_config=BitsAndBytesConfig(**nf4(d)), torch_dtype=d)
    return FluxFillPipeline.from_pretrained(repo, transformer=tr, vae=vae, text_encoder=None, text_encoder_2=None, tokenizer=None, tokenizer_2=None, torch_dtype=d).to('cuda')

def decode(pipe, lat):
    lat = pipe._unpack_latents(lat, 1536, 1024, pipe.vae_scale_factor).float()
    lat = lat / vae.config.scaling_factor + vae.config.shift_factor
    with torch.no_grad():
        try: im = vae.decode(lat, return_dict=False)[0]
        except torch.OutOfMemoryError: torch.cuda.empty_cache(); vae.enable_tiling(); im = vae.decode(lat, return_dict=False)[0]
    return pipe.image_processor.postprocess(im, output_type='pil')[0]

F.scaled_dot_product_attention = sdpa_chunk  # fp16은 그림 모델이 NaN(10-27 확인) → 처음부터 bf16
fp = torch.bfloat16; pipe = load(fp)
for j in jobs:
    t = time.time()
    mask = Image.open(f"{src}/{j['mask']}").convert('L')
    base = Image.open(f"{src}/{j.get('base', 'human_base2.png')}").convert('RGB')
    for _ in range(2):
        pe, pp = (e.to(fp) for e in emb[j['out']])
        lat = pipe(prompt_embeds=pe, pooled_prompt_embeds=pp, image=base, mask_image=mask, height=1536, width=1024,
                   guidance_scale=30, num_inference_steps=28, max_sequence_length=512, output_type='latent',
                   generator=torch.Generator('cpu').manual_seed(j.get('seed', 42))).images
        bad = torch.isnan(lat).any().item() or torch.isinf(lat).any().item()
        print('LATENT', fp, 'NaN' if bad else 'ok', flush=True)
        if not bad or fp == torch.bfloat16: break
        del pipe; gc.collect(); torch.cuda.empty_cache()
        F.scaled_dot_product_attention = sdpa_chunk
        fp = torch.bfloat16; pipe = load(fp)
    img = decode(pipe, lat)
    print('PIXEL', 'mean', round(float(torch.tensor(list(img.convert('L').getdata()), dtype=torch.float).mean()), 1), flush=True)
    img.save(f"/kaggle/working/{j['out']}")
    print('OK', j['out'], f'{time.time() - t:.0f}s', flush=True)
