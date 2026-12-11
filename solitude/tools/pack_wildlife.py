import json, glob, os, sys
from PIL import Image
A='/tmp/claude-0/s/668462224526/scratchpad/gen2/anim'
OUT='/home/user/mcp/solitude/assets'
def frames(d):
    fs=sorted(glob.glob(f'{A}/{d}/animations/*/unknown/frame_*.png'))
    return [Image.open(f).convert('RGBA') for f in fs[1:]]  # frame_000 = start pose duplicate
def base(d): return Image.open(f'{A}/{d}/rotations/unknown.png').convert('RGBA')
SETS={
 'wl_rat':[('idle',[base('rat')]),('run',frames('rat'))],
 'wl_pigeon':[('idle',[base('pigeon')]),('peck',frames('pigeon')),('fly',frames('pigfly'))],
 'wl_cat':[('sit',frames('catsit')),('walk',frames('cat'))],
 'wl_crow':[('fly',frames('crow'))],
}
prev=[]
for name,anims in SETS.items():
    cw=max(i.width for _,fs in anims for i in fs); ch=max(i.height for _,fs in anims for i in fs)
    allf=[i for _,fs in anims for i in fs]
    sheet=Image.new('RGBA',(cw*len(allf),ch)); meta={'cell':[cw,ch],'anims':{}}; k=0
    bottom=0
    for an,fs in anims:
        meta['anims'][an]=list(range(k,k+len(fs)))
        for i in fs:
            sheet.paste(i,(k*cw,0)); k+=1
            bb=i.getbbox()
            if bb and an!='fly': bottom=max(bottom,bb[3])
    meta['foot']=[cw//2, bottom or ch-2]
    sheet.save(f'{OUT}/{name}.png'); json.dump(meta,open(f'{OUT}/{name}.json','w'))
    print(name,sheet.size,meta)
    prev.append(sheet)
W=max(s.width for s in prev)*3; H=sum(s.height*3+4 for s in prev)
p=Image.new('RGBA',(W,H),(120,140,120,255)); y=0
for s in prev: p.alpha_composite(s.resize((s.width*3,s.height*3),Image.NEAREST),(0,y)); y+=s.height*3+4
p.save('/tmp/claude-0/s/668462224526/scratchpad/gen2/wl_preview.png')
