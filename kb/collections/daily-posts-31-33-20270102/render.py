"""Recreate the original Project Odisha cards with Python and Pillow."""
import argparse
from math import cos, sin, pi
from pathlib import Path
from runpy import run_path

ROOT = Path(__file__).resolve().parent
# Reuse the portrait frame and fonts without running the previous entry point.
frame = run_path(str(ROOT.parent / 'daily-posts-28-30-20270102' / 'render.py'))
Poster = frame['Poster']
PAPER, INK, TEAL, RED = (frame[k] for k in ('PAPER', 'INK', 'TEAL', 'RED'))
GOLD, SAFFRON, INDIGO = '#FFE392', '#F7A631', '#182641'


def ring(x, y, r, angle):
    return x + r*cos(angle), y + r*sin(angle)


def bloom(p, x, y, r, petals, colors):
    """Petals drawn as curved, overlapping pairs of tapered lobes."""
    for i in range(petals):
        angle = 2*pi*i/petals
        for sign in (-1, 1):
            pts = [ring(x, y, r*k/32, angle+sign*sin(pi*k/32)*pi/petals*1.14)
                   for k in range(33)]
            p.poly(pts, colors[0 if sign == -1 else 1])
        p.line([ring(x, y, r*0.26, angle), ring(x, y, r*0.83, angle)],
               colors[2], max(1, r*0.015))
    p.disk(x, y, r*.24, colors[2])
    p.disk(x, y, r*.18, colors[0])
    p.disk(x, y, r*.09, colors[2])


def cycle_card(p, x, y):
    for r, color in [(196, INDIGO), (190, RED), (165, GOLD),
                     (161, RED), (155, INDIGO), (150, SAFFRON)]:
        p.disk(x, y, r, color)
    for i in range(44):
        a = 2*pi*i/44
        p.poly([ring(x, y, r, a+t) for r, t in
                [(168, 0), (178, -0.05), (187, 0), (178, 0.05)]], GOLD)
        p.disk(*ring(x, y, 178, a), 3, RED)
        p.disk(*ring(x, y, 178, a+pi/44), 2.5, GOLD)
    bloom(p, x, y-97, 30, 8, (RED, '#D84222', GOLD))
    for side in (-1, 1):
        p.poly([(x+side*33, y-97), (x+side*55, y-109),
                (x+side*78, y-97), (x+side*55, y-85)], TEAL)
        p.line([(x+side*34, y-97), (x+side*64, y-97)], GOLD, 2)
    for dx in (-73, 73):
        for r, color in [(54, INDIGO), (48, GOLD), (45, RED), (43, PAPER)]:
            p.disk(x+dx, y+27, r, color)
        for i in range(18):
            p.line([(x+dx, y+27), ring(x+dx, y+27, 43, 2*pi*i/18)], RED, 1.7)
    for route in [[(-73, 27), (-9, 27), (42, -34), (-27, -34), (-73, 27)],
                  [(-9, 27), (-30, -49)], [(73, 27), (34, -60), (55, -60)]]:
        path = [(x+dx, y+dy) for dx, dy in route]
        p.line(path, INDIGO, 10)
        p.line(path, TEAL, 5)
    p.line([(x-48, y-51), (x-12, y-51)], INDIGO, 10)
    for dx, r in [(-73, 8), (73, 8), (-9, 15)]:
        p.disk(x+dx, y+27, r, INDIGO)
        p.disk(x+dx, y+27, r-4, RED)
    p.line([(x-9, y+27), (x+1, y+44), (x+11, y+44)], INDIGO, 5)
    for i in range(-2, 3):
        bloom(p, x+31*i, y+108-3*i*i, 13, 6, (RED, INDIGO, GOLD))


def floral_card(p, x, y):
    for d, color in [(0, INDIGO), (6, TEAL), (11, GOLD), (15, INDIGO),
                     (29, GOLD), (33, RED)]:
        p.rect(x-148+d, y-196+d, 296-2*d, 392-2*d, color)
    for sign in (-1, 1):
        for i in range(-10, 11):
            p.disk(x+sign*126, y+i*17, 3.6, GOLD)
        for i in range(-7, 8):
            p.disk(x+i*17, y+sign*174, 3.6, GOLD)
        for dx in (-1, 1):
            bloom(p, x+dx*80, y+sign*130, 26, 8, (SAFFRON, GOLD, INDIGO))
        p.poly([(x, y+sign*155), (x+39, y+sign*133), (x, y+sign*114),
                (x-39, y+sign*133)], GOLD)
        p.disk(x, y+sign*134, 10, TEAL)
        p.disk(x, y+sign*134, 5, GOLD)
    for r, color in [(110, GOLD), (106, INDIGO), (97, TEAL)]:
        p.disk(x, y, r, color)
    bloom(p, x, y, 95, 12, (SAFFRON, GOLD, RED))
    bloom(p, x, y, 53, 8, (RED, '#DE4E23', PAPER))


def ganjapa():
    p = Poster(31, 'CRAFT')
    p.text(66, 224, 'Two Ganjapa packs,', 100, 700, display=True)
    p.text(66, 321, 'one pattern', 100, 700, display=True)
    cycle_card(p, 289, 577)
    floral_card(p, 785, 577)
    for x, year, shape, cards, suits, color in [
            (289, 'Sonepur · 1998', 'Round', 144, 12, RED),
            (785, 'Raghurajpur · 1988', 'Rectangular', 192, 16, TEAL)]:
        p.text(x, 832, year, 34, 620, align='ms')
        p.text(x, 915, f'{cards} cards', 66, 730, color, 'ms')
        p.text(x, 976, f'{shape}  ·  {suits} suits', 40, 620, align='ms')
    p.line([(70, 1022), (1010, 1022)], TEAL, 2)
    p.text(540, 1106, 'Both average 12 cards per suit.', 58, 700, align='ms')
    p.text(540, 1165, 'Original illustrations inspired by the two packs.', 30, 530, align='ms')
    p.footer('Source  /  IGNCA, Ganjifa Cards, entries 56 and 3')
    return p


def forest_panel(p, left, top, ledge):
    """Stylised forest and cascade silhouettes in a 454 × 570 panel."""
    from random import Random
    rng = Random(32 if ledge else 33)

    def path(points, color, width=0):
        pts = [(left+x, top+y) for x, y in points]
        if width:
            p.line(pts, color, width)
        else:
            p.poly(pts, color)

    def spot(x, y, r, color):
        p.disk(left+x, top+y, r, color)

    def canopy(x, y, w, color, light):
        for _ in range(7):
            dx = rng.uniform(-w*.68, w*.68)
            h = y+abs(dx)*.4 + rng.uniform(-.22, .05)*w
            radius = w*rng.uniform(.26, .41)
            spot(x+dx, h, radius, color)
            spot(x+dx-radius*.23, h-radius*.54, radius*.33, light)

    p.rect(left, top, 454, 570, '#FFE2AC')
    spot(331 if ledge else 109, 78, 48, '#F59150')
    for i, (color, light) in enumerate([('#A0C7AA', '#B8D5AC'),
                                         ('#619E8A', '#8FB899'),
                                         ('#2C736C', '#71A77E')]):
        ridge = []
        for x in range(0, 455, 2):
            height = 102 + i*30 + 24*sin(0.015*x+i*2+int(ledge)) + 6*sin(0.06*x+i)
            ridge.append((x, height))
            if 16 <= x <= 438 and x % 10 == 0:
                canopy(x, height, 8+i*3, color, light)
        path([(0, 254)] + ridge + [(454, 254)], color)
    for x, y, w in [(76, 52, 17), (106, 37, 12), (121, 65, 10)]:
        if not ledge:
            x = 454-x
        path([(x-w, y), (x-w*.45, y+1), (x, y+6),
              (x+w*.45, y+1), (x+w, y)], INK, 3)

    # Broken planes of shaded rock beneath the tree line.
    path([(0, 191), (128, 161), (317, 164), (454, 191),
          (454, 540), (0, 540)], '#4C4241')
    for x in range(0, 420, 29):
        y = rng.randint(157, 174)
        path([(x, y), (x+31, y+2), (x+25, y+81), (x+34, y+113),
              (x+21, y+156), (x+19, 531), (x, 524)],
             rng.choice(['#815345', '#985B43', '#6C4F44', '#5D4746']))
        path([(x, y), (x+25, y), (x+9, y+52), (x+1, y+70)], '#AF704A')
        for _ in range(3):
            h = rng.randint(254, 459)
            path([(x, h), (x+15, h+3), (x+7, h+42)], '#483E3A')
    first = 163 if ledge else 229
    for x in range(23, 438, 19):
        if abs(x-first) > 42:
            canopy(x, 156+rng.randint(-11, 10), 19, TEAL, '#A7B64F')

    def cascade(x, y, end, base):
        for offset, width, color in [(0, 32, '#83CED1'), (-5, 24, '#C9F2EF'),
                                      (0, 18, '#FFFEF0'), (11, 6, '#DEFAF6')]:
            a, b = x+offset, end+offset
            path([(a-width, y), (a+width, y), (a+width+5, y+16),
                  (b+width*.88, base-44), (b+width*1.36, base),
                  (b-width*1.45, base), (b-width*.94, base-45),
                  (a-width+3, y+13)], color)
        for offset in (-30, -17, 8, 25, 40):
            path([(x+offset, y+12), (end+offset, base-15)],
                 '#A1DAE2' if abs(offset)<23 else PAPER, 2)

    def foam(x, y):
        for _ in range(42):
            d = rng.randint(-56, 56)
            spot(x+d, y-3+abs(d)*.09, rng.randint(5, 16), '#F2FFF7')
            spot(x+d, y-rng.randint(6, 33), rng.randint(1, 4), PAPER)

    if ledge:
        path([(0, 307), (134, 319), (303, 319), (323, 377), (292, 449),
              (260, 519), (0, 520)], '#40383A')
        path([(31, 330), (263, 335), (219, 361), (206, 473),
              (171, 416), (93, 463)], '#926044')
        for i in range(5):
            x = 67+30*i
            path([(x, 333), (x+30, 334), (x+16, 373+9*(i%2)),
                  (x+13, 405-3*i)], '#6E4537')
            path([(x, 333), (x+25, 334), (x+7, 359+i*3)], '#C37D50')
        path([(27, 316), (280, 316), (306, 329), (188, 333), (39, 327)], '#7BCDCA')
        cascade(first, 160, 158, 316)
        foam(158, 315)
        path([(156, 321), (276, 323)], PAPER, 7)
        cascade(274, 323, 279, 502)
        last = 279
    else:
        cascade(first, 160, 225, 502)
        last = 225
    p.rect(left, top+502, 454, 68, '#30868C')
    for _ in range(28):
        x, y = rng.randint(69, 333), rng.randint(507, 567)
        path([(x, y), (x+rng.randint(7, 44), y)], '#96DAD6', 3)
    foam(last, 500)
    for y, w in [(508, 68), (515, 48), (523, 26)]:
        path([(last-w, y), (last+w, y)], '#D1F7EE', 4)

    # Overlapping trees and small leaves in the foreground.
    for side in (-1, 1):
        def edge(x):
            return x if side == -1 else 454-x

        for i, (dark, light) in enumerate([('#2E7153', '#87AB53'), ('#125247', '#448653'),
                                            ('#093B3D', '#256953')]):
            base = 72+i*140 + (22 if side == -1 else 0)
            extent = 43+i*44
            path([(edge(0), base), (edge(extent), 570), (edge(0), 570)], dark)
            for j in range(14):
                x = edge(26+j*extent/17)
                y = base+22+(520-base)*j/13
                path([(edge(0), y), (x, y), (x, min(y+35, 570)), (edge(0), min(y+42, 570))], dark)
                canopy(x, y, 23, dark, light)
        for j in range(4):
            a = edge(12+j*29)
            for k in range(5):
                d = k*17-34
                b = edge(26+j*29+d*.65)
                path([(a, 570), ((a+b)/2-6, 550), (b, 503+abs(d)),
                      ((a+b)/2+6, 550)], '#789443' if k%2 else '#3D835A')


def simili():
    p = Poster(32, 'NATURE')
    p.text(66, 219, 'Can you tell these', 103, 700, display=True)
    p.text(66, 306, 'falls apart?', 103, 700, display=True)
    p.text(1008, 303, 'Similipal, Odisha', 40, 660, TEAL, 'rs')
    for x, name, info, ledge in [(70, 'Barehipani', '2 tiers', True),
                                 (556, 'Joranda', '1 uninterrupted drop', False)]:
        forest_panel(p, x, 362, ledge)
        p.text(x+227, 1003, name, 66, 720, align='ms')
        p.text(x+227, 1067, info, 41, 680, RED, 'ms')
    p.text(540, 1155, 'The illustrations compare shape only and are not to scale.',
           32, 580, align='ms')
    p.footer('Source  /  Similipal Tiger Reserve')
    return p


def river_fish(p, x, y, size, colors, reverse=False):
    """An original decorative fish with scalloped scales and a fluted tail."""
    dark, mid, bright, fin = colors

    def point(u, v):
        return (x+(-u if reverse else u)*size, y+(v-.09*u)*size)

    def shape(points, color, width=0):
        pts = [point(u, v) for u, v in points]
        if width:
            p.line(pts, color, width*size)
        else:
            p.poly(pts, color)

    def circle(u, v, r, color):
        p.disk(*point(u, v), r*size, color)

    # Forked tail and dorsal fin.
    shape([(-99, 0), (-161, -49), (-150, 0), (-169, 52)], fin)
    for i in range(-3, 4):
        shape([(-112, 0), (-145-4*abs(i), 12*i)], dark, 2)
    shape([(-80, -29), (-70, -68), (-10, -55), (13, -35)], fin)
    shape([(-78, 33), (-59, 60), (-27, 40)], fin)
    for i in range(6):
        shape([(-68+9*i, -63+2*i), (-69+7*i, -34)], dark, 1.8)
    # Body and lighter belly.
    for offset, depth, color in [(0, 49, dark), (3, 45, mid)]:
        outline = [(-117+222*i/80, depth*sin(i*pi/80)**.83) for i in range(81)]
        shape([(u, offset-v) for u, v in outline] +
              [(u, offset+v) for u, v in reversed(outline)], color)
    for i in range(-1, 6):
        u = 11-i*17
        for j in range(-2, 3):
            v = 16*j+(i%2)*8
            if ((u+3)/100)**2 + (v/42)**2 > .82:
                continue
            shape([(u+8-12*cos(t*pi/20), v+8*sin(t*pi/20)) for t in range(-10, 11)],
                  bright, 2.7)
    # Gill cover, pectoral fin and eye.
    gill = [(52-19*cos(t*pi/44), 39*sin(t*pi/44)) for t in range(-22, 23)]
    shape(gill + [(80, 25), (105, 0), (80, -24)], dark)
    shape(gill, bright, 3)
    shape([(35, 14), (-7, 23), (-22, 55), (16, 39)], fin)
    shape([(26, 20), (-12, 44)], dark, 2)
    circle(67, -8, 13, bright)
    circle(67, -8, 8, INDIGO)
    circle(69, -11, 3, PAPER)
    shape([(86, 6), (100, 3)], bright, 2)


def fisheries():
    p = Poster(33, 'FISHERIES')
    p.text(66, 220, 'Odisha’s fish production', 88, 700, display=True)
    p.text(69, 307, '2025–26', 68, 680, TEAL)
    freshwater, marine, brackish = 8.27, 2.56, 1.86
    p.disk(290, 507, 158, '#CDE6D8')
    for j in range(3):
        p.line([(110+i, 573+j*20+5*sin(i*pi/41+j)) for i in range(360)],
               '#6AAEA1', 3)
    river_fish(p, 321, 452, 1.39, (INK, TEAL, GOLD, '#E66A31'))
    river_fish(p, 244, 597, .89, (RED, '#E67228', GOLD, '#E9A11B'), True)
    for x, y, r in [(461, 400, 8), (442, 367, 13), (467, 333, 6),
                    (130, 589, 6), (100, 570, 9), (119, 549, 4)]:
        p.disk(x, y, r, TEAL)
        p.disk(x, y, r-3, PAPER)
    p.text(543, 408, 'Freshwater output was', 40, 620)
    p.text(539, 521, f'{freshwater/marine:.2f} times', 87, 730, RED)
    p.text(544, 601, 'marine output.', 48, 620)

    p.line([(70, 701), (1010, 701)], TEAL, 2)
    p.text(70, 768, 'Production in lakh tonnes', 43, 700)
    for y, label, amount, color in [(856, 'Freshwater fisheries', freshwater, TEAL),
                                     (984, 'Marine fisheries', marine, '#2D547C'),
                                     (1112, 'Brackish-water aquaculture', brackish, RED)]:
        p.text(70, y, label, 43, 610)
        p.text(1010, y, f'{amount:.2f}', 62, 750, color, 'rs')
        p.rect(70, y+19, 940, 32, '#E7DFD1')
        p.rect(70, y+19, 940*amount/freshwater, 32, color)
    p.footer('Source  /  Department of Fisheries, PIB, 9 July 2026')
    return p


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('number', choices=['31', '32', '33'])
    args = parser.parse_args()
    if args.number == '31':
        ganjapa().save(ROOT / '31-ganjapa', 'Two Ganjapa packs, one pattern',
                       'IGNCA exhibition catalogue. Original Project Odisha illustrations.')
    elif args.number == '32':
        simili().save(ROOT / '32-similipal-falls', 'Can you tell these falls apart?',
                      'Similipal Tiger Reserve. Original Project Odisha illustrations.')
    elif args.number == '33':
        fisheries().save(ROOT / '33-odisha-fisheries', 'Odisha’s fish production 2025–26',
                         'Department of Fisheries, PIB, 9 July 2026. Original Project Odisha illustrations.')
