"""Original Project Odisha illustrations. Render with Python and Pillow."""
import argparse
from math import cos, sin, pi
from pathlib import Path
from runpy import run_path

ROOT = Path(__file__).resolve().parent
frame = run_path(str(ROOT.parent / 'daily-posts-28-30-20270102' / 'render.py'))
Poster = frame['Poster']
PAPER, INK, TEAL, RED = (frame[k] for k in ('PAPER', 'INK', 'TEAL', 'RED'))


def curve(p, color, start, *pieces, width=0):
    """Pairs give corners and six coordinates give a cubic segment."""
    points = [start]
    for item in pieces:
        if len(item) == 2:
            points.append(item)
            continue
        x0, y0 = points[-1]
        x1, y1, x2, y2, x3, y3 = item
        for i in range(1, 41):
            t = i / 40
            s = 1 - t
            points.append((s**3*x0+3*s*s*t*x1+3*s*t*t*x2+t**3*x3,
                           s**3*y0+3*s*s*t*y1+3*s*t*t*y2+t**3*y3))
    if width:
        p.line(points, color, width)
    else:
        p.poly(points, color)


def elephant(p):
    """An interpretive side view of the elephant emerging from an outcrop."""
    dark, shadow, stone, sun, edge = '#263D42', '#546466', '#839185', '#C1B38A', '#F5D39C'
    p.disk(796, 375, 202, '#F8CF82')
    p.disk(668, 286, 62, '#E98850')
    # The rock's upper edges lead into the elephant's shoulders.
    p.poly([(510, 634), (561, 576), (649, 555), (753, 374), (839, 287),
            (975, 340), (1008, 453), (989, 527), (1023, 633)], dark)
    p.poly([(852, 282), (970, 331), (1008, 453), (921, 429)], stone)
    p.poly([(871, 321), (970, 331), (936, 355)], sun)
    p.poly([(894, 410), (985, 388), (1008, 453), (936, 491)], shadow)
    p.poly([(986, 388), (938, 418), (905, 406)], stone)
    curve(p, shadow, (719, 344), (775, 207, 924, 259, 933, 401),
          (938, 476), (884, 478), (855, 567), (749, 570), (762, 480), (677, 413))
    curve(p, stone, (798, 273), (905, 223, 934, 368, 901, 402),
          (861, 440), (834, 517), (829, 421), (774, 376))
    curve(p, sun, (785, 278), (831, 236, 894, 277, 905, 326),
          (866, 290), (809, 314))
    # Two forelegs rising from the same mass of stone.
    for x, y in [(704, 549), (813, 568)]:
        curve(p, dark, (x-25, y-132), (x+60, y-125), (x+63, y-12),
              (x+39, y+21, x-66, y+18, x-52, y-9), (x-28, y-47))
        curve(p, stone, (x-20, y-137), (x+43, y-121), (x+30, y-43),
              (x+49, y-4, x-32, y+9, x-50, y-8), (x-25, y-46))
        p.poly([(x-25, y-85), (x+13, y-95), (x-17, y-32), (x-50, y-9)], sun)
        for j in range(3):
            u = x-43+j*22
            curve(p, shadow, (u, y-5), (u+2, y-21, u+16, y-21, u+18, y-6))
    # Forehead, cheek and curved trunk.
    outline = [(634, 294, 680, 222, 759, 240), (836, 234, 865, 342, 811, 409),
               (786, 452, 735, 459, 687, 423), (652, 437, 675, 539, 603, 548),
               (555, 555, 532, 511, 557, 476), (574, 488),
               (564, 521, 606, 523, 608, 476), (612, 428, 603, 351, 620, 330)]
    curve(p, dark, (620, 330), *outline)
    curve(p, stone, (620, 330), outline[0], (825, 250, 824, 387, 767, 424),
          (728, 451, 696, 391, 666, 415), (635, 441, 663, 532, 594, 537),
          (558, 540, 537, 506, 557, 476), *outline[5:])
    curve(p, sun, (620, 330), outline[0], (700, 263), (649, 350),
          (628, 410), (616, 493, 607, 548, 558, 513),
          (613, 531, 601, 464, 608, 430))
    curve(p, edge, (620, 330), outline[0], (693, 250, 649, 301, 620, 330))
    curve(p, sun, (654, 356), (679, 357), (708, 390), (683, 405), (641, 396))
    curve(p, dark, (654, 347), (663, 337, 680, 338, 693, 350),
          (682, 345, 680, 363, 667, 353))
    p.disk(672, 349, 2.5, edge)
    curve(p, shadow, (705, 303), (735, 241, 849, 265, 813, 364),
          (787, 377, 773, 420, 740, 409), (749, 368, 712, 358, 705, 303))
    curve(p, sun, (709, 302), (733, 261, 809, 263, 817, 327),
          (800, 300, 745, 279, 709, 302))
    curve(p, stone, (730, 300), (778, 281, 816, 337, 792, 353),
          (756, 395), (757, 349))
    for y in (376, 394, 414, 435, 457):
        curve(p, shadow, (610, y), (618, y+5, 628, y+6, 638, y+2), width=2)
    # Faceted rock pedestal. No lettering or reconstructed inscriptions.
    p.poly([(509, 634), (554, 580), (638, 544), (759, 574), (836, 591),
            (922, 504), (997, 557), (1023, 634)], shadow)
    p.poly([(509, 634), (554, 580), (638, 544), (747, 574), (645, 572)], sun)
    p.poly([(644, 572), (744, 574), (805, 592), (677, 626)], stone)
    p.poly([(725, 634), (829, 590), (922, 504), (900, 605)], stone)
    p.poly([(829, 590), (922, 504), (888, 562)], sun)
    p.poly([(810, 634), (947, 577), (1023, 634)], dark)


def dhauli():
    p = Poster(34, 'HISTORY')
    p.text(66, 240, 'Which edicts', 93, 700, display=True)
    p.text(66, 338, 'are at Dhauli?', 93, 700, display=True)
    p.text(62, 532, '13', 172, 760, RED)
    p.text(70, 626, 'edicts in all', 69, 650)
    elephant(p)
    p.line([(70, 688), (1010, 688)], TEAL, 2)
    p.text(70, 770, '11 Major Rock Edicts', 54, 710)
    labels = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XIV']
    for i, numeral in enumerate(labels):
        x = 70+86*i
        p.rect(x, 811, 80, 74, TEAL)
        p.text(x+40, 861, numeral, 32, 690, PAPER, 'ms')
    p.text(70, 986, '2 Separate Rock Edicts', 54, 710)
    for i, numeral in enumerate(['I', 'II']):
        x = 844+86*i
        p.rect(x, 929, 80, 74, INK)
        p.text(x+40, 979, numeral, 32, 690, PAPER, 'ms')
    p.line([(70, 1052), (1010, 1052)], TEAL, 2)
    p.text(70, 1146, 'Major Rock Edict XIII is absent.', 54, 700, RED)
    p.footer('Source  /  National Monuments Authority, Dhauli, pp. 8–9')
    return p


def hockey():
    p = Poster(35, 'HOCKEY')
    p.text(65, 234, 'Amit Rohidas', 100, 700, display=True)
    p.text(65, 337, 'and two 200s', 100, 700, display=True)
    blue, navy, orange, gold = '#16689B', '#12355A', '#E95124', '#FFB43D'
    # Streaks of colour behind the hooked end of the stick.
    p.disk(812, 380, 166, '#FFDF9A')
    for i, color in enumerate([gold, orange, blue]):
        y = 332+i*58
        p.poly([(834, y), (1015, y-77), (850, y+22)], color)
    curve(p, navy, (980, 172), (810, 416), (770, 471, 749, 533, 675, 530),
          (616, 528, 582, 463, 594, 401), (599, 375, 642, 371, 651, 405),
          (668, 455, 700, 444, 737, 406), (943, 145), (960, 144, 977, 159, 980, 172))
    curve(p, blue, (964, 178), (782, 423), (748, 476, 710, 511, 656, 494),
          (625, 480, 611, 449, 608, 400), (614, 390, 633, 389, 640, 406),
          (667, 476, 711, 453, 752, 399), (946, 158))
    curve(p, orange, (748, 392), (684, 466, 667, 423, 650, 400),
          (641, 374, 600, 377, 594, 401), (600, 417, 649, 508, 705, 465),
          (762, 413))
    curve(p, gold, (600, 399), (613, 373, 639, 380, 652, 407),
          (671, 440, 691, 445, 718, 423), (659, 489, 652, 384, 600, 399))
    # Wrapped grip.
    p.line([(959, 164), (871, 282)], navy, 46)
    p.disk(959, 164, 23, navy)
    for i in range(11):
        x, y = 945-8*i, 167+11*i
        p.line([(x, y-10), (x+25, y+9)], '#5C95B1', 4)
    p.line([(850, 275), (884, 301)], orange, 15)
    p.line([(842, 286), (876, 312)], gold, 6)
    p.poly([(770, 368), (814, 312), (831, 315)], PAPER)
    # A dimpled white ball with swooping motion lines.
    for i, color in enumerate([orange, gold, TEAL]):
        y = 452+i*35
        p.poly([(77+i*78, y+18), (472, y-12), (496, y+4)], color)
    p.disk(501, 479, 73, navy)
    p.disk(501, 479, 66, '#A3CCD4')
    p.disk(491, 466, 54, '#FFFEF8')
    for radius, count in [(0, 1), (17, 6), (34, 12), (51, 18)]:
        for i in range(count):
            angle = 2*pi*i/count
            x, y = 501+radius*cos(angle), 479+radius*sin(angle)
            p.disk(x, y, 4, '#B5D4D8' if x+y < 1010 else '#6C9BAE')

    for y, date, fixture, first, second, color in [
            (601, '13 January 2023', 'Rourkela  ·  India vs Spain',
             'He scored India’s 200th goal', 'in men’s World Cup hockey.', RED),
            (891, '24 October 2024', 'New Delhi  ·  India vs Germany',
             'He earned his 200th', 'international cap for India.', TEAL)]:
        p.line([(70, y), (1010, y)], color, 3)
        p.text(70, y+67, date, 36, 700, color)
        p.text(1010, y+67, fixture, 34, 620, align='rs')
        p.text(69, y+157, first, 60, 690)
        p.text(69, y+229, second, 60, 690)
    p.footer('Sources  /  FIH and Hockey India')
    return p


def makara():
    from random import Random
    rng = Random(36)
    p = Poster(36, 'CULTURE')
    p.text(64, 227, 'Who is your makar?', 106, 700, display=True)
    p.text(70, 308, 'New rice and friendship in Odisha', 51, 620, TEAL)

    def oval(x, y, rx, ry, color, angle=0):
        a, b = cos(angle), sin(angle)
        n = 92 if rx > 40 else 28
        p.poly([(x+a*rx*cos(2*pi*i/n)-b*ry*sin(2*pi*i/n),
                 y+b*rx*cos(2*pi*i/n)+a*ry*sin(2*pi*i/n)) for i in range(n)], color)

    gold, maize, ochre = '#FFC644', '#FFE99B', '#BD6A18'
    brown, bark, ivory = '#64301C', '#9D4E25', '#FFFEF3'
    # Banana leaves fold around the bowl. Two ripe rice panicles lean in.
    oval(551, 666, 430, 41, '#EFD8AA')
    for sign in [-1, 1]:
        def at(u, v):
            return 540+sign*u, v

        curve(p, TEAL, at(40, 636), (*at(122, 440), *at(283, 429), *at(471, 604)),
              (*at(348, 668), *at(188, 672), *at(40, 636)))
        curve(p, '#629656', at(40, 636), (*at(122, 440), *at(283, 429), *at(471, 604)),
              (*at(344, 537), *at(190, 555), *at(40, 636)))
        curve(p, maize, at(40, 636), (*at(190, 555), *at(344, 537), *at(471, 604)), width=3)
        for i in range(6):
            p.line([at(442-i*16, 593-i*4), at(399-i*25, 627+i*4)], '#96AF57', 3)
        for offset in [0, 42]:
            short = offset > 0 and sign > 0
            controls = ([(130, 426), (242, 387), (334, 405)] if short else
                        [(143, 350+offset), (302, 334+offset), (399, 388+offset)])
            curve(p, ochre, at(78, 562), tuple(v for pair in controls for v in at(*pair)), width=3)
            for j in range(8 if short else 12):
                u = 194+j*18
                v = 361+offset+.0022*(u-297)**2
                for k in (-1, 1):
                    oval(*at(u, v+k*11), 15, 5, gold if k<0 else '#D99324',
                         sign*(k*.77+.0034*(u-297)))
    # Half a coconut, with the fibrous shell visible around the cut face.
    oval(255, 558, 139, 105, brown, .25)
    for i in range(11):
        x = 132+i*11
        curve(p, bark, (x, 516), (x-16, 580, 181+i*8, 624, 228+i*5, 648), width=4)
    for rx, ry, color in [(126, 92, brown), (119, 85, bark), (112, 79, ivory),
                          (77, 49, '#DEC7A0'), (67, 39, '#F2E6C3')]:
        oval(267, 536, rx, ry, color, .35)
    # A curved hand of bananas, tucked behind the rice.
    for i in range(3):
        x, y = 928-22*i, 426+16*i
        curve(p, ochre, (x, y), (x+90, y+181, 850, 676+i*12, 731, 629+i*14),
              (711, 595+i*10), (796, 547, x+14, y+140, x-23, y+12))
        curve(p, gold, (x-3, y), (x+72, y+165, 834, 665+i*11, 730, 622+i*14),
              (714, 589+i*10), (790, 552, x+12, y+132, x-24, y+11))
        curve(p, maize, (x-14, y+7), (x+23, y+136, 836, 599+i*14, 730, 611+i*14),
              (835, 571+i*12, x+7, y+135, x-24, y+10))
        p.line([(x-8, y+17), (x-21, y-5)], brown, 15)
    # Terracotta bowl and curved bands of ornament.
    oval(540, 693, 110, 20, brown)
    curve(p, '#982F20', (286, 521), (313, 759, 767, 759, 794, 521))
    curve(p, '#D54F27', (286, 521), (307, 710, 691, 755, 764, 521))
    oval(540, 522, 255, 69, brown)
    oval(540, 520, 250, 64, gold)
    oval(540, 516, 240, 57, '#D78D3B')
    for lower, length in [(8, 219), (64, 161)]:
        p.line([(540+i, 593+lower-28*(i/length)**2)
                for i in range(-length, length+1)], maize, 4)
    for i in range(-5, 6):
        x = 540+i*35
        y = 629-i*i
        p.poly([(x, y-20), (x+15, y), (x, y+20), (x-15, y)], gold)
        p.disk(x, y, 6, RED)
    # Individual grains drawn across the mound of new rice.
    oval(540, 500, 215, 65, '#F9DE9F')
    for j in range(15):
        y = 438+j*8
        radius = int(213*(1-((y-496)/66)**2)**.5)
        for x in range(540-radius, 540+radius, 13):
            angle = rng.uniform(-1, 1)
            oval(x, y+1, 9, 4, '#D5A865', angle)
            oval(x+1, y-1, 9, 4, rng.choice([ivory, PAPER, '#F9EDC4']), angle)

    p.line([(70, 754), (1010, 754)], TEAL, 2)
    p.text(70, 819, 'Themera, Sambalpur', 49, 740, RED)
    p.text(70, 881, 'Sharing makara chaula can make two', 44, 560)
    p.text(70, 935, 'people lifelong friends.', 44, 560)
    p.text(70, 1025, 'Jagatsinghpur district', 49, 740, RED)
    p.text(70, 1087, 'Villagers exchange it at a temple to', 44, 560)
    p.text(70, 1141, 'pledge friendship.', 44, 560)
    p.footer('Sources  /  OdishaBytes and Jagatsinghpur District Gazetteer')
    return p


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('number', choices=['34', '35', '36'])
    args = parser.parse_args()
    if args.number == '34':
        dhauli().save(ROOT / '34-dhauli', 'Which edicts are at Dhauli?',
                      'National Monuments Authority, Dhauli, pp. 8–9. Original Project Odisha illustration.')
    elif args.number == '35':
        hockey().save(ROOT / '35-amit-rohidas', 'Amit Rohidas and two 200s',
                      'FIH and Hockey India. Original Project Odisha illustration.')
    elif args.number == '36':
        makara().save(ROOT / '36-makara-chaula', 'Who is your makar?',
                      'OdishaBytes and Jagatsinghpur District Gazetteer. Original Project Odisha illustration.')
