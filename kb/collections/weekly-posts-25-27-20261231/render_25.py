"""Reproduce the two portrait sizes of the original railway schematic."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, PngImagePlugin
from functools import lru_cache

root=Path(__file__).resolve().parent
fonts=root.parents[2]/'projects/design-system/fonts'
out=root/'25-bhadrak-haridaspur'
navy='#103C47'
teal='#186358'
cream='#FFF8EA'
brick='#A13B16'
white='#FFFFFF'
s=2
canvas=Image.new('RGB',(1080*s,1350*s),cream)
draw=ImageDraw.Draw(canvas)
@lru_cache(None)
def face(size,weight,display):
    fam='CormorantGaramond' if display else 'SourceSerif4'
    f=ImageFont.truetype(str(fonts/(fam+'-Variable.ttf')),size*s)
    f.set_variation_by_axes([weight if k['name']==b'Weight' else k['default'] for k in f.get_variation_axes()])
    return f
def label(x,y,v,size,weight=550,fill=navy,anchor='ls',display=False):
    font=face(size,weight,display)
    box=draw.textbbox((x*s,y*s),v,font=font,anchor=anchor)
    assert box[0]>30*s and box[2]<1050*s,(v,box)
    draw.text((x*s,y*s),v,font=font,fill=fill,anchor=anchor)
def stroke(x,y,X,Y,color,width=2):
    draw.line((x*s,y*s,X*s,Y*s),fill=color,width=width*s)
def dot(x,y,r,color):
    draw.ellipse(((x-r)*s,(y-r)*s,(x+r)*s,(y+r)*s),fill=color)
label(70,76,'PROJECT ODISHA',25,750)
label(1010,76,'25   /   RAILWAYS',25,700,anchor='rs')
stroke(70,107,1010,107,teal)
label(67,229,'A fourth line for',102,690,display=True)
label(67,332,'the same route',102,690,display=True)
label(71,418,'75 km',63,720,brick)
label(284,415,'Bhadrak to Haridaspur',44,580)
draw.rounded_rectangle((60*s,475*s,1020*s,932*s),radius=22*s,fill='#E3EDE6')
label(109,556,'Bhadrak',34,690)
label(971,556,'Haridaspur',34,690,anchor='rs')
for n in range(4):
    y=618+72*n
    color=navy if n!=3 else brick
    for x in range(149,943,32):
        if n==3 and x%64==53:continue
        stroke(x,y-14,x,y+14,color,4)
    for yy in (y-7,y+7):
        if n<3:stroke(117,yy,962,yy,color,4)
        else:
            for x in range(133,933,64):stroke(x,yy,x+33,yy,color,4)
    for xx in (118,962):
        dot(xx,y,19,color);dot(xx,y,11,cream)
label(104,897,'Fourth line approved',31,730,brick)
label(973,897,'Schematic',26,550,teal,'rs')
label(69,1018,'What changes for trains?',51,690,display=True)
label(70,1084,'An extra track gives trains more room to',39,520)
label(70,1139,'pass one another along the same route.',39,520)
stroke(70,1190,1010,1190,teal)
label(70,1249,'Source  /  Cabinet Committee on Economic Affairs',26,610)
label(70,1297,'19 August 2026  ·  PIB 2301142',25,550)
label(1010,1297,'projectodisha.org',26,750,teal,'rs')
meta=PngImagePlugin.PngInfo()
meta.add_text('Title','Bhadrak to Haridaspur · Fourth railway line')
meta.add_text('Author','Project Odisha')
meta.add_text('Source','CCEA, PIB 2301142, 19 August 2026')
canvas.save(out/'poster-2160.png',pnginfo=meta,optimize=True)
canvas.resize((1080,1350),Image.Resampling.LANCZOS).save(out/'poster.png',pnginfo=meta,optimize=True)
