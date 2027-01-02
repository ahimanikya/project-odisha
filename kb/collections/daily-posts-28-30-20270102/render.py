"""Original Project Odisha portrait infographics. Run with Python and Pillow.

Each numbered drawing uses 1080 × 1350 design units. The master and posting
size are rendered from the same primitives. Existing artwork is never replaced.
"""
import argparse
from functools import lru_cache
from math import cos, hypot, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, PngImagePlugin

ROOT = Path(__file__).resolve().parent
FONTS = ROOT.parents[2] / 'projects/design-system/fonts'
PAPER, INK, TEAL, RED = '#FFF8EA', '#103C47', '#155E50', '#A63222'
S = 2


@lru_cache(None)
def face(size, weight, display):
    family = 'CormorantGaramond' if display else 'SourceSerif4'
    f = ImageFont.truetype(str(FONTS / (family + '-Variable.ttf')), size * S)
    f.set_variation_by_axes([weight if a['name'] == b'Weight' else a['default']
                             for a in f.get_variation_axes()])
    return f


class Poster:
    def __init__(self, number, subject):
        self.image = Image.new('RGB', (1080*S, 1350*S), PAPER)
        self.draw = ImageDraw.Draw(self.image)
        self.text(70, 76, 'PROJECT ODISHA', 26, 740)
        self.text(1010, 76, f'{number}   /   {subject}', 26, 700, align='rs')
        self.line([(70, 107), (1010, 107)], TEAL, 2)

    def text(self, x, y, value, size, weight=550, color=INK, align='ls', display=False):
        font = face(size, weight, display)
        xy = (x*S, y*S)
        left, top, right, bottom = self.draw.textbbox(xy, value, font=font, anchor=align)
        if left < 40*S or right > 1040*S or top < 30*S or bottom > 1320*S:
            raise ValueError(f'Label outside the safe area: {value}')
        self.draw.text(xy, value, font=font, fill=color, anchor=align)

    def line(self, points, color, width):
        self.draw.line([(x*S, y*S) for x, y in points], color,
                       width=round(width*S), joint='curve')

    def poly(self, points, color):
        self.draw.polygon([(x*S, y*S) for x, y in points], color)

    def disk(self, x, y, radius, color):
        self.draw.ellipse(((x-radius)*S, (y-radius)*S, (x+radius)*S, (y+radius)*S), color)

    def rect(self, x, y, width, height, color):
        self.draw.rectangle((x*S, y*S, (x+width)*S, (y+height)*S), color)

    def footer(self, source):
        self.line([(70, 1202), (1010, 1202)], TEAL, 2)
        self.text(70, 1256, source, 27, 630)
        self.text(70, 1300, 'projectodisha.org', 27, 760, TEAL)

    def save(self, folder, title, source):
        info = PngImagePlugin.PngInfo()
        for key, value in [('Title', title), ('Author', 'Project Odisha'), ('Source', source)]:
            info.add_text(key, value)
        paths = [ROOT / folder / name for name in ('poster-2160.png', 'poster.png')]
        if any(p.exists() or p.is_symlink() for p in paths):
            raise FileExistsError('Keep the existing version and choose a new output folder.')
        for path, size in zip(paths, [(2160, 2700), (1080, 1350)]):
            img = self.image if size == self.image.size else self.image.resize(size, Image.Resampling.LANCZOS)
            with path.open('xb') as stream:
                img.save(stream, format='PNG', pnginfo=info, optimize=True)


def leaf(p, stem, tip, radius, bend, shades):
    """A tapered, wavy-edged leaf with a curved midrib and paired veins."""
    x, y = stem
    dx, dy = tip[0] - x, tip[1] - y
    length = hypot(dx, dy)
    nx, ny = -dy / length, dx / length

    def point(t, side=0):
        width = radius * sin(pi*t)**0.79 * (1 + 0.033*sin(11*pi*t) - 0.42*t**6)
        height = bend * sin(pi*t) + side*width
        return x + t*dx + height*nx, y + t*dy + height*ny

    for sign, color in zip((-1, 1), shades):
        p.poly([point(i/100, sign) for i in range(101)] +
               [point(i/100) for i in range(100, -1, -1)], color)
        for start in (0.08, 0.20, 0.33, 0.46, 0.59, 0.72):
            p.line([point(start + 0.18*(k/30)**1.7, sign*0.91*k/30)
                    for k in range(31)], '#8FB875', 1.8)
    p.line([point(i/100) for i in range(98)], '#D2D78B', 3)


def cherry(p, x, y, r, tilt, palette):
    """Layer elliptical shapes to give each coffee fruit a lit side and a calyx."""
    def at(u, v):
        return x + r*(cos(tilt)*u - sin(tilt)*v), y + r*(sin(tilt)*u + cos(tilt)*v)

    def oval(u, v, rx, ry, color):
        p.poly([at(u + rx*cos(i*pi/40), v + ry*sin(i*pi/40)) for i in range(80)], color)

    dark, main, light = palette
    oval(0, 0, 1, 1.1, dark)
    oval(-0.09, -0.15, 0.9, 0.94, main)
    oval(-0.3, -0.35, 0.58, 0.54, light)
    oval(-0.46, -0.58, 0.16, 0.09, '#FFDC9A')
    oval(0.06, 0.82, 0.22, 0.1, dark)
    oval(0.06, 0.83, 0.11, 0.045, '#552627')


def coffee():
    p = Poster(28, 'COFFEE')
    p.text(66, 230, 'Odisha’s coffee', 108, 700, display=True)
    p.text(66, 337, 'in 2025–26', 106, 700, display=True)
    p.line([(71, 392), (213, 392)], RED, 5)
    p.text(65, 531, '470', 134, 760, RED)
    p.text(304, 530, 'tonnes', 53, 650, RED)
    p.text(71, 607, 'All of it Arabica.', 48, 600, TEAL)

    # A fruiting twig, with two leaf nodes and clusters of ripening cherries.
    p.disk(793, 446, 206, '#F7DFAD')
    deep = ('#154C40', '#0E3936')
    mid = ('#24735D', '#155448')
    pale = ('#619858', '#377950')
    p.line([(638, 684), (705, 580), (782, 454), (805, 369), (850, 249)], '#693D28', 13)
    p.line([(633, 681), (700, 577), (777, 451), (800, 366), (845, 249)], '#A66336', 4)
    leaf(p, (815, 333), (769, 148), 50, 14, deep)
    leaf(p, (817, 337), (1021, 168), 64, -33, mid)
    leaf(p, (813, 344), (556, 308), 55, 19, pale)
    leaf(p, (807, 358), (1043, 422), 69, -36, deep)
    leaf(p, (757, 503), (499, 495), 69, 30, mid)
    leaf(p, (754, 503), (560, 656), 54, 27, deep)
    leaf(p, (756, 503), (1015, 621), 67, -39, mid)
    leaf(p, (752, 512), (811, 695), 51, -21, pale)

    ripe = ('#821F2C', '#C43128', '#E84B30')
    scarlet = ('#A32C1E', '#E84B26', '#F77738')
    young = ('#6F702A', '#A2AB44', '#C9CF60')
    for anchor, cluster in [
        ((813, 343), [(763, 380, 31, -0.45, young), (834, 338, 34, 0.4, scarlet),
                      (871, 375, 37, -0.6, ripe), (806, 395, 39, 0.2, ripe),
                      (848, 440, 32, -0.35, scarlet)]),
        ((747, 506), [(726, 460, 33, -0.45, ripe), (662, 511, 29, 0.41, young),
                      (799, 501, 36, -0.43, ripe), (714, 530, 43, 0.49, scarlet),
                      (764, 564, 40, -0.35, ripe), (683, 589, 35, 0.21, ripe)]),
    ]:
        for x, y, r, tilt, colors in cluster:
            p.line([anchor, (x, y)], '#60391D', 6)
        for fruit in cluster:
            cherry(p, *fruit)

    p.line([(70, 736), (1010, 736)], TEAL, 2)
    p.text(70, 816, 'Arabica’s share of coffee production', 49, 675)
    for y, name, arabica, total, color in [
        (933, 'Odisha', 470, 470, TEAL),
        (1102, 'India', 111000, 373000, RED),
    ]:
        share = arabica / total
        p.text(70, y, name, 54, 660)
        p.text(1010, y, f'{share:.0%}' if share == 1 else f'{share:.1%}', 77, 720, color, 'rs')
        p.rect(70, y+24, 940, 36, '#E5E0D3')
        p.rect(70, y+24, round(940*share, 1), 36, color)
    p.footer('Source  /  Coffee Board of India   ·   2025–26 final estimate')
    return p


def lalitgiri():
    p = Poster(29, 'ARCHAEOLOGY')
    p.text(66, 228, 'Inside a Lalitgiri', 109, 700, display=True)
    p.text(66, 333, 'relic casket', 109, 700, display=True)
    p.text(70, 419, 'The hilltop stupa held three stone caskets.', 43, 570)
    p.text(70, 475, 'Two held smaller caskets nested like this.', 43, 570)

    # Concentric bands encode containment only. The textures are decorative.
    cx, cy = 341, 818

    def band(radius, color):
        p.disk(cx, cy, radius, INK)
        p.disk(cx, cy, radius - 4, PAPER)
        p.disk(cx, cy, radius - 8, color)

    def radial(angle, radius):
        return cx + radius*cos(angle), cy + radius*sin(angle)

    band(269, '#A04833')
    for i in range(104):
        a = 2*pi*i/104
        p.poly([radial(a, 256), radial(a-0.013, 237), radial(a, 219),
                radial(a+0.013, 237)], '#DA8360')
        x, y = radial(a+pi/104, 236)
        p.disk(x, y, 2, '#763828')

    band(207, '#195E5F')
    for i in range(64):
        a = 2*pi*i/64
        p.line([radial(a-0.04, 192), radial(a+0.017, 174),
                radial(a-0.04, 155)], '#49918B', 2.4)

    for radius, colors in [(142, ['#BFCFD1', '#EEF6F5', '#A0B8C1', '#DCE7E8']),
                           (76, ['#E4A52A', '#FFDA71', '#CD8010', '#F9BD35'])]:
        band(radius, colors[0])
        for i in range(24):
            p.poly([(cx, cy)] + [radial(2*pi*(i+j/12)/24, radius-8)
                                 for j in range(13)], colors[i % 4])
    p.disk(cx, cy, 40, '#FFDA71')
    p.disk(cx, cy, 36, '#F9B82D')

    for n, (name, x, y, target) in enumerate([
        ('Khondalite', 444, 607, 594),
        ('Steatite', 486, 722, 721),
        ('Silver', 447, 843, 857),
        ('Gold', 355, 850, 1000),
    ], start=1):
        route = [(x, y), (600, target), (644, target)]
        p.line(route, PAPER, 10)
        p.line(route, INK, 4)
        p.disk(x, y, 12, PAPER)
        p.disk(x, y, 8, INK)
        p.text(669, target-16, f'0{n}', 30, 740, RED)
        p.text(667, target+35, name, 51, 670)
    p.text(70, 1160, 'The circles show the order only. Shapes and sizes are illustrative.', 30, 570)
    p.footer('Source  /  ASI, Excavations at Lalitagiri, pp. 44, 51')
    return p


def jharsuguda():
    p = Poster(30, 'BANKING')
    p.text(66, 226, 'Jharsuguda’s', 104, 700, display=True)
    p.text(66, 327, 'credit-deposit ratio', 104, 700, display=True)
    deposits, credit = 10412.81, 18497.49
    ratio = credit / deposits
    p.text(66, 474, f'{ratio:.2%}', 131, 760, RED)
    p.text(1009, 465, '30 June 2026', 49, 650, align='rs')
    p.line([(70, 525), (1010, 525)], TEAL, 2)
    p.text(540, 598, 'District figures per ₹100 in deposits', 48, 650, align='ms')

    def coin_column(x, amount, label, total, colors):
        # Measure full silhouette height, including the upper and lower rims.
        base, width = 930, 276
        y = base + 44 - amount*1.43
        dark, mid, light = colors

        def rim(h, w, depth, color):
            p.draw.ellipse(((x-w/2)*S, (h-depth)*S, (x+w/2)*S, (h+depth)*S), color)

        rim(base, width, 22, dark)
        p.rect(x-width/2, y, width, base-y, dark)
        for i in range(-15, 16):
            offset = i*8.7
            lift = 22 * (1 - (2*offset/width)**2)**0.5
            p.line([(x+offset, y), (x+offset, base+lift-3)], mid, 4)
        for h in range(base-24, round(y), -24):
            p.line([(x + width/2*cos(i*pi/100), h + 22*sin(i*pi/100))
                    for i in range(101)], dark, 4)
        rim(y, width, 22, light)
        rim(y, width-28, 17, dark)
        rim(y, width-39, 14, light)
        p.text(x, y-43, '₹100' if amount == 100 else f'₹{amount:.2f}',
               62, 750, dark, 'ms')
        p.text(x, 1016, label, 49, 680, align='ms')
        p.text(x, 1073, f'Total ₹{total:,.2f} crore', 36, 580, align='ms')

    coin_column(296, 100, 'Deposits', deposits, (TEAL, '#2C8870', '#92CFB1'))
    coin_column(784, ratio*100, 'Advances', credit, (RED, '#D76031', '#F9BE65'))
    p.text(540, 1157, 'The ratio compares totals. It cannot trace individual deposits.',
           32, 570, align='ms')
    p.footer('Source  /  SLBC Odisha, 184th meeting agenda, p. 12')
    return p


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('number', choices=['28', '29', '30'])
    args = parser.parse_args()
    if args.number == '28':
        coffee().save('28-odisha-coffee', 'Odisha’s coffee in 2025–26',
                      'Coffee Board of India, 2025–26 final estimate. Original Project Odisha illustration.')
    elif args.number == '29':
        lalitgiri().save('29-lalitgiri-caskets', 'Inside a Lalitgiri relic casket',
                         'ASI, Excavations at Lalitagiri, pp. 44, 51. Original Project Odisha diagram.')
    elif args.number == '30':
        jharsuguda().save('30-jharsuguda-banking', 'Jharsuguda’s credit-deposit ratio',
                          'SLBC Odisha, 184th meeting agenda, p. 12. Original Project Odisha diagram.')
