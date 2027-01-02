"""Reproduce the two portrait sizes of the original approach road illustration."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, PngImagePlugin
from functools import lru_cache

root=Path(__file__).resolve().parent
fonts=root.parents[2]/'projects/design-system/fonts'
out=root/'27-cyclone-roads'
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
import math
def poly(points,color):
    draw.polygon([(x*s,y*s) for x,y in points],fill=color)
def box(x,y,X,Y,c):
    draw.rectangle((x*s,y*s,X*s,Y*s),fill=c)
label(70,76,'PROJECT ODISHA',25,750)
label(1010,76,'27   /   PUBLIC WORKS',25,700,anchor='rs')
stroke(70,107,1010,107,teal)
label(67,223,'The road to a',104,690,display=True)
label(67,326,'cyclone shelter',104,690,display=True)
sky='#D5EAE3'
gold='#F4BC60'
box(70,386,1010,852,sky)
dot(247,528,96,gold)
for x,y,w in [(106,475,77),(240,558,116),(396,445,85),(358,515,74),(884,437,70)]:
    stroke(x,y,x+w,y,cream,6)
for x,y in [(387,558),(441,521),(421,565)]:
    poly([(x-16,y-6),(x,y),(x+17,y-8),(x,y+6)],navy)
for x in range(95,1007,34):
    dot(x,673,23+6*math.cos(x),teal)
box(70,674,1010,852,'#94B68E')
for y,x,X in [(691,83,403),(732,745,996),(793,702,854),(751,101,205),(805,114,238),(819,826,985)]:
    stroke(x,y,X,y,teal,3)
for x in (583,673,763,853):
    box(x,601,x+17,683,navy)
box(565,482,889,610,cream)
box(549,466,906,484,brick)
box(557,599,900,617,navy)
box(566,496,887,505,gold)
for x in (589,650,765,826):
    box(x,528,x+35,570,teal)
    stroke(x+17,528,x+17,570,cream,3)
box(708,527,746,598,brick)
poly([(560,604),(594,604),(501,685),(460,685)],cream)
for i in range(9):
    stroke(467+11*i,681-9*i,503+11*i,681-9*i,navy,2)
stroke(462,652,563,569,navy,4)
stroke(562,569,562,607,navy,4)
stroke(462,652,462,683,navy,4)
def road(t):
    return (485-142*math.sin(t*6.35)+50*t,685+167*t,22+110*t*t)
for delta,c in [(9,cream),(0,navy)]:
    poly([(x+k*(w+delta),y) for k in [-1,1] for x,y,w in [road(i/300) for i in (range(301) if k==1 else range(300,-1,-1))]],c)
for i in range(300):
    if i%32<17:
        x,y,_=road(i/300)
        X,Y,_=road((i+1)/300)
        stroke(x,y,X,Y,gold,3)
label(68,953,'143',82,740,brick)
label(354,953,'218.5 km',74,740,brick)
label(821,953,'154',82,740,brick)
label(70,1006,'approach roads',30,610)
label(356,1006,'total road length',30,610)
label(822,1006,'shelters',30,610)
label(70,1100,'Odisha’s project included new roads and',39,540)
label(70,1152,'improvements to existing ones.',39,540)
stroke(70,1190,1010,1190,teal)
label(70,1248,'National Cyclone Risk Mitigation Project  ·  Odisha, Phase I',28,650)
label(70,1295,'Source  /  OSDMA, original project works',25,570)
label(1010,1295,'projectodisha.org',26,740,teal,'rs')
meta=PngImagePlugin.PngInfo()
meta.add_text('Title','The road to a cyclone shelter')
meta.add_text('Author','Project Odisha')
meta.add_text('Source','OSDMA, National Cyclone Risk Mitigation Project. Illustrative scene.')
canvas.save(out/'poster-2160.png',pnginfo=meta,optimize=True)
canvas.resize((1080,1350),Image.Resampling.LANCZOS).save(out/'poster.png',pnginfo=meta,optimize=True)
