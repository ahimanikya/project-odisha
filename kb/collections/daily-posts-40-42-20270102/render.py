"""Draw original Project Odisha infographics using Python and Pillow."""
import argparse
from math import cos, pi, sin
from pathlib import Path
from runpy import run_path

ROOT = Path(__file__).resolve().parent
frame = run_path(str(ROOT.parent / 'daily-posts-28-30-20270102' / 'render.py'))
Poster = frame['Poster']
PAPER, INK, TEAL, RED = (frame[k] for k in ('PAPER', 'INK', 'TEAL', 'RED'))


def carrier(p):
    """An illustrative silhouette against a warm coastal sky."""
    from random import Random
    rng = Random(40)
    navy, hull, steel = '#142F41', '#37576C', '#748E9B'
    p.rect(70, 359, 940, 338, '#FFDB96')
    p.disk(768, 479, 99, '#F18A43')
    for x, y, w in [(95, 426, 228), (639, 390, 164), (775, 451, 232), (261, 468, 155)]:
        p.poly([(x, y), (x+w*.25, y-4), (x+w*.63, y-3),
                (x+w, y+4), (x+w*.4, y+5)], '#FFF0BE')
    for x, y, w in [(201, 398, 19), (238, 412, 14), (255, 386, 11)]:
        p.line([(x-w, y-3), (x-6, y), (x, y+6), (x+7, y-1), (x+w, y-3)], INK, 2)
    for i, shade in enumerate(['#24828D', '#136478', '#104961']):
        p.rect(70, 555+i*48, 940, 142-i*48, shade)
    for _ in range(174):
        x, y = rng.randrange(71, 998), rng.randrange(559, 695)
        w = rng.randrange(6, 86)
        shade = '#FFDB96' if 724<x<825 and y<640 else '#66B5B6'
        p.line([(x, y), (min(x+w, 1009), y)], shade, 1.6)
    # Stepped bridge and mast, deliberately simplified.
    p.rect(348, 454, 246, 63, hull)
    p.rect(379, 437, 199, 65, steel)
    p.poly([(405, 445), (439, 392), (450, 445)], navy)
    p.rect(433, 373, 5, 55, navy)
    p.rect(412, 391, 50, 5, navy)
    p.rect(420, 402, 33, 5, navy)
    p.rect(502, 413, 48, 30, hull)
    p.rect(498, 409, 56, 7, navy)
    p.rect(536, 386, 4, 23, navy)
    p.disk(375, 434, 12, PAPER)
    p.rect(373, 443, 5, 15, navy)
    p.disk(567, 424, 9, PAPER)
    p.rect(565, 432, 5, 15, navy)
    for x, y, n in [(362, 451, 13), (451, 429, 9)]:
        p.rect(x-5, y-5, n*17+11, 4, navy)
        p.rect(x, y, n*17, 14, '#B4C4BD')
        for j in range(n):
            p.rect(x+3+17*j, y+2, 13, 8, navy)
    p.rect(350, 469, 226, 6, navy)
    for x in range(390, 570, 18):
        p.rect(x, 479, 9, 6, INK)
    # Flight deck and rising bow above a faceted steel hull.
    p.poly([(119, 497), (770, 497), (850, 490), (968, 467), (938, 508),
            (854, 541), (800, 613), (236, 613), (153, 565)], navy)
    p.poly([(178, 521), (883, 521), (829, 553), (793, 599),
            (236, 599), (174, 557)], hull)
    p.poly([(178, 521), (888, 521), (856, 535), (238, 535)], steel)
    p.poly([(828, 546), (724, 562), (610, 598), (787, 598)], navy)
    p.poly([(120, 497), (770, 497), (850, 490), (969, 467),
            (958, 482), (820, 510), (128, 510)], steel)
    p.line([(118, 496), (770, 496), (850, 489), (968, 466)], navy, 6)
    p.line([(196, 586), (807, 586)], '#B34D31', 6)
    for x in [213, 325, 538, 653]:
        p.rect(x, 529, 83, 22, navy)
        p.rect(x-3, 548, 90, 7, steel)
        p.line([(x+9, 531), (x+9, 547)], hull, 4)
    # Breakers, spray and wake.
    p.poly([(93, 605), (193, 594), (263, 603), (398, 598), (481, 607),
            (702, 604), (777, 593), (814, 571), (810, 586), (841, 578),
            (826, 597), (955, 614), (431, 621)], '#D9F3DE')
    for i in range(43):
        x, y = rng.randrange(112, 914), rng.randrange(608, 645)
        p.line([(x, y), (x+rng.randrange(25, 90), y)],
               '#D9F3DE' if i%3 else '#147082', 3)


def rourkela():
    p = Poster(40, 'INDUSTRY')
    p.text(65, 219, 'Rourkela’s link to', 100, 700, display=True)
    p.text(65, 316, 'INS Vikrant', 100, 700, display=True)
    carrier(p)
    p.text(70, 784, 'SAIL supplied about 30,000 tonnes', 54, 710, RED)
    p.text(70, 846, 'of specialty steel. Three contributors were', 43, 550)
    p.text(70, 913, 'Rourkela, Bhilai and Bokaro.', 51, 715)
    p.line([(70, 964), (1010, 964)], TEAL, 2)
    for y, grade, use in [(1046, 'DMR 249 A', 'Hull and interiors'),
                          (1136, 'DMR 249 B', 'Flight deck')]:
        p.text(70, y, grade, 49, 740, TEAL)
        p.text(464, y, use, 49, 625)
    p.footer('Source  /  Ministry of Steel, 1 September 2022')
    return p


def pintail(p):
    """Original lagoon landscape and adult male Northern Pintail."""
    from random import Random
    rng = Random(41)
    black, brown, white = '#172B32', '#5D3324', '#FFFDF2'

    def shape(color, start, *parts, stroke=0):
        pts = [start]
        for part in parts:
            if len(part) == 2:
                pts.append(part)
                continue
            x0, y0 = pts[-1]
            a, b, c, d, x, y = part
            for k in range(1, 61):
                t, u = k/60, 1-k/60
                pts.append((u**3*x0+3*t*u*u*a+3*t*t*u*c+t**3*x,
                            u**3*y0+3*t*u*u*b+3*t*t*u*d+t**3*y))
        if stroke:
            p.line(pts, color, stroke)
        else:
            p.poly(pts, color)

    p.rect(70, 271, 940, 409, '#FFD79D')
    p.disk(799, 378, 80, '#F28A50')
    for x, y, w in [(525, 342, 192), (765, 321, 194), (111, 375, 93)]:
        shape('#FFEDC1', (x, y), (x+.3*w, y-6), (x+w, y+5), (x+.62*w, y+6))
    for i, hue in enumerate(['#ACAD83', '#568273', '#245D59']):
        ridge = [(x, 412+i*21+18*sin(x/76+i*4)+6*cos(x/24)) for x in range(70, 1011)]
        p.poly(ridge + [(1010, 485), (70, 485)], hue)
    p.rect(70, 471, 940, 209, '#5CB4B0')
    p.rect(70, 495, 940, 185, '#398F93')
    p.rect(70, 581, 940, 99, '#226F7A')
    for _ in range(169):
        x, y = rng.randrange(71, 980), rng.randrange(474, 676)
        width = rng.randrange(8, 76)
        hue = '#FFCC8A' if 735<x<852 else '#99D2C2'
        p.line([(x, y), (min(1009, x+width), y)], hue, 2)
    for i in range(15):
        width = rng.randrange(150, 295)
        h = 590+i*4
        p.line([(503-width, h), (503+width, h)], '#164956', 4)
    # A slender black central tail feather above pale outer feathers.
    shape(black, (577, 514), (748, 496, 848, 437, 951, 413),
          (774, 501), (715, 566), (625, 591))
    shape(white, (648, 511), (754, 488), (827, 467), (731, 518), (685, 540))
    shape('#C79D6A', (660, 521), (793, 489), (734, 550), (657, 567))
    # Breast and neck with an unbroken white stripe up the nape.
    shape(white, (297, 402), (316, 459, 228, 505, 276, 569),
          (335, 640, 626, 631, 709, 557), (649, 479),
          (547, 434, 451, 504, 402, 467), (366, 440, 368, 392, 360, 373))
    shape('#BFC8C2', (393, 467), (485, 489, 661, 417, 744, 531),
          (678, 636, 483, 627, 373, 600), (453, 571, 394, 525, 393, 467))
    for j in range(8):
        shape('#838F87', (431+j*6, 549+j*7), (530, 582+j*5, 622, 552+j*6, 681, 533+j*5),
              stroke=1.8)
    shape('#362A24', (332, 355), (379, 342, 371, 431, 423, 475),
          (403, 472), (363, 468, 365, 395, 340, 396))
    shape(brown, (228, 363), (242, 288, 354, 288, 366, 359),
          (368, 392, 342, 374, 344, 410), (343, 441, 383, 460, 368, 468),
          (313, 464, 328, 428, 263, 411), (245, 405, 237, 388, 228, 363))
    shape('#865035', (228, 363), (242, 295, 337, 293, 357, 344),
          (305, 304, 273, 336, 228, 363))
    shape('#43291D', (245, 391), (285, 412, 311, 400, 344, 388),
          (333, 407, 349, 433, 353, 444), (317, 427, 266, 421, 245, 391))
    shape(black, (230, 358), (198, 379, 174, 381, 150, 398),
          (141, 418, 214, 405, 250, 397))
    shape('#839BA7', (235, 377), (199, 393), (157, 402), (240, 395))
    p.disk(271, 361, 11, '#A06A3B')
    p.disk(271, 361, 8.5, '#12191C')
    p.disk(268, 358, 2.9, white)
    # Long scalloped scapular feathers and dark folded wing.
    shape('#69746F', (429, 487), (499, 444, 652, 487, 763, 481),
          (677, 571, 498, 572, 429, 487))
    shape(black, (519, 498), (637, 489), (777, 478), (665, 519), (590, 532))
    for j in range(4):
        y = 482+j*12
        x = 427+9*j
        shape('#263432', (x, y), (516, y-33, 581, y+18, 691-j*19, y+1),
              (622, y+45, 485, y+5, x, y))
        shape('#E3DFC8', (x, y), (526, y-24, 582, y+24, 691-j*19, y+1),
              (621, y+12, 519, y-32, x, y))
    for dx, y, width in [(-243, 589, 90), (-208, 606, 121), (-115, 618, 254),
                          (144, 597, 107), (186, 580, 119), (-211, 634, 147)]:
        p.line([(500+dx, y), (500+dx+width, y)], '#CEEAD7', 4)


def ducks():
    p = Poster(41, 'WILDLIFE')
    p.text(66, 218, 'Three duck species', 104, 700, display=True)
    pintail(p)
    rows = [('Northern Pintail', 218993), ('Eurasian Wigeon', 153318), ('Gadwall', 143127)]
    counted, total = sum(value for _, value in rows), 1132200

    def indian(n):
        return f'{n//100000},{n//1000%100:02d},{n%1000:03d}'

    p.text(69, 794, f'{counted/total:.1%}', 98, 740, RED)
    p.text(400, 746, 'of Chilika’s January 2026', 44, 640)
    p.text(400, 800, 'bird count', 44, 640)
    p.text(70, 870, f'{indian(counted)} of {indian(total)} birds', 46, 660, TEAL)
    p.line([(70, 904), (1010, 904)], TEAL, 2)
    for i, (name, number) in enumerate(rows):
        p.text(70, 980+i*84, name, 48, 620)
        p.text(1010, 980+i*84, indian(number), 50, 710, align='rs')
    p.footer('Chilika Development Authority  /  The New Indian Express, 19 Jan 2026')
    return p


def terraces(p):
    """Paddy terraces behind curved panicles of ripening rice."""
    p.rect(70, 302, 940, 329, '#FFE2A4')
    p.disk(774, 392, 67, '#F58547')
    for x, y, w in [(107, 349, 160), (703, 349, 114), (815, 364, 169)]:
        p.poly([(x, y), (x+w*.42, y-7), (x+w, y+3), (x+w*.59, y+5)], PAPER)
    for j, color in enumerate(['#9DAF88', '#55887A', '#2A6859']):
        points = [(x, 394+j*35+23*sin(x/62+2*j)+14*cos(x/37+j)) for x in range(70, 1011)]
        p.poly(points+[(1010, 631), (70, 631)], color)
    for i, (crop, bund) in enumerate([('#AEB755', '#557640'), ('#CCD262', '#567438'),
                                       ('#D8B64B', '#7D782D'), ('#9EA543', '#456937'),
                                       ('#E7BD50', '#78672C'), ('#BFB34A', '#466036')]):
        points = [(x, 470+i*24+19*sin(x/137+i*.54)+8*cos(x/54+i*.4))
                  for x in range(70, 1011)]
        p.poly(points+[(1010, 631), (70, 631)], crop)
        p.line(points, bund, 7)
        p.line([(x, y-4) for x, y in points], '#EFE294', 2)
    for x, y, w in [(764, 457, 61), (824, 458, 42)]:
        p.rect(x, y-22, w, 22, '#FFF0BF')
        p.rect(x+w*.61, y-17, w*.22, 17, '#73332B')
        p.poly([(x-8, y-21), (x+6, y-37), (x+w-9, y-37), (x+w+9, y-21)], '#B14827')
    for x, y, r in [(748, 459, 18), (875, 455, 13), (899, 465, 21)]:
        p.line([(x, y), (x, y-50)], '#583B20', 4)
        p.disk(x, y-44, r, TEAL)
        p.disk(x-3, y-49, r*.69, '#54834B')
    # Shaded foreground and long tapered blades.
    p.poly([(70, 405), (237, 398), (437, 441), (559, 557),
            (808, 631), (70, 631)], '#184E46')
    for j in range(17):
        x = 78+j*15
        reach = (278+117*sin(j*2.8))*(j/16)**.8
        lift = 98+79*cos(j*3.44)
        for width, color in [(1, '#54833F'), (.3, '#98AE4D')]:
            p.poly([(x, 631), (x+.43*reach, 631-lift*.8),
                    (x+reach, 631-lift), (x+.43*reach+45*width, 631-lift*.64),
                    (x+23*width, 631)], color)

    def grain(x, y, angle, size, tone):
        # A tapered husk with a highlight on one side and an extended tip.
        a, b = cos(angle), sin(angle)

        def at(t, sign):
            w = size*.199*sin(pi*t)**.83*sign
            return x+size*t*a-w*b, y+size*t*b+w*a

        p.line([at(0, 0), (x+1.21*size*a, y+1.21*size*b)], '#DF9736', 1.5)
        for side, fill in [(1, tone), (-1, '#FFDF7D')]:
            p.poly([at(i/20, side) for i in range(21)], fill)

    def panicle(base, peak_x, peak_y, length, sag):
        stem = [(base+(peak_x-base)*t/100, peak_y+(631-peak_y)*(1-t/100)**2)
                for t in range(101)]
        p.line(stem, '#BD8528', 7)
        p.line([(x-2, y) for x, y in stem], '#FFDA63', 2.5)
        p.line([(peak_x+length*j/90, peak_y+sag*(j/90)**1.78)
                for j in range(91)], '#F1AC35', 4)
        for i in range(10):
            t = i/10
            x, y = peak_x+t*length, peak_y+sag*t**1.78
            end = 3 if i<7 else 2
            tilt = .46+t*.53
            for j in range(end):
                u, v = x+j*15*cos(tilt), y+j*20*sin(tilt)+j*j*1.8
                p.line([(x, y), (u, v)], '#E5B551', 2)
                grain(u, v, 1.47+.21*cos(i*2+j), 24, '#EE9E22')
                grain(u+2, v-3, .14+.48*t+.24*j, 24, '#E59A23')
            grain(x-5, y, -.48+t*.75, 22, '#EA9C21')

    panicle(97, 254, 353, 276, 59)
    panicle(189, 362, 453, 261, 86)
    panicle(79, 162, 465, 161, 80)


def koraput():
    p = Poster(42, 'AGRICULTURE')
    p.text(65, 214, 'Tulasa Ghiuria', 106, 700, display=True)
    p.text(70, 269, 'Nuaguda, Koraput', 43, 640, TEAL)
    terraces(p)
    p.text(70, 712, 'A 2022 profile credits her with conserving', 44, 590)
    p.text(70, 788, 'more than 70', 65, 740, RED)
    p.text(488, 788, 'indigenous rice varieties.', 42, 635)
    p.line([(70, 842), (1010, 842)], TEAL, 2)
    p.text(70, 914, 'Three varieties she grew', 50, 730, TEAL)
    for i, (name, area) in enumerate([('Dangarbasumati', '2 acres'),
                                      ('Machhakanta', '2 acres'),
                                      ('Kalajeera', '1 acre')]):
        p.text(70, 994+i*77, name, 47, 570)
        p.text(1010, 994+i*77, area, 47, 710, align='rs')
    p.footer('Source  /  Sambad, 26 July 2022, via MSSRF')
    return p


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('number', choices=['40', '41', '42'])
    args = parser.parse_args()
    if args.number == '40':
        rourkela().save(ROOT / '40-rourkela-steel', 'Rourkela’s link to INS Vikrant',
                        'Ministry of Steel, 1 September 2022. Original Project Odisha illustration.')
    elif args.number == '41':
        ducks().save(ROOT / '41-chilika-ducks', 'Three duck species',
                     'Chilika Development Authority and The New Indian Express, 19 Jan 2026. Original Project Odisha illustration.')
    elif args.number == '42':
        koraput().save(ROOT / '42-koraput-rice', 'Tulasa Ghiuria, Nuaguda, Koraput',
                       'Sambad, 26 July 2022, via MSSRF. Original Project Odisha illustration.')
