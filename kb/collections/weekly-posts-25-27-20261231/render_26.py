"""Reproduce the two portrait sizes of the original Hirapur schematic."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, PngImagePlugin
from functools import lru_cache

root=Path(__file__).resolve().parent
fonts=root.parents[2]/'projects/design-system/fonts'
out=root/'26-hirapur'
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
def box(x,y,X,Y,color):
    draw.rectangle((x*s,y*s,X*s,Y*s),fill=color)
def point(a,r):
    return (386+r*math.cos(math.radians(a)),684+r*math.sin(math.radians(a)))
def arc(r,color,thick):
    draw.arc(((386-r)*s,(684-r)*s,(386+r)*s,(684+r)*s),10,350,fill=color,width=thick*s)
def pin(x,y):
    dot(x,y,15,cream)
    dot(x,y,10,brick)
label(70,76,'PROJECT ODISHA',25,750)
label(1010,76,'26   /   ARCHITECTURE',25,700,anchor='rs')
stroke(70,107,1010,107,teal)
label(66,221,'Where are the 64',103,690,display=True)
label(66,322,'Yoginis of Hirapur?',103,690,display=True)
draw.rounded_rectangle((60*s,368*s,1020*s,1002*s),radius=22*s,fill='#F5E9D3')
sand='#CB9158'
clay='#965126'
dot(386,684,261,cream)
box(626,636,721,732,cream)
for y in (622,726):
    box(625,y,724,y+20,clay)
    box(625,y+3,721,y+17,sand)
arc(264,clay,36)
arc(261,sand,30)
arc(226,clay,2)
for n in range(61):
    a=10+340*n/60
    stroke(*point(a,229),*point(a,263),clay,2)
for n in range(60):
    a=10+340*(n+.5)/60
    dot(*point(a,212),7.8,navy)
box(312,624,460,744,clay)
box(316,628,456,740,sand)
box(329,641,443,727,cream)
for x,y in [(352,661),(420,661),(352,707),(420,707)]:pin(x,y)
dot(420,707,6,cream)
label(752,475,'60',84,740)
label(755,520,'niches along',34,620)
label(755,561,'the inner wall',34,620)
stroke(742,456,665,456,teal,2)
stroke(665,456,*point(317,212),teal,2)
label(756,694,'East entrance',30,630,teal)
label(752,833,'4',84,740,brick)
label(755,878,'places in the',34,620)
label(755,919,'mandapa',34,620)
stroke(742,798,564,798,brick,2)
stroke(564,798,460,715,brick,2)
label(101,974,'Symbols show counts only. Positions are approximate.',24,560,teal)
label(69,1079,'The hollow circle marks one Yogini image',39,550)
label(69,1135,'recorded missing in the central pavilion.',39,550)
stroke(70,1190,1010,1190,teal)
label(70,1249,'Chausathi Yogini Temple  ·  Hirapur, Odisha',29,680)
label(70,1297,'Schematic  /  IGNCA inventory OR/KDA/13, p. 3',24,550)
label(1010,1297,'projectodisha.org',26,750,teal,'rs')
meta=PngImagePlugin.PngInfo()
meta.add_text('Title','Where are the 64 Yoginis of Hirapur?')
meta.add_text('Author','Project Odisha')
meta.add_text('Source','IGNCA OR/KDA/13, page 3. Schematic only. Symbols are not exact locations.')
canvas.save(out/'poster-2160.png',pnginfo=meta,optimize=True)
canvas.resize((1080,1350),Image.Resampling.LANCZOS).save(out/'poster.png',pnginfo=meta,optimize=True)
