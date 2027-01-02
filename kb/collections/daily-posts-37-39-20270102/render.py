"""Render original Project Odisha infographics using Python and Pillow."""
import argparse
from math import cos, pi, sin
from pathlib import Path
from runpy import run_path

ROOT = Path(__file__).resolve().parent
frame = run_path(str(ROOT.parent / 'daily-posts-28-30-20270102' / 'render.py'))
Poster = frame['Poster']
PAPER, INK, TEAL, RED = (frame[k] for k in ('PAPER', 'INK', 'TEAL', 'RED'))


def school():
    p = Poster(37, 'EDUCATION')
    p.text(65, 239, 'Odisha schools,', 86, 700, display=True)
    p.text(65, 340, 'two trends', 95, 700, display=True)
    p.text(70, 467, '2024–25 to 2025–26', 46, 635, TEAL)

    # A shaded school veranda, tiles and a bell under the gable.
    ochre, sand, brick = '#E8A44B', '#FFE3A2', '#D74C28'
    p.disk(810, 329, 181, '#FBE5B2')
    p.disk(915, 229, 49, '#F99956')
    for x, y in [(594, 309), (652, 316), (977, 302), (930, 327)]:
        p.rect(x-6, y+11, 12, 489-y, '#743C2C')
        for dx, dy, r, color in [(0, 19, 38, TEAL), (2, -9, 32, '#508955'),
                                  (-8, -28, 21, '#92AB57')]:
            p.disk(x+dx, y+dy, r, color)
    p.rect(555, 499, 452, 18, TEAL)
    p.rect(610, 326, 347, 173, ochre)
    p.poly([(575, 341), (624, 260), (919, 260), (967, 341)], RED)
    for i in range(19):
        x = 624+16*i
        p.line([(x, 264), (x+4*i-37, 336)], '#F17B3F', 7)
    p.rect(579, 337, 387, 12, '#713629')
    for x in (629, 682, 831, 884):
        p.rect(x, 385, 36, 64, INK)
        p.rect(x+15, 385, 5, 64, sand)
        p.rect(x, 416, 36, 5, sand)
        p.rect(x-3, 449, 42, 8, RED)
    p.rect(702, 274, 136, 221, sand)
    p.poly([(684, 278), (770, 201), (856, 278)], RED)
    p.poly([(700, 278), (770, 219), (840, 278)], sand)
    p.disk(770, 279, 30, INK)
    p.rect(740, 279, 60, 24, INK)
    p.disk(770, 273, 12, ochre)
    p.poly([(759, 271), (781, 271), (788, 291), (752, 291)], ochre)
    p.disk(770, 294, 4, PAPER)
    p.rect(697, 304, 146, 11, brick)
    p.disk(770, 381, 37, '#87452B')
    p.rect(733, 381, 74, 107, '#87452B')
    p.rect(767, 365, 6, 123, '#432D26')
    p.rect(719, 477, 102, 12, RED)
    p.rect(706, 489, 128, 12, '#7F3725')

    # The monitor and radiating arcs represent the two facilities counted.
    p.poly([(863, 479), (924, 479), (940, 525), (847, 525)], '#35576A')
    p.rect(823, 521, 141, 13, INK)
    p.rect(774, 333, 238, 157, INK)
    p.rect(785, 344, 216, 121, '#98D8D1')
    p.poly([(785, 344), (928, 344), (845, 465), (785, 465)], '#CBEBDC')
    p.disk(893, 478, 5, '#FFE39F')
    p.disk(893, 438, 11, TEAL)
    for radius in (31, 53, 75):
        arc = [(893+radius*sin(k*pi/180), 438-radius*cos(k*pi/180))
               for k in range(-49, 50)]
        p.line(arc, TEAL, 11)
        for x, y in [arc[0], arc[-1]]:
            p.disk(x, y, 5.5, TEAL)

    # Keep the labels and values in the same columns for both indicators.
    p.line([(70, 589), (1010, 589)], TEAL, 2)
    p.text(70, 657, 'Number of schools', 47, 700)
    for y, label, before, after, color in [
            (743, 'With functional computers for teaching', 43793, 47299, TEAL),
            (982, 'With internet', 51588, 51069, RED)]:
        p.text(70, y, label, 45, 630)
        for x, title, number in [(70, '2024–25', f'{before:,}'),
                                 (409, '2025–26', f'{after:,}'),
                                 (767, 'Change', f'{after-before:+,}'.replace('-', '−'))]:
            p.text(x, y+70, title, 36, 570)
            p.text(x, y+151, number, 68, 740, color if title == 'Change' else INK)
    p.line([(70, 924), (1010, 924)], '#B9BEB0', 2)
    p.footer('Source  /  UDISE+ Existing Structure, table 2.5, p. 36 in both years')
    return p


def tide_view(p, left, top, low):
    """Same 454 × 394 viewpoint at both tides. Only the exposed flat changes."""
    from random import Random
    rng = Random(38)

    def draw(points, color, width=0):
        pts = [(x+left, y+top) for x, y in points]
        if width:
            p.line(pts, color, width)
        else:
            p.poly(pts, color)

    # Sky and the far horizon.
    p.rect(left, top, 454, 394, '#FFD896')
    p.disk(left+341, top+99, 56, '#F78742')
    for x, y, w in [(238, 44, 104), (358, 70, 78), (97, 96, 190)]:
        draw([(x, y), (x+w*.32, y-6), (x+w*.57, y-4), (x+w, y+4),
              (x+w*.39, y+5)], '#FFF1CD')
    for x, y, w in [(193, 57, 14), (216, 74, 10), (229, 52, 8)]:
        draw([(x-w, y), (x-4, y+1), (x, y+5), (x+6, y), (x+w, y-2)], INK, 2)
    p.rect(left, top+135, 454, 259, '#126379')
    for h, color in [(151, '#207E8C'), (183, '#21989B'), (230, '#4AB9A8')]:
        draw([(x, h+5*sin(x/48+h)) for x in range(455)] +
             [(454, 394), (0, 394)], color)
    for _ in range(125):
        x, y = rng.randrange(10, 428), rng.randrange(139, 335)
        draw([(x, y), (min(454, x+rng.randint(9, 58)), y)], '#94DDCE', 2)
    for y in range(138, 321, 7):
        w = rng.randrange(13, 52)
        x = 341+rng.randrange(-21, 21)
        draw([(x-w, y), (x+w, y)], '#F7E9AA', 3)

    if low:
        # Long, shallow, wet ripples in the intertidal sediment.
        edge = [(x, 171+3*sin(x/44)) for x in range(455)]
        draw(edge + [(454, 394), (0, 394)], '#C69468')
        draw(edge, '#FCF5D5', 6)
        h = 177
        for i in range(16):
            size = 3+0.51*i
            wave = [(x, h+size*(.48*sin(x/27+i*.61)+.28*sin(x/13)))
                    for x in range(455)]
            draw(wave + [(454, 394), (0, 394)], '#84B6A7' if i < 8 else '#699E96')
            draw([(x, y+size*.26) for x, y in wave] + [(454, 394), (0, 394)],
                 '#EFC892' if i < 8 else '#DEAC72')
            draw([(x, y+size*.44) for x, y in wave], '#FDE6B4', max(1, size*.2))
            h += size*1.53
        for x, y, w in [(311, 203, 56), (236, 256, 103), (373, 286, 80), (91, 227, 68),
                        (364, 232, 53), (150, 225, 74), (271, 300, 55)]:
            draw([(x-w, y), (x-5, y-4), (x+w, y+2), (x+21, y+7)], '#66A89D')
            draw([(x-w*.54, y+1), (x+w*.65, y+3)], '#D4E6C8', 2)
    # The unchanged front edge of the shore provides the visual reference.
    beach = [(x, 309-46*cos(x*pi/454)+6*sin(x/37)) for x in range(455)]
    if not low:
        for offset, width in [(37, 3), (18, 5), (4, 14)]:
            draw([(x, y-offset+3*sin(x/17+offset)) for x, y in beach],
                 '#E7FBDF', width)
    draw(beach + [(454, 394), (0, 394)], '#F8CE82')
    draw([(0, 209), (120, 268), (162, 312), (87, 326), (0, 353)], '#976448')
    draw([(0, 285), (132, 293), (176, 313), (1, 316)], '#DDA64E')
    # A pair of wind-bent coastal trees at the same coordinates in both views.
    for x, y, span in [(98, 150, 54), (31, 60, 78)]:
        draw([(x-26, 291), (x+5, y+95), (x, y),
              (x+16, y+86), (x-6, 295)], '#50382E')
        for j in range(8):
            u, v = x+7, y+j*13
            extent = span*(.38+.11*j+.15*sin(j*2))
            draw([(u, v+33), (u+extent*.52, v-1), (u+extent*.89, v+5)], '#563A2C', 4)
            draw([(max(0, x-extent*.68), v+15), (x, v-28), (u+extent+12, v+8),
                  (u+extent-3, v+5), (u+extent-15, v+18), (u+20, v+8),
                  (x+4, v+20)], '#154B41' if j%2 else TEAL)
            draw([(x, v-19), (u+extent, v+5), (x+9, v+1)], '#5A8950')
    for x in range(0, 454, 4):
        h = 362+20*sin(x/122)-14*cos(x/33)
        draw([(x, 394), (x, h), (min(454, x+8), 394)], TEAL)
        draw([(x, 394), (min(454, x+rng.randint(4, 16)), h+rng.randint(-21, 6)),
              (min(454, x+5), 394)], '#7E9540')


def chandipur():
    p = Poster(38, 'COAST')
    p.text(65, 224, 'Where does the sea', 99, 700, display=True)
    p.text(65, 321, 'go at Chandipur?', 99, 700, display=True)
    for x, low, title in [(70, False, 'High tide'), (556, True, 'Low tide')]:
        tide_view(p, x, 371, low)
        p.text(x+227, 828, title, 52, 720, align='ms')
    p.text(540, 887, 'Schematic views of the same shore, not to scale.', 33, 550, align='ms')
    p.line([(70, 927), (1010, 927)], TEAL, 2)
    p.text(70, 1010, 'Nearly 3.8 km', 75, 760, RED)
    p.text(70, 1081, 'That’s the width of the tidal flat in the study area.', 38, 570)
    p.text(70, 1142, 'It measures neither tidal retreat nor a walking route.', 37, 570)
    p.footer('Source  /  Saha et al. (2023), pp. 6–7')
    return p


def palm_design(p):
    """Draw a continuous floral engraving, then add the strip edges and thread."""
    from random import Random
    rng = Random(39)
    black, gold, dark = '#261C13', '#F6CE77', '#A4672A'
    top, height = 362, 71
    for i, color in enumerate(['#F2C46E', '#F6D17E', '#EDBD68', '#F4CB73', '#F6CA70']):
        y = top+i*height
        p.rect(70, y, 940, height, color)
        for _ in range(78):
            x, dy = rng.uniform(70, 999), rng.uniform(1, height)
            p.line([(x, y+dy), (min(1010, x+rng.uniform(10, 120)), y+dy)],
                   rng.choice(['#E6B761', '#FBDB89']), .6)

    def rosette(x, y, r, n):
        for j in range(n):
            a = 2*pi*j/n

            def petal(t, s):
                d = r*(.29+.71*t)
                breadth = .59*r*pi/n*sin(t*pi)**.8
                return (x+d*cos(a)-s*breadth*sin(a), y+d*sin(a)+s*breadth*cos(a))

            for side in (-1, 1):
                p.line([petal(k/48, side) for k in range(49)], black, max(1.7, r*.024))
                if r>45:
                    p.line([petal(k/48, side*.58) for k in range(41)], black, 1.5)
                    for i in range(1, 7):
                        p.line([petal(i*.08, 0), petal(i*.08+.15, side*.58)], black, 1.2)
            p.line([petal(.02, 0), petal(.73, 0)], black, 1.6)
            p.disk(x+.88*r*cos(a+pi/n), y+.88*r*sin(a+pi/n), max(r*.025, 1.5), black)
        for scale, color in [(.32, black), (.285, gold), (.256, black), (.18, gold), (.11, black)]:
            p.disk(x, y, r*scale, color)
        for j in range(16):
            p.disk(x+.22*r*cos(pi*j/8), y+.22*r*sin(pi*j/8), .022*r, gold)

    def leaf(x, y, dx, dy, width):
        length = (dx*dx+dy*dy)**.5

        def point(t, side):
            h = (side+.18)*width*sin(pi*t)**.78
            return x+dx*t-dy*h/length, y+dy*t+dx*h/length

        for side in (-1, 1):
            p.line([point(i/64, side) for i in range(65)], black, 2.5)
            for j in range(10):
                a = .04+j*.073
                p.line([point(a+.19*(i/16)**1.4, side*i/16) for i in range(17)],
                       black, 1.5)
        p.line([point(i/64, 0) for i in range(65)], black, 2)

    mid = top+height*2.5
    for side in (-1, 1):
        for sign in (-1, 1):
            for i in (0, 6):
                p.line([(131, mid+sign*(157-i)), (949, mid+sign*(157-i))], black, 2)
            p.line([(540+side*(122+i*2), mid+sign*(46+46*sin(i*pi/132)))
                    for i in range(133)], black, 3)
            leaf(540+side*143, mid+sign*54, 49*side, sign*88, 19)
            leaf(540+side*181, mid+sign*77, 77*side, sign*58, 18)
            leaf(540+side*322, mid+sign*72, 64*side, sign*59, 18)
            leaf(540+side*313, mid+sign*77, 78*side, sign*-49, 19)
            rosette(540+side*288, mid+sign*121, 26, 8)
            rosette(540+side*121, mid+sign*116, 31, 8)
        rosette(540+side*250, mid, 74, 12)
        leaf(540+side*139, mid, 40*side, 0, 15)
        for j in range(5):
            p.disk(540+side*(334+j*13), mid, 4 if j%2 else 2, black)

    rosette(540, mid, 126, 16)
    for j in range(72):
        a = pi*j/36
        p.disk(540+134*cos(a), mid+134*sin(a), 2.2, black)
    for r in [129, 139]:
        p.line([(540+r*cos(i*pi/180), mid+r*sin(i*pi/180)) for i in range(361)], black, 2.6)

    for i in range(6):
        y = top+height*i
        p.line([(70, y-3), (1010, y-3)], dark, 2)
        p.line([(70, y), (1010, y)], PAPER, 3)
    for x in (105, 975):
        for j in range(5):
            y = top+height*j
            for dy in [15, 56]:
                p.disk(x, y+dy, 7, black)
            if j < 4:
                for offset in (-2, 2):
                    p.line([(x+offset, y+56), (x-offset, y+86)], '#67331E', 4)
            p.poly([(x, y+22), (x+10, y+35), (x, y+48), (x-10, y+35)], black)
            p.disk(x, y+35, 4, gold)


def palm_leaf():
    p = Poster(39, 'CRAFT')
    p.text(65, 221, 'Why wipe a drawing', 98, 700, display=True)
    p.text(65, 315, 'to see it?', 98, 700, display=True)
    palm_design(p)
    p.text(70, 807, 'An Odisha palm-leaf technique', 54, 700, TEAL)
    for i, label in enumerate([
        'Engrave with a pointed metal stylus.',
        'Rub in lampblack mixed with oil.',
        'Wipe away excess to reveal dark lines.',
    ]):
        y = 910+i*105
        p.disk(104, y-15, 32, RED)
        p.text(104, y-1, str(i+1), 40, 730, PAPER, 'ms')
        p.text(163, y, label, 43, 580)
    p.footer('NID Bengaluru  /  D’source, Palm Leaf Painting, pp. 9, 13–14')
    return p


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('number', choices=['37', '38', '39'])
    args = parser.parse_args()
    if args.number == '37':
        school().save(ROOT / '37-school-internet', 'Odisha schools, two trends',
                      'UDISE+ Existing Structure, table 2.5, p. 36, 2024–25 and 2025–26. Original Project Odisha illustration.')
    elif args.number == '38':
        chandipur().save(ROOT / '38-chandipur', 'Where does the sea go at Chandipur?',
                         'Saha et al. (2023), pp. 6–7. Original Project Odisha illustration.')
    elif args.number == '39':
        palm_leaf().save(ROOT / '39-palm-leaf', 'Why wipe a drawing to see it?',
                         'NID Bengaluru, D’source, Palm Leaf Painting, pp. 9, 13–14. Original Project Odisha illustration.')
