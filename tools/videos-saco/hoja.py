import sys
from PIL import Image
src, a, b, paso, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
idx = list(range(a, b, paso)); ims = []
for n in idx:
    try: ims.append(Image.open(f'{src}/{sys.argv[6] if len(sys.argv)>6 else 'c'}{n:05d}.jpg').resize((216, 384)))
    except Exception: pass
cols = 8; rows = (len(ims) + cols - 1) // cols
W = Image.new('RGB', (cols * 216, rows * 384))
from PIL import ImageDraw
for i, im in enumerate(ims):
    W.paste(im, ((i % cols) * 216, (i // cols) * 384)); ImageDraw.Draw(W).text(((i % cols) * 216 + 4, (i // cols) * 384 + 4), str(idx[i]), fill='yellow')
W.save(out)
