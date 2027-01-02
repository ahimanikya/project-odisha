"""Draw original Project Odisha infographics with Python and Pillow."""
import argparse
from math import cos, pi, sin
from pathlib import Path
from runpy import run_path

ROOT = Path(__file__).resolve().parent
frame = run_path(str(ROOT.parent / 'daily-posts-28-30-20270102' / 'render.py'))
Poster = frame['Poster']
PAPER, INK, TEAL, RED = (frame[k] for k in ('PAPER', 'INK', 'TEAL', 'RED'))


def modules(p, origin, along, across, cols, rows):
    """Draw a tilted photovoltaic array with a light frame and individual cells."""
    def point(i, j):
        return tuple(origin[k]+i*along[k]/cols+j*across[k]/rows for k in (0, 1))

    p.poly([point(0, 0), point(cols, 0), point(cols, rows), point(0, rows)], '#D9E4DE')
    for i in range(cols):
        for j in range(rows):
            panel = [point(i+.035, j+.035), point(i+.965, j+.035),
                     point(i+.965, j+.965), point(i+.035, j+.965)]
            p.poly(panel, ['#233B69', '#285085', '#274574'][(i+2*j)%3])
            for k in (.33, .67):
                p.line([point(i+k, j+.05), point(i+k, j+.95)], '#6189AE', 1)
            p.line([point(i+.04, j+.5), point(i+.96, j+.5)], '#7195B8', 1)


def solar_diagrams(p):
    """Side-by-side schematics, with no assumed site plan or panel count."""
    from random import Random
    rng = Random(43)
    # Rooftop illustration.
    p.rect(70, 338, 454, 347, '#BCDAD9')
    p.disk(152, 400, 43, '#FFE393')
    for x, y, w in [(217, 383, 141), (113, 374, 72), (354, 403, 123)]:
        p.poly([(x, y), (x+w*.4, y-7), (x+w, y+1), (x+w*.6, y+5)], PAPER)
    for x in range(90, 506, 13):
        p.disk(x, rng.randint(446, 470), 19, TEAL)
    p.rect(70, 457, 454, 228, '#5D8A67')
    for x, y, w in [(156, 418, 215), (83, 498, 275)]:
        p.rect(x, y+77, w+124, 95, '#C59A67')
        p.poly([(x, y+77), (x+62, y), (x+124, y+77), (x+124, y+172), (x, y+172)], '#FFDB99')
        p.rect(x+124, y+77, w, 95, '#D99C64')
        for k in range(0, w-8, 14):
            p.rect(x+127+k, y+78, 3, 94, '#B86E40')
        p.rect(x+16, y+91, 91, 81, INK)
        for k in range(8):
            p.rect(x+18, y+94+9*k, 87, 2, '#4B6D75')
        for k in range(0, w-44, 54):
            p.rect(x+136+k, y+100, 41, 34, INK)
            p.rect(x+139+k, y+103, 35, 17, '#91C1C1')
        p.poly([(x+55, y-4), (x+65+w, y-4), (x+w+134, y+80), (x+116, y+80)], '#475A6C')
        p.line([(x-6, y+81), (x+58, y-2), (x+122, y+81), (x+w+134, y+81)], INK, 7)
        modules(p, (x+73, y+3), (w-13, 0), (54, 67), 8, 3)
    p.rect(70, 670, 454, 15, '#A9AB95')
    # A floating array in perspective, with the floats visible at its near edge.
    p.rect(556, 338, 454, 347, '#328F9D')
    for _ in range(106):
        x, y = rng.randint(557, 995), rng.randint(345, 683)
        p.line([(x, y), (min(1009, x+rng.randint(9, 65)), y)], '#8CCDC3', 2)
    for x, y, width, height in [(664, 392, 304, 66), (616, 511, 350, 86)]:
        run = -width*.105
        for i in range(8):
            a = x+width*i/8
            b = y+run*i/8
            p.poly([(a, b+39), (a+width/8, b+34), (a+width/8-34, b+height+38),
                    (a-34, b+height+43)], '#15556B')
            p.line([(a-34, b+height+20), (a+width/8-37, b+height+16)], '#F7B43C', 17)
            p.line([(a-34, b+height+26), (a+width/8-37, b+height+22)], '#C96F27', 6)
        p.poly([(x-28, y+height), (x+width, y+run), (x+width+3, y+run+21),
                (x+width-24, y+run+height+11), (x-25, y+height+11)], INK)
        modules(p, (x, y), (width, run), (-28, height), 8, 3)
    for x, y in [(619, 651), (861, 654), (743, 641), (910, 620), (578, 459)]:
        p.line([(x, y), (x+45, y-1)], '#DAF3DA', 2.5)


def jajpur():
    p = Poster(43, 'ENERGY')
    p.text(65, 218, 'Solar power in Jajpur', 94, 700, display=True)
    p.text(70, 289, 'Jindal Stainless and AB Energia  ·  Odisha', 42, 590, TEAL)
    solar_diagrams(p)
    roof, water = 23.02, 7.324
    for x, name, capacity in [(297, '10 industrial roofs', roof),
                              (783, 'Internal reservoir', water)]:
        p.text(x, 749, name, 42, 650, align='ms')
        p.text(x, 825, f'{capacity} MWp', 58, 725, TEAL, 'ms')
    p.line([(70, 873), (1010, 873)], TEAL, 2)
    p.text(70, 959, 'Floating panels accounted for', 49, 640)
    p.text(67, 1048, f'about {water/(roof+water):.0%}', 68, 730, RED)
    p.text(424, 1048, 'of combined peak capacity.', 43, 650)
    p.text(70, 1143, 'MWp means megawatts peak.', 37, 550)
    p.footer('Source  /  Jindal Stainless, 22 April 2025')
    return p


def textile(p):
    """A new stitched composition of petals, buds and a pair of birds."""
    vermilion, indigo, gold, turmeric = '#CB2831', '#22264F', '#FFE053', '#FF941E'
    leaf, green, pink = '#04886C', '#85BC39', '#F55899'
    p.rect(70, 351, 940, 346, indigo)
    p.rect(96, 377, 888, 294, vermilion)

    def stitches(path, thread=PAPER, interval=10):
        # Carry stitch phase around every edge to keep even spacing on curves.
        phase = 0
        for start, end in zip(path, path[1:]):
            x, y = start
            dx, dy = end[0]-x, end[1]-y
            length = (dx*dx+dy*dy)**.5
            if not length:
                continue
            covered = 0
            while covered < length:
                d = min(length-covered, interval*.62-phase if phase<interval*.62 else interval-phase)
                if phase < interval*.62:
                    p.line([(x+dx*t/length, y+dy*t/length) for t in (covered, covered+d)], thread, 1.8)
                covered += d
                phase = (phase+d)%interval

    def dot(x, y, radius, color):
        p.disk(x+1, y+2, radius, '#74253A')
        p.disk(x, y, radius, color)
        if radius>12:
            stitches([(x+(radius-4)*cos(i*pi/36), y+(radius-4)*sin(i*pi/36))
                      for i in range(73)], indigo if color==gold else PAPER, 8)

    def petal(x, y, angle, size, radius, color):
        def pt(t, sign, inset):
            u = (size-2*inset)*t+inset
            v = sign*(radius-inset)*sin(pi*t)**.74
            return x+u*cos(angle)-v*sin(angle), y+u*sin(angle)+v*cos(angle)

        for inset in (0, 4):
            path = [pt(i/40, 1, inset) for i in range(41)]
            path += [pt(i/40, -1, inset) for i in range(40, -1, -1)]
            if inset:
                stitches(path, indigo if color==gold else PAPER, 8)
            else:
                p.poly([(a+1, b+3) for a, b in path], '#852035')
                p.poly(path, color)

    for y in [363, 685]:
        for i in range(29):
            x = 92+32*i
            p.poly([(x-13, y), (x, y-8), (x+13, y), (x, y+8)], gold if i%2 else pink)
        stitches([(98, y+(20 if y<500 else -20)), (982, y+(20 if y<500 else -20))])
    for x in [83, 997]:
        for i in range(10):
            p.disk(x, 391+30*i, 6, turmeric if i%2 else green)
    # The flowers are drawn independently of the registration records.
    for i in range(12):
        a = i*pi/6
        petal(540, 524, a, 135 if i%2==0 else 121, 25, gold if i%2==0 else turmeric)
        dot(540+133*cos(a+pi/12), 524+133*sin(a+pi/12), 7, PAPER)
    for i in range(8):
        petal(540, 524, i*pi/4, 78, 17, indigo)
    dot(540, 524, 34, leaf)
    dot(540, 524, 20, gold)

    for side in [-1, 1]:
        def x(u):
            return 540+side*u

        def turn(a):
            return a if side>0 else pi-a

        for y, sign in [(428, 1), (620, -1)]:
            petal(x(246), y, turn(pi+sign*.24), 88, 17, green)
            petal(x(252), y, turn(-sign*.17), 115, 20, leaf)
            dot(x(387), y-8*sign, 17, gold)
            dot(x(387), y-8*sign, 6, indigo)
        for j in [-1, 0, 1]:
            petal(x(270), 536, turn(j*.34-.03), 144, 18, gold if j else pink)
        dot(x(257), 535, 71, indigo)
        dot(x(206), 497, 45, gold)
        p.poly([(x(163), 492), (x(135), 507), (x(164), 513)], indigo)
        dot(x(192), 489, 9, indigo)
        p.disk(x(189), 486, 2.5, PAPER)
        petal(x(215), 549, turn(-.26), 120, 38, leaf)
        petal(x(235), 551, turn(-.26), 79, 17, turmeric)


def pipili():
    p = Poster(44, 'CRAFT')
    p.text(65, 222, 'Pipili appliqué', 111, 700, display=True)
    p.text(69, 315, 'Two applications, one GI certificate', 49, 665, TEAL)
    textile(p)
    for x, number, date in [(294, 86, '9 April 2007'), (786, 108, '22 August 2007')]:
        p.text(x, 779, f'Application {number}', 49, 700, align='ms')
        p.text(x, 840, f'Filed {date}', 39, 570, align='ms')
    p.line([(70, 890), (1010, 890)], TEAL, 2)
    p.text(70, 967, 'Application 108 merged into 86.', 52, 640)
    p.text(70, 1053, 'Certificate 87', 57, 730, RED)
    p.text(1010, 1053, '9 September 2008', 47, 615, align='rs')
    p.text(70, 1140, 'Registered as Pipli Applique Work', 45, 660)
    p.footer('Source  /  GI Registry, India, records 86 and 108')
    return p


def steamer(p):
    """An imagined river steamer, without depicting a particular vessel or voyage."""
    from random import Random
    rng = Random(45)
    rust, oak, black, cream = '#AA462C', '#73442B', '#202F33', '#FFEAC2'
    p.rect(70, 317, 940, 342, '#F9CC8D')
    p.disk(823, 435, 83, '#ED8050')
    for x, y, w in [(648, 387, 189), (763, 381, 118), (141, 427, 215)]:
        p.poly([(x, y), (x+w*.42, y-6), (x+w, y+3), (x+.63*w, y+5)], cream)
    for x, y in [(712, 355), (749, 365), (684, 371)]:
        p.line([(x-12, y-3), (x-4, y-1), (x, y+4), (x+5, y), (x+11, y-2)], INK, 2)
    for i, color in enumerate(['#87936D', '#466B57', '#274D49']):
        edge = [(x, 462+12*i+10*sin(x/75+i*1.4)+6*cos(x/31+i)) for x in range(70, 1011)]
        p.poly(edge+[(1010, 513), (70, 513)], color)
        for x, y in edge[21:-21:10]:
            p.disk(x, y+2, rng.randrange(8, 20), color)
    p.rect(70, 507, 940, 152, '#81ADA4')
    p.rect(70, 577, 940, 82, '#407D7D')
    for _ in range(125):
        x, y = rng.randrange(72, 990), rng.randrange(509, 654)
        p.line([(x, y), (min(x+rng.randint(15, 94), 1009), y)],
               '#FFC687' if 731<x<883 else '#B4CFBA', 2)
    # A trailing wisp of steam in the afternoon light.
    for i in range(45):
        x = 486-i*7
        y = 400-51*(1-cos(i*pi/62))+4*sin(i*.56)
        if i<27:
            p.disk(x, y, rng.randrange(9, 17), '#9B8165')
    for i in range(25):
        p.disk(305-i*7, 356+9*cos(i*.29), rng.randrange(10, 18), '#D4AF7F')
    for x, height in [(332, 132), (698, 167)]:
        p.line([(x, 550), (x, 550-height)], oak, 5)
        p.line([(x-83, 538), (x, 557-height), (x+107, 538)], black, 1.8)
    p.line([(332, 428), (438, 439), (567, 428), (698, 394)], oak, 1.5)
    p.poly([(475, 474), (463, 389), (496, 389), (514, 474)], black)
    p.poly([(468, 404), (498, 404), (504, 442), (473, 442)], rust)
    p.line([(459, 389), (500, 389)], black, 7)
    # Shaded passenger deck, wheelhouse and railings.
    p.rect(305, 472, 384, 76, cream)
    p.rect(358, 452, 275, 24, '#D49254')
    p.rect(556, 427, 83, 39, cream)
    p.rect(548, 424, 97, 6, rust)
    for x in range(563, 629, 19):
        p.rect(x, 434, 13, 17, black)
    for i in range(21):
        x = 291+20*i
        p.line([(x, 449), (x, 539)], oak, 3)
        if i<20:
            p.line([(x, 462), (x+17, 462)], oak, 1.8)
    p.rect(335, 465, 349, 5, oak)
    p.rect(280, 470, 425, 8, rust)
    for x in range(315, 683, 34):
        p.rect(x, 485, 25, 51, black)
        p.disk(x+12.5, 492, 12.5, black)
        p.rect(x, 512, 25, 4, '#AD8662')
    for x in range(230, 793, 20):
        p.line([(x, 515), (x, 547)], oak, 2.5)
    p.line([(230, 517), (791, 517)], oak, 3)
    p.poly([(187, 523), (308, 536), (676, 536), (850, 507), (796, 563),
            (743, 588), (293, 588), (235, 575)], black)
    p.line([(188, 524), (308, 537), (676, 537), (850, 508)], cream, 6)
    p.poly([(238, 566), (775, 566), (736, 586), (276, 586)], rust)
    for x in range(293, 773, 28):
        p.disk(x, 553, 4, cream)
    # Paddle housing with a recessed wheel.
    for r, color in [(71, oak), (66, cream), (55, rust), (49, black)]:
        p.disk(498, 553, r, color)
    for i in range(16):
        a = i*pi/8
        p.line([(498, 553), (498+50*cos(a), 553+50*sin(a))], '#D7A46D', 5)
    p.disk(498, 553, 14, rust)
    p.disk(498, 553, 7, cream)
    p.rect(420, 586, 156, 40, '#407D7D')
    p.poly([(128, 586), (268, 578), (427, 585), (449, 577), (501, 586),
            (539, 582), (721, 584), (776, 564), (760, 583), (846, 593),
            (639, 594), (241, 593)], '#F9E9BE')
    for _ in range(31):
        x, y = rng.randint(149, 787), rng.randint(592, 643)
        p.line([(x, y), (x+rng.randint(29, 137), y)], '#255D63' if y%2 else '#F4DBAB', 3)
    for x in list(range(72, 219, 5))+list(range(949, 1008, 5)):
        y = 657-rng.randrange(4, 48)-.25*abs(x-(205 if x<300 else 960))
        p.poly([(x, 659), (max(70, min(1010, x+rng.randint(-18, 16))), y),
                (min(1010, x+8), 659)], rng.choice([INK, '#44664C', '#80793C']))


def netaji():
    p = Poster(45, 'HISTORY')
    p.text(65, 207, 'Netaji’s Cuttack', 105, 700, display=True)
    p.text(70, 288, '130th birth anniversary  ·  23 January 2027', 43, 650, TEAL)
    steamer(p)
    p.text(70, 742, 'Subhas Chandra Bose was born in', 51, 620)
    p.text(70, 809, 'Cuttack on 23 January 1897.', 53, 710)
    p.line([(70, 858), (1010, 858)], TEAL, 2)
    p.text(70, 928, 'His memoir describes an older water route', 43, 650, TEAL)
    p.line([(86, 983), (86, 1138)], RED, 4)
    for i, (place, detail) in enumerate([('Calcutta', 'By sea to Chandbali'),
                                        ('Chandbali', 'Change to a river steamer'),
                                        ('Cuttack', 'Reached by rivers and canals')]):
        y = 1001+i*78
        p.disk(86, y-16, 12, RED)
        p.disk(86, y-16, 5, PAPER)
        p.text(124, y, place, 43, 700, RED)
        p.text(407, y, detail, 40, 570)
    p.footer('Source  /  Subhas Chandra Bose, An Indian Pilgrim, pp. 6–7')
    return p


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('number', choices=['43', '44', '45'])
    args = parser.parse_args()
    if args.number == '43':
        jajpur().save(ROOT / '43-jajpur-solar', 'Solar power in Jajpur',
                      'Jindal Stainless, 22 April 2025. Original Project Odisha diagrams.')
    elif args.number == '44':
        pipili().save(ROOT / '44-pipili-applique', 'Pipili appliqué',
                      'GI Registry, India, records 86 and 108. Original Project Odisha illustration.')
    elif args.number == '45':
        netaji().save(ROOT / '45-netaji-cuttack', 'Netaji’s Cuttack',
                      'Subhas Chandra Bose, An Indian Pilgrim, pp. 6–7. Original Project Odisha illustration.')
