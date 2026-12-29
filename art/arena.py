"""Scenery for the two new maps, and what lies on the ground to pick up."""
import math

import kit
from kit import K, R, cbox, crate, ico, lathe, pillar, poly  # noqa: F401
from shapes import *  # noqa: F401,F403
from shapes import P, UPZ, blob, dome, limb, piece, ramp, smooth, spin


def spike(x, y, h, w, lean=(0, 0)):
    with K.at(x, y, 0, rx=lean[0], ry=lean[1]):
        with ramp("water", .02):
            lathe("matte", [(w * .85, -.1), (w, h * .45)], 6, (0, 0, 0))
        with ramp("water", .22):
            lathe("matte", [(w, h * .45), (w * .62, h * .78), (0, h)], 6, (0, 0, 0))


def snow(c, r, off=-.05):
    dome(c, r, "petal", off, 2)


def ice():
    for k, n, q in (("a", 7, 1.0), ("b", 5, .74)):
        with piece(f"ice_spike_{k}"):
            for i in range(n):
                a, d = 6.28318 * i / n + R.uniform(-.3, .3), 0 if i == 0 else R.uniform(.45, .8) * q
                spike(math.cos(a) * d, math.sin(a) * d, (2.5 if i == 0 else R.uniform(1.0, 1.7)) * q, (.40 if i == 0 else R.uniform(.22, .32)) * q, (math.sin(a) * -18 * (i > 0), math.cos(a) * 22 * (i > 0)))
            snow((0, 0, .05), (1.0 * q, 1.0 * q, .22))
    with piece("ice_block"):
        with ramp("water", .06):
            cbox("matte", (0, 0, .62), (1.25, 1.25, 1.25), (0, 0, 0), .09, .02)
        with ramp("water", .34):
            for x, z, w in ((-.22, .86, .34), (.18, .40, .24)):
                cbox("matte", (x, -.64, z), (w, .03, .09), (0, 0, 0), .01, rot=(0, -38, 0))
                cbox("matte", (-.64, x, z), (.03, w, .09), (0, 0, 0), .01, rot=(38, 0, 0))
        snow((0, 0, 1.24), (.70, .70, .17))
        snow((-.45, -.45, 1.18), (.28, .28, .16))
    with piece("ice_wall"):
        for i in range(4):
            h = (1.7, 2.1, 1.9, 1.5)[i]
            with ramp("water", (.02, .12, .05, .14)[i]):
                cbox("matte", (-1.65 + i * 1.1, R.uniform(-.06, .06), h / 2), (1.06, .95, h), (0, 0, 0), .10, .03)
            with ramp("water", .36):
                cbox("matte", (-1.75 + i * 1.1, -.50, h * .62), (.42, .03, .10), (0, 0, 0), .01, rot=(0, -40, 0))
            snow((-1.65 + i * 1.1, 0, h), (.60, .54, .20))
        for x in (-2.0, .3, 1.9):
            snow((x, -.6, .05), (.6, .36, .24))
    with piece("pine_snow"):
        with ramp("bark", 0):
            lathe("wood", [(.30, -.1), (.22, 1.0)], 8, (0, 0, 0))
        for i, (z, r, h) in enumerate(((.65, 1.25, 1.35), (1.45, 1.0, 1.25), (2.2, .72, 1.25))):
            with ramp("leaf", .02 + .05 * i):
                lathe("matte", [(r, z), (r * .5, z + h * .55), (.04, z + h)], 9, (0, 0, 0), vary=0)
            for k in range(7):
                a = 6.28318 * k / 7 + i
                snow((math.cos(a) * r * .72, math.sin(a) * r * .72, z + h * .26), (r * .30, r * .30, .17))
        snow((0, 0, 3.30), (.24, .24, .26))
        snow((0, 0, .02), (1.0, 1.0, .16))
    with piece("snowman"):
        snow((0, 0, .52), (.78, .78, .64), -.12)
        snow((0, 0, 1.36), (.54, .54, .48), -.08)
        snow((0, 0, 2.02), (.40, .40, .37), -.04)
        # the face looks at the viewer, along (1, -1)
        with K.at(rz=45):
            limb([(0, -.36, 2.02), (0, -.62, 2.00), (0, -.84, 1.96)], [.08, .05, .01], "autumn", .1, 7, 2)
            for s in (-1, 1):
                dome((s * .14, -.35, 2.14), .055, "dark", 0, 1)
                limb([(s * .46, 0, 1.46), (s * .86, -.10, 1.72), (s * 1.12, -.12, 1.98)], [.05, .045, .02], "bark", .06, 5, 2)
            for z in (1.52, 1.28):
                dome((0, -.52, z), .06, "dark", 0, 1)
            spin([(.34, 1.68), (.46, 1.72), (.45, 1.84), (.32, 1.88)], "red", .06, 14)
            limb([(.22, -.38, 1.76), (.30, -.52, 1.52), (.28, -.56, 1.28)], [.09, .10, .11], "red", .02, 7, 2)
        with ramp("shell", .04):
            lathe("matte", [(.52, 2.30), (.52, 2.38), (.32, 2.39), (.30, 2.86), (0, 2.88)], 12, (0, 0, 0))
    with piece("snow_heap_a"):
        for _ in range(5):
            u, v = R.uniform(-.8, .8), R.uniform(-.4, .4)
            snow(P(u, v, 0), (R.uniform(.4, .8), R.uniform(.4, .8), R.uniform(.12, .3)), R.uniform(-.12, 0))
    with piece("ice_cliff"):                                 # the back wall of the cave
        for i in range(7):
            h = R.uniform(3.2, 5.6)
            with ramp("water", R.uniform(-.34, -.16)):
                p = P(-3 + i * 1.0, R.uniform(-.5, .5))
                ico("matte", (p.x, p.y, h * .3), (1.0, 1.0, h * .75), (0, 0, 0), 1, .16)
            q = P(-3 + i * 1.0, -.2)
            snow((q.x, q.y, h * 1.0), (.7, .7, .24), -.12)


def castle():
    with piece("castle_wall"):
        for row in range(4):
            for i in range(-3, 4):
                x = i * .72 + (.18 if row % 2 else -.18)
                if abs(x) < 2.35:
                    cbox("matte", (x, R.uniform(-.03, .03), .24 + row * .46), (.69, .82, .43), kit.STONE_L if (i + row) % 3 else kit.STONE, .05, .02)
        cbox("matte", (0, 0, 1.94), (4.9, 1.0, .20), kit.STONE_L, .05, .01)
        for x in (-1.95, -.65, .65, 1.95):
            cbox("matte", (x, 0, 2.24), (.66, .92, .44), kit.STONE, .06, .02)
        with ramp("red", .05):
            poly("cloth", [(-.42, 1.80), (.42, 1.80), (.42, .74), (0, .44), (-.42, .74)], -.48, -.44, (0, 0, 0))
        with ramp("gold", .08):
            poly("cloth", [(-.24, 1.30), (0, 1.12), (.24, 1.30), (.10, .98), (0, .86), (-.10, .98)], -.52, -.49, (0, 0, 0))
    with piece("castle_pillar"):
        cbox("matte", (0, 0, .18), (1.5, 1.5, .36), kit.STONE, .07, .02)
        lathe("matte", [(.62, .34), (.52, .56), (.50, 2.4), (.64, 2.62)], 10, kit.STONE_L)
        cbox("matte", (0, 0, 2.76), (1.4, 1.4, .30), kit.STONE, .06, .02)
        with K.at(rz=45), ramp("lamp"):
            cbox("fire", (0, -.70, 1.72), (.20, .20, .30), (1, 1, 1), .03)
        with K.at(rz=45), ramp("steel", -.2):
            cbox("matte", (0, -.62, 1.50), (.30, .32, .10), kit.STONE, .02)
        limb([(.72, -.72, 2.92), (.72, -.72, 3.00)], [.1, .02], "stone", 0, 6, 1)
    with piece("coffin"):
        shape = [(-.42, -1.25), (.42, -1.25), (.68, .45), (.40, 1.25), (-.40, 1.25), (-.68, .45)]
        for k, z0, z1, nm, off in ((1.0, 0, .52, "wood", -.16), (1.06, .52, .66, "wood", .02), (.72, .66, .74, "wood", .14)):
            top, low = [(x * k, y * k, z1) for x, y in shape], [(x * k, y * k, z0) for x, y in shape]
            n = len(shape)
            for i in range(n):
                j = (i + 1) % n
                e = (shape[j][1] - shape[i][1], shape[i][0] - shape[j][0], 0)
                smooth([low[i], low[j], top[j]], [e] * 3, nm, off - .1)
                smooth([low[i], top[j], top[i]], [e] * 3, nm, off - .1)
            for i in range(1, n - 1):
                smooth([top[0], top[i], top[i + 1]], [(0, 0, 1)] * 3, nm, off)
        with ramp("gold", .06):                              # a small bat on the lid
            for s in (-1, 1):
                for a, b, c in (((0, .30), (s * .40, .50), (s * .24, .14)), ((0, .30), (s * .24, .14), (0, .05))):
                    smooth([(a[0], a[1], .77), (b[0], b[1], .77), (c[0], c[1], .77)], [(0, 0, 1)] * 3, "gold", .06)
    with piece("candles"):
        with ramp("steel", -.18):
            lathe("matte", [(.38, 0), (.34, .10), (.07, .18), (.06, 1.15)], 9, (0, 0, 0))
        with K.at(rz=45):
            limb([(-.42, 0, 1.34), (-.36, 0, 1.08), (0, 0, 1.0), (.36, 0, 1.08), (.42, 0, 1.34)], [.05] * 5, "steel", -.14, 6, 3)
            for x, z in ((-.42, 1.34), (0, 1.22), (.42, 1.34)):
                limb([(x, 0, z), (x, 0, z + .34)], [.085, .08], "bone", .1, 8, 1)
                limb([(x, 0, z + .36), (x, 0, z + .48), (x, 0, z + .66)], [.05, .08, .01], "lamp", 0, 6, 2)
    with piece("throne"):
        with K.at(rz=45):
            cbox("matte", (0, 0, .16), (3.0, 2.2, .32), kit.STONE, .06, .02)
            cbox("matte", (0, .1, .44), (2.4, 1.7, .26), kit.STONE_L, .06, .02)
            with ramp("wood", -.14):
                cbox("matte", (0, .15, .92), (1.5, 1.1, .72), (0, 0, 0), .05)
                poly("matte", [(-.80, .6), (.80, .6), (.86, 2.7), (.46, 3.0), (0, 3.45), (-.46, 3.0), (-.86, 2.7)], .52, .74, (0, 0, 0))
                for s in (-1, 1):
                    cbox("matte", (s * .80, -.02, 1.22), (.26, 1.2, .52), (0, 0, 0), .05)
            with ramp("red", .06):
                cbox("matte", (0, .02, 1.32), (1.2, .9, .16), (0, 0, 0), .06)
                poly("cloth", [(-.55, 1.4), (.55, 1.4), (.58, 2.55), (0, 2.95), (-.58, 2.55)], .44, .52, (0, 0, 0))
            for x, z in ((-.86, 2.80), (.86, 2.80), (0, 3.52)):
                dome((x, .62, z), .13, "gold", .08, 2)
            for s in (-1, 1):
                dome((s * .80, -.64, 1.46), .14, "gold", .08, 2)
    with piece("gargoyle"):
        cbox("matte", (0, 0, .42), (1.35, 1.35, .84), kit.STONE, .08, .02)
        cbox("matte", (0, 0, .90), (1.55, 1.55, .18), kit.STONE_L, .05, .02)
        with K.at(0, 0, .96, rz=45):
            dome((0, .06, .42), (.42, .38, .44), "steel", -.26)
            dome((0, -.14, .98), (.32, .30, .29), "steel", -.20)
            for s in (-1, 1):
                limb([(s * .18, -.08, 1.18), (s * .32, -.04, 1.42), (s * .30, -.12, 1.62)], [.08, .06, .01], "steel", -.12, 7, 2)
                dome((s * .13, -.40, 1.02), .06, "error", 0, 1)
                limb([(s * .30, -.14, .52), (s * .34, -.38, .30), (s * .26, -.46, .04)], [.12, .11, .10], "steel", -.22, 8, 2)
                pts = [(s * .20, .26, .62), (s * .46, .34, 1.44), (s * 1.02, .38, 1.52), (s * 1.10, .38, .92), (s * .74, .36, .84), (s * .60, .34, .46)]
                for b, c in zip(pts[1:], pts[2:]):
                    smooth([pts[0], b, c], [(0, -.6, .8)] * 3, "steel", -.24)
                    smooth([(x, y + .05, z) for x, y, z in (pts[0], b, c)], [(0, .6, .6)] * 3, "steel", -.34)
    with piece("castle_back"):                               # a tall wall with a window, for the far side. It runs along the screen.
        with K.at(rz=45):
            for row in range(8):
                for i in range(-3, 4):
                    x = i * 1.0 + (.25 if row % 2 else -.25)
                    if abs(x) < 1.0 and 2 <= row <= 5:
                        continue
                    if abs(x) < 3.1:
                        cbox("matte", (x, 0, .34 + row * .66), (.97, .9, .63), kit.STONE_L if (i + row) % 3 else kit.STONE, .05, .03)
            with ramp("error", 0):
                cbox("ruby", (0, .1, 2.95), (1.9, .1, 2.7), (1, 1, 1), .01)
            with ramp("shell", -.1):
                for x in (-.48, 0, .48):
                    cbox("matte", (x, .02, 2.95), (.09, .10, 2.7), (0, 0, 0), .01)
                for z in (2.2, 3.0, 3.8):
                    cbox("matte", (0, .02, z), (1.9, .10, .09), (0, 0, 0), .01)
            for x in (-2.6, -1.3, 0, 1.3, 2.6):
                cbox("matte", (x, 0, 5.85), (.8, .95, .55), kit.STONE, .06, .02)


def gifts():
    with piece("gift_heart"):
        with K.at(0, 0, .55, rz=45):
            for s in (-1, 1):
                dome((s * .20, 0, .20), (.27, .20, .27), "error", 0, 2)
            limb([(0, 0, .12), (0, 0, -.12), (0, 0, -.38)], [.40, .27, .02], "error", 0, 10, 3)
            dome((-.24, -.16, .28), (.09, .06, .10), "petal", .2, 1)
    with piece("gift_triple"):
        with K.at(0, 0, .55, rz=45):
            for i in range(3):
                a = math.radians(90 + i * 120)
                dome((.30 * math.cos(a), 0, .30 * math.sin(a)), .21, "mint", 0, 2)
                dome((.30 * math.cos(a) - .06, -.15, .30 * math.sin(a) + .07), .06, "petal", .2, 1)
            for i in range(3):
                a, b = math.radians(90 + i * 120), math.radians(210 + i * 120)
                limb([(.30 * math.cos(a), .02, .30 * math.sin(a)), (.30 * math.cos(b), .02, .30 * math.sin(b))], [.06, .06], "gold", .08, 6, 1)
    with piece("gift_long"):
        with K.at(0, 0, .55, rz=45, ry=38):
            limb([(0, 0, -.62), (0, 0, .30)], [.055, .055], "wood", .1, 7, 1)
            limb([(0, 0, .22), (0, 0, .42), (0, 0, .86)], [.10, .18, .01], "water", .3, 6, 2)
            for s in (-1, 1):
                for z in (-.60, -.42):
                    smooth([(0, 0, z), (s * .20, 0, z - .14), (0, 0, z + .16)], [(0, -1, .3)] * 3, "red", .1)
    with piece("gift_blast"):
        with K.at(0, 0, .52, rz=45):
            dome((0, 0, 0), .40, "shell", .02)
            dome((-.13, -.29, .15), (.10, .07, .10), "petal", .1, 1)
            spin([(.12, .36), (.13, .38), (.13, .48), (0, .49)], "steel", 0, 10)
            limb([(0, 0, .46), (.10, 0, .62), (.24, 0, .66)], [.035, .035, .03], "bone", 0, 6, 2)
            dome((.27, 0, .68), .12, "lamp", 0, 2)
    with piece("shade.gift"):
        blob(0, 0, .42, .32)


def build():
    ice()
    castle()
    gifts()
