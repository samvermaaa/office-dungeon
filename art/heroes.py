"""The knight, from Repo Dungeon, and the shadow everybody stands on."""
import math

from mathutils import Vector

import kit
from kit import K, R, arch, arcblock, branch_emblem, cbox, chest, crate, ico, lathe, pillar, poly, pot, tube, wall  # noqa: F401
from shapes import *  # noqa: F401,F403


# ---------------------------------------------------------------- characters, drawn for about 45 pixels tall
def hero():
    with part("hero.body"):
        spin([(.10, .34), (.37, .38), (.35, .56), (.29, .76), (.33, .92), (.25, 1.05), (.1, 1.12)], "blue", .04, sy=.86)
        spin([(.33, .62), (.37, .65), (.355, .75), (.31, .78)], "gold", .02, sy=.88)
        for s in (-1, 1):
            dome((s * .37, 0, .98), (.2, .21, .17), "steel", .02)
    with part("hero.head", (0, 0, 1.08)):
        spin([(.20, 1.02), (.45, 1.08), (.53, 1.26), (.53, 1.48), (.45, 1.74), (.27, 1.91), (.0, 1.97)], "steel", .02)
        spin([(.46, 1.03), (.55, 1.06), (.56, 1.16), (.50, 1.20)], "gold", 0)
        with ramp("dark"):
            arcblock("dark", 0, 0, .40, .56, -148, -32, 1.30, 1.56, (0, 0, 0), .02, 0)
        for s in (-1, 1):
            a = math.radians(-90 + s * 21)
            with K.at(.565 * math.cos(a), .565 * math.sin(a), 1.43, rz=s * 21):
                cbox("mint", (0, 0, 0), (.13, .05, .17), (1, 1, 1), .01)
        cbox("metal", (0, -.50, 1.68), (.11, .12, .26), kit.GOLD, .03, rot=(-14, 0, 0))
        n, out, inn = 14, [], []
        for i in range(n + 1):
            f, h = math.radians(-34 + 158 * i / n), .30 * math.sin(math.pi * (i + 1.4) / (n + 2.6)) ** .7 + (.035 if i % 2 else 0)
            out.append((math.sin(f) * (.50 + h), 1.45 + math.cos(f) * (.52 + h)))
            inn.append((math.sin(f) * .46, 1.45 + math.cos(f) * .48))
        with K.at(rz=90), ramp("red", .06):
            poly("cloth", out + inn[::-1], -.10, .10, (0, 0, 0))
    with part("hero.cape", (0, .2, 1.06)):
        nx, nz = 6, 6
        for k in range(nz):
            for i in range(nx):
                def at(i, k):
                    u, t = i / nx - .5, k / nz
                    return (u * (.62 + .5 * t), .25 + .34 * t ** 1.3 + .06 * math.cos(u * 13) * t - .2 * abs(u), 1.08 - .86 * t)
                o = (-.16 if i % 2 else .02) - .04 * k
                a, b, c, d = at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)
                m = (-.3, .8, .5)
                smooth([a, b, c], [m] * 3, "red", o)
                smooth([a, c, d], [m] * 3, "red", o)
    for s, nm in ((-1, "hero.legL"), (1, "hero.legR")):
        with part(nm, (s * .16, 0, .5)):
            limb([(s * .16, 0, .52), (s * .16, 0, .36), (s * .16, 0, .2)], [.12, .11, .10], "steel", -.10)
            dome((s * .16, -.07, .12), (.14, .21, .13), "steel", -.24)
    with part("hero.arm", (.40, 0, .96)):
        limb([(.40, 0, .94), (.54, -.10, .76), (.50, -.38, .78)], [.12, .11, .10], "steel", .02)
        dome((.50, -.44, .79), .13, "steel", -.12)
        with K.at(.50, -.46, .80, rx=38, ry=8):
            cbox("metal", (0, 0, -.16), (.11, .11, .13), kit.GOLD, .02)
            cbox("metal", (0, 0, .15), (.46, .12, .11), kit.GOLD, .03)
            for sx, o in ((-1, .30), (1, -.02)):
                pts = [(0, .2), (sx * .135, .2), (sx * .135, 1.08), (0, 1.42)]
                for y in (-.03, .03):
                    q = [(x, y, z) for x, z in pts]
                    smooth([q[0], q[1], q[2]], [(-.6, -.6, .8)] * 3, "steel", o)
                    smooth([q[0], q[2], q[3]], [(-.6, -.6, .8)] * 3, "steel", o)
    with part("hero.shield", (-.40, 0, .94)):
        limb([(-.40, 0, .94), (-.52, -.12, .76), (-.42, -.36, .74)], [.12, .11, .10], "steel", .02)
        with K.at(-.42, -.50, .70, rz=-16):
            o = [(-.36, .36), (0, .43), (.36, .36), (.35, -.04), (.21, -.35), (0, -.54), (-.21, -.35), (-.35, -.04)]
            poly("metal", o, -.05, .03, kit.GOLD)
            with ramp("blue", .05):
                poly("cloth", [(x * .78, z * .78) for x, z in o], -.09, 0, (0, 0, 0))
            for x, z, w, h in ((-.08, -.02, .07, .40), (.05, .03, .20, .07), (.12, .10, .07, .14), (-.08, .19, .13, .11), (-.08, -.22, .13, .11), (.12, .19, .13, .11)):
                cbox("metal", (x, -.11, z), (w, .04, h), kit.GOLD, .008)


def orb():
    with piece("orb"):
        dome((0, 0, .55), .34, "error", sub=2)
        dome((.12, -.16, .70), .20, "petal", .1, 2)


def shadows():
    for name, a, b in (("shade.hero", .92, .70), ("shade.orb", .40, .32)):
        with piece(name):
            blob(0, 0, a, b)


def build():
    for make in (hero, orb, shadows):
        make()
