"""The other eleven characters. They all share the knight's size and joints, so one set of movements fits everybody.

Parts: body, head, legL, legR, arm (holds the staff), hand (the other arm), and sometimes cape, tail, wingL, wingR.
Everybody looks along -y. Only the look differs: the rules treat all characters the same.
"""
import math

import kit
from kit import cbox
from shapes import *  # noqa: F401,F403
from shapes import dome, limb, part, ramp, smooth, spin


def cone(a, b, r, name, off=0.0, tip=.012, n=8):
    limb([a, tuple((p + q) / 2 for p, q in zip(a, b)), b], [r, r * .62, tip], name, off, n, 3)


def eyes(x, y, z, r=.075, name="dark", shine=True, tall=1.35):
    for s in (-1, 1):
        dome((s * x, y, z), (r, r * .6, r * tall), name, 0, 2)
        if shine:
            dome((s * x + r * .3, y - r * .55, z + r * .5), r * .34, "petal", .2, 1)


def sheet(points, name, off=0.0, n=(0, -.6, .8)):
    """A flat fan of triangles around the first point, such as a wing."""
    a = points[0]
    for b, c in zip(points[1:], points[2:]):
        smooth([a, b, c], [n] * 3, name, off)


def legs(who, name, foot=None, off=-.08, r=.12):
    for s, side in ((-1, "L"), (1, "R")):
        with part(f"{who}.leg{side}", (s * .17, 0, .5)):
            limb([(s * .17, 0, .52), (s * .17, 0, .36), (s * .17, 0, .2)], [r, r * .95, r * .9], name, off)
            dome((s * .17, -.07, .12), (.145, .21, .13), foot or name, off - .06)


def arms(who, name, paw=None, off=0.0, r=.12, glow="mint", wood="wood"):
    with part(f"{who}.arm", (.38, 0, .94)):
        limb([(.36, 0, .92), (.52, -.12, .76), (.50, -.38, .80)], [r, r * .95, r * .85], name, off)
        dome((.50, -.44, .81), r * 1.05, paw or name, off + .06)
        limb([(.50, -.18, .66), (.50, -.60, .90), (.50, -1.02, 1.14)], [.05, .055, .06], wood, .1, 7, 2)
        dome((.50, -1.12, 1.20), .16, glow, 0, 2)
        for a in range(3):
            c, s = math.cos(a * 2.094 + .5) * .15, math.sin(a * 2.094 + .5) * .15
            limb([(.50 + c * .5, -.96, 1.10 + s * .5), (.50 + c * 1.2, -1.10, 1.18 + s * 1.2), (.50 + c * .5, -1.26, 1.28 + s * .5)], [.035, .035, .01], "gold", 0, 5, 2)
    with part(f"{who}.hand", (-.38, 0, .94)):
        limb([(-.36, 0, .92), (-.52, -.08, .74), (-.48, -.30, .66)], [r, r * .95, r * .85], name, off)
        dome((-.48, -.34, .65), r * 1.05, paw or name, off + .06)


def tunic(who, name, off=0.0, belt="gold", wide=1.0):
    with part(f"{who}.body"):
        spin([(.10, .34), (.36 * wide, .38), (.36 * wide, .56), (.31 * wide, .76), (.33 * wide, .92), (.24, 1.05), (.1, 1.12)], name, off, sy=.86)
        if belt:
            spin([(.34 * wide, .60), (.38 * wide, .63), (.37 * wide, .72), (.32 * wide, .75)], belt, .02, sy=.88)


def fur_body(who, name, belly, off=0.0, wide=1.0):
    with part(f"{who}.body"):
        spin([(.10, .30), (.35 * wide, .38), (.40 * wide, .58), (.35 * wide, .82), (.26, 1.02), (.1, 1.12)], name, off, sy=.88)
        dome((0, -.17, .66), (.25 * wide, .23, .29), belly, .06)


def scarf(who, name, off=0.0):
    """Extra pieces of the body."""
    spin([(.26, .98), (.36, 1.02), (.35, 1.12), (.26, 1.15)], name, off, 14)
    limb([(.16, -.26, 1.04), (.24, -.36, .86), (.22, -.38, .64)], [.09, .10, .11], name, off - .04, 7, 3)


def fox():
    fur_body("fox", "autumn", "petal", .04)
    with part("fox.body"):
        scarf("fox", "blue", .04)
    with part("fox.head", (0, 0, 1.08)):
        dome((0, 0, 1.46), (.52, .46, .44), "autumn", .06)
        for s in (-1, 1):
            dome((s * .27, -.24, 1.32), (.24, .24, .20), "petal", -.06)
            cone((s * .30, .02, 1.72), (s * .44, .04, 2.22), .21, "autumn", 0)
            cone((s * .31, -.08, 1.76), (s * .42, -.05, 2.06), .11, "shell", 0)
        cone((0, -.34, 1.34), (0, -.72, 1.32), .17, "petal", -.04, .07)
        dome((0, -.74, 1.35), .075, "dark", 0, 2)
        eyes(.21, -.41, 1.50)
    with part("fox.tail", (0, .28, .56)):
        limb([(0, .24, .54), (.10, .62, .52), (.22, .92, .84), (.16, .98, 1.20)], [.10, .21, .25, .16], "autumn", .02)
        cone((.17, .99, 1.12), (.06, .96, 1.56), .19, "petal", 0)
    legs("fox", "shell", off=.08)
    arms("fox", "autumn", "shell")


def panda():
    fur_body("panda", "petal", "petal", -.12, 1.1)
    with part("panda.body"):
        spin([(.24, .84), (.39, .88), (.36, 1.04), (.2, 1.12)], "shell", .02)
        scarf("panda", "red", .04)
    with part("panda.head", (0, 0, 1.08)):
        dome((0, 0, 1.47), (.57, .50, .47), "petal", -.08)
        for s in (-1, 1):
            dome((s * .41, .04, 1.86), (.19, .13, .19), "shell", .06)
            dome((s * .235, -.40, 1.49), (.15, .11, .18), "shell", .02)
            dome((s * .225, -.49, 1.51), (.055, .05, .075), "petal", .2, 2)
        dome((0, -.46, 1.30), (.17, .12, .12), "petal", .1)
        dome((0, -.575, 1.35), (.075, .05, .05), "dark", 0, 2)
    with part("panda.tail", (0, .34, .54)):
        dome((0, .38, .54), .15, "shell", .04, 2)
    legs("panda", "shell", off=.06, r=.14)
    arms("panda", "shell", off=.05, r=.135, wood="fern")


def frog():
    fur_body("frog", "fern", "bone", .02, 1.12)
    with part("frog.head", (0, 0, 1.08)):
        dome((0, 0, 1.38), (.62, .48, .36), "fern", .08)
        dome((0, -.12, 1.27), (.54, .40, .22), "bone", 0)
        for s in (-1, 1):
            dome((s * .32, -.10, 1.72), (.22, .21, .22), "fern", .1)
            dome((s * .33, -.24, 1.74), (.16, .11, .16), "petal", .1)
            dome((s * .32, -.345, 1.74), (.06, .04, .11), "dark", 0, 2)
        with ramp("dark"):
            for i in range(9):
                a = (i - 4) / 4
                cbox("dark", (a * .38, -.50 + .10 * a * a, 1.36 + .06 * a * a), (.10, .05, .035), (0, 0, 0), .004)
        spin([(.17, 1.70), (.20, 1.72), (.20, 1.82), (.17, 1.83)], "gold", .06, 12, (0, .12, 0))
        for i in range(5):
            a = i / 5 * 6.28318
            cone((.18 * math.cos(a), .12 + .18 * math.sin(a), 1.80), (.23 * math.cos(a), .12 + .23 * math.sin(a), 2.02), .06, "gold", .08)
    legs("frog", "fern", off=-.04, r=.13)
    arms("frog", "fern", off=.04, glow="mint", wood="bark")


def fairy():
    with part("fairy.body"):
        spin([(.50, .30), (.52, .36), (.36, .62), (.24, .86), (.24, .98), (.1, 1.10)], "blue", .16, sy=.92)
        for i in range(8):
            a = i / 8 * 6.28318
            dome((.46 * math.cos(a), .42 * math.sin(a), .33), (.17, .16, .11), "water", .16, 2)
        spin([(.26, .76), (.29, .79), (.27, .87), (.24, .88)], "gold", .06)
    with part("fairy.head", (0, 0, 1.08)):
        dome((0, -.03, 1.44), (.43, .41, .41), "bone", .10)
        dome((0, .07, 1.53), (.50, .44, .43), "gold", .0, keep=lambda m: m.z > .18 or m.y > -.05)
        dome((0, .14, 2.02), (.21, .20, .19), "gold", .06)
        for s in (-1, 1):
            limb([(s * .40, -.12, 1.62), (s * .50, -.12, 1.36), (s * .44, -.10, 1.10)], [.10, .11, .04], "gold", -.02, 8, 3)
            cone((s * .40, 0, 1.46), (s * .70, .06, 1.64), .10, "bone", .06)
            dome((s * .26, -.38, 1.33), (.07, .03, .045), "red", .34, 2)
        for i in range(7):
            a = math.radians(-150 + i * 20)
            dome((.45 * math.cos(a), .42 * math.sin(a), 1.76), .075, "petal" if i % 2 else "error", 0, 2)
        eyes(.17, -.41, 1.46, .07)
    for s, side in ((-1, "L"), (1, "R")):
        with part(f"fairy.wing{side}", (s * .10, .30, .96)):
            sheet([(s * .10, .30, .96), (s * .34, .34, 1.66), (s * .78, .40, 2.00), (s * 1.16, .44, 1.86), (s * 1.10, .42, 1.42), (s * .70, .36, 1.06)], "water", .28)
            sheet([(s * .10, .30, .90), (s * .72, .36, 1.00), (s * .96, .38, .70), (s * .74, .36, .40), (s * .36, .33, .54)], "water", .10)
            limb([(s * .10, .29, .96), (s * .60, .35, 1.52), (s * 1.12, .42, 1.82)], [.035, .03, .015], "petal", 0, 5, 3)
    legs("fairy", "bone", "blue", .06, .09)
    arms("fairy", "bone", off=.08, r=.085, glow="mint", wood="petal")


def bat_wing(who, s, side, name, bone):
    with part(f"{who}.wing{side}", (s * .14, .30, 1.0)):
        tips = [(s * .44, .40, 1.86), (s * 1.02, .48, 1.92), (s * 1.42, .54, 1.30), (s * 1.10, .48, 1.08), (s * .96, .46, .72), (s * .66, .42, .92), (s * .42, .38, .60)]
        sheet([(s * .14, .32, 1.02)] + tips, name, .04)
        limb([(s * .14, .30, 1.02), (s * .44, .37, 1.86), (s * 1.02, .45, 1.92), (s * 1.42, .51, 1.30)], [.075, .06, .045, .012], bone, .04, 7, 3)
        for t in (tips[2], tips[4]):
            limb([(s * .44, .37, 1.86), tuple((a + b) / 2 for a, b in zip((s * .50, .38, 1.80), t)), t], [.045, .035, .012], bone, .02, 6, 2)


def demon():
    fur_body("demon", "red", "red", .02)
    with part("demon.body"):
        spin([(.37, .40), (.41, .46), (.38, .62), (.34, .64)], "shell", .06, sy=.9)
        dome((0, -.36, .60), .085, "gold", .06, 2)
    with part("demon.head", (0, 0, 1.08)):
        dome((0, 0, 1.46), (.50, .45, .45), "red", .06)
        for s in (-1, 1):
            limb([(s * .30, -.06, 1.76), (s * .60, -.06, 1.96), (s * .60, -.14, 2.34)], [.13, .10, .012], "bone", -.02)
            cone((s * .44, .02, 1.48), (s * .82, .10, 1.62), .12, "red", 0)
            dome((s * .19, -.41, 1.50), (.10, .06, .085), "lamp", 0, 2)
            dome((s * .19, -.465, 1.49), (.035, .03, .06), "dark", 0, 2)
            limb([(s * .06, -.44, 1.60), (s * .20, -.45, 1.63), (s * .34, -.38, 1.74)], [.03, .045, .03], "shell", -.1, 6, 2)
            cone((s * .12, -.44, 1.27), (s * .12, -.48, 1.13), .045, "petal", 0)
        with ramp("dark"):
            cbox("dark", (0, -.445, 1.275), (.34, .05, .05), (0, 0, 0), .005)
    for s, side in ((-1, "L"), (1, "R")):
        bat_wing("demon", s, side, "shell", "red")
    with part("demon.tail", (0, .30, .50)):
        limb([(0, .28, .50), (-.10, .62, .34), (-.36, .86, .56), (-.42, .84, .92)], [.08, .07, .055, .04], "red", 0, 8, 3)
        sheet([(-.42, .82, .86), (-.62, .84, .98), (-.42, .82, 1.26), (-.22, .80, .98)], "red", .1)
    legs("demon", "red", "shell")
    arms("demon", "red", glow="error", wood="shell")


def dracula():
    with part("dracula.body"):
        spin([(.10, .34), (.34, .38), (.34, .56), (.29, .76), (.32, .92), (.24, 1.05), (.1, 1.12)], "shell", 0, sy=.86)
        sheet([(0, -.32, .56), (-.15, -.32, .98), (0, -.30, 1.10), (.15, -.32, .98)], "petal", .1, (0, -1, .4))
        dome((0, -.33, 1.00), (.09, .05, .06), "error", 0, 2)
        spin([(.33, .54), (.36, .57), (.35, .64), (.31, .66)], "red", .04, sy=.88)
    with part("dracula.head", (0, 0, 1.08)):
        dome((0, -.02, 1.45), (.43, .42, .44), "steel", .20)
        dome((0, .06, 1.54), (.48, .43, .42), "shell", -.02, keep=lambda m: m.z > .34 + .3 * abs(m.x) * (m.y < 0) or m.y > .12)
        cone((0, -.36, 1.82), (0, -.47, 1.60), .10, "shell", -.02)
        for s in (-1, 1):
            cone((s * .40, .02, 1.44), (s * .62, .08, 1.64), .10, "steel", .16)
            dome((s * .17, -.40, 1.47), (.075, .05, .085), "error", 0, 2)
            limb([(s * .07, -.44, 1.56), (s * .18, -.44, 1.60), (s * .30, -.38, 1.64)], [.025, .035, .02], "shell", -.2, 6, 2)
            cone((s * .08, -.43, 1.27), (s * .08, -.47, 1.15), .036, "petal", .2)
        with ramp("red", .1):
            cbox("matte", (0, -.43, 1.28), (.26, .05, .04), kit.RED, .005)
    with part("dracula.cape", (0, .2, 1.06)):
        nx, nz = 8, 6
        for layer, name, back in ((0, "red", 0), (1, "shell", .05)):
            for k in range(nz):
                for i in range(nx):
                    def at(i, k, back=back):
                        u, t = i / nx - .5, k / nz
                        return (u * (.86 + .66 * t), .22 + back + .32 * t ** 1.2 + .05 * math.cos(u * 16) * t - .55 * u * u, 1.12 - .98 * t - (.10 * abs(math.cos(u * 12.6)) if k == nz else 0))
                    a, b, c, d = at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)
                    m, o = ((-.3, .8, .5) if layer else (0, -.8, .5)), (.12 if i % 2 else 0) - .03 * k
                    smooth([a, b, c], [m] * 3, name, o)
                    smooth([a, c, d], [m] * 3, name, o)
        for s in (-1, 1):                                    # the high collar
            sheet([(s * .12, .20, 1.06), (s * .34, .02, 1.04), (s * .62, .02, 1.56), (s * .40, .26, 1.66), (s * .10, .34, 1.40)], "red", .12, (0, -.7, .6))
            sheet([(s * .12, .24, 1.06), (s * .37, .04, 1.03), (s * .66, .05, 1.57), (s * .42, .31, 1.68), (s * .10, .39, 1.42)], "shell", .06, (s * .4, .6, .6))
    legs("dracula", "shell", "dark", .02)
    arms("dracula", "shell", "steel", .04, glow="error", wood="shell")


def dragon():
    fur_body("dragon", "water", "gold", -.10, 1.08)
    with part("dragon.head", (0, 0, 1.08)):
        dome((0, .02, 1.50), (.48, .46, .43), "water", -.04)
        dome((0, -.44, 1.36), (.31, .34, .22), "water", .02)
        dome((0, -.42, 1.25), (.27, .30, .13), "gold", -.04)
        for s in (-1, 1):
            dome((s * .13, -.74, 1.44), (.05, .04, .04), "dark", 0, 1)
            limb([(s * .24, .16, 1.82), (s * .38, .40, 2.06), (s * .34, .66, 2.12)], [.11, .08, .012], "bone", 0)
            sheet([(s * .42, .06, 1.42), (s * .78, .22, 1.66), (s * .72, .24, 1.40), (s * .76, .22, 1.18)], "autumn", .1)
            dome((s * .28, -.30, 1.66), (.12, .10, .13), "lamp", 0, 2)
            dome((s * .30, -.38, 1.66), (.035, .05, .09), "dark", 0, 2)
        for y, z, h in ((-.12, 1.88, .24), (.16, 1.90, .28), (.40, 1.72, .24)):
            cone((0, y, z), (0, y + .12, z + h), .10, "autumn", .08)
    for s, side in ((-1, "L"), (1, "R")):
        bat_wing("dragon", s, side, "autumn", "water")
    with part("dragon.tail", (0, .30, .52)):
        limb([(0, .22, .54), (.04, .68, .34), (.24, 1.06, .36), (.50, 1.20, .58)], [.23, .17, .11, .03], "water", -.04)
        for x, y, z in ((.02, .56, .54), (.12, .88, .46), (.32, 1.12, .52)):
            cone((x, y, z), (x, y + .08, z + .22), .075, "autumn", .08)
    legs("dragon", "water", "gold", -.10, .14)
    arms("dragon", "water", off=-.04, glow="lamp", wood="bark")


def unicorn():
    fur_body("unicorn", "petal", "petal", -.10)
    with part("unicorn.body"):
        spin([(.34, .44), (.40, .48), (.40, .66), (.35, .70)], "shell", .30, sy=.9)
        spin([(.35, .54), (.41, .56), (.41, .60), (.35, .62)], "gold", .1, sy=.9)
    with part("unicorn.head", (0, 0, 1.08)):
        dome((0, .04, 1.50), (.43, .44, .44), "petal", -.06)
        dome((0, -.40, 1.34), (.27, .30, .24), "petal", -.12)
        dome((0, -.56, 1.30), (.22, .16, .18), "red", .34)
        cone((0, -.24, 1.86), (0, -.46, 2.62), .12, "gold", .1, .014, 10)
        for s in (-1, 1):
            dome((s * .09, -.70, 1.33), (.03, .03, .04), "dark", 0, 1)
            cone((s * .28, .06, 1.82), (s * .40, .06, 2.16), .12, "petal", -.06)
        for i, (y, z, r) in enumerate(((-.18, 1.94, .19), (.12, 2.00, .23), (.38, 1.82, .24), (.50, 1.54, .23), (.48, 1.24, .20), (.40, 1.00, .15))):
            dome((.05 * (-1) ** i, y, z), (r * .8, r, r), ("shell", "blue", "error")[i % 3], .26, 2)
        eyes(.29, -.27, 1.54, .075)
    with part("unicorn.tail", (0, .34, .62)):
        for i, (x, y, z, r) in enumerate(((0, .42, .66, .14), (.04, .62, .60, .18), (0, .76, .42, .18), (-.05, .82, .22, .12))):
            dome((x, y, z), r, ("shell", "error", "blue", "shell")[i], .26, 2)
    legs("unicorn", "petal", "gold", -.16)
    arms("unicorn", "petal", "gold", -.10, glow="error", wood="gold")


def shag(c, r, n, name, off, length=.16, front=True):
    """Tufts of fur over a ball."""
    for i in range(n):
        z = 1 - 2 * (i + .5) / n
        a, q = i * 2.399963, math.sqrt(1 - z * z)
        d = (q * math.cos(a), q * math.sin(a), z)
        if front and d[1] < -.52 and abs(d[0]) < .72:
            continue
        p = [c[k] + d[k] * r[k] for k in range(3)]
        cone(tuple(p), (p[0] + d[0] * length * .7, p[1] + d[1] * length * .7, p[2] + d[2] * length * .5 - length * .75), .10, name, off + (.08 if i % 3 else -.06), .01, 5)


def yeti():
    with part("yeti.body"):
        dome((0, .02, .70), (.48, .40, .46), "petal", -.12)
        shag((0, .02, .70), (.46, .38, .42), 46, "petal", -.10, .2)
    with part("yeti.head", (0, 0, 1.08)):
        dome((0, .04, 1.50), (.55, .47, .50), "petal", -.10)
        shag((0, .04, 1.50), (.52, .44, .47), 54, "petal", -.06, .2)
        dome((0, -.30, 1.44), (.36, .22, .33), "blue", .16)
        for s in (-1, 1):
            limb([(s * .38, .02, 1.84), (s * .60, -.02, 2.00), (s * .62, -.08, 2.22)], [.10, .08, .012], "steel", -.10)
            cone((s * .13, -.50, 1.22), (s * .13, -.53, 1.38), .042, "petal", .2)
        with ramp("dark"):
            cbox("dark", (0, -.505, 1.23), (.38, .05, .055), (0, 0, 0), .005)
        eyes(.15, -.48, 1.52, .065)
        limb([(-.30, -.44, 1.66), (0, -.52, 1.62), (.30, -.44, 1.66)], [.05, .06, .05], "petal", -.1, 7, 3)
    legs("yeti", "petal", "blue", -.14, .16)
    arms("yeti", "petal", "blue", -.10, .16, glow="mint", wood="water")


def phoenix():
    fur_body("phoenix", "red", "lamp", .10)
    with part("phoenix.head", (0, 0, 1.08)):
        dome((0, 0, 1.44), (.44, .42, .42), "red", .14)
        dome((0, -.20, 1.36), (.33, .27, .27), "gold", .08)
        limb([(0, -.40, 1.42), (0, -.66, 1.40), (0, -.74, 1.24)], [.13, .09, .015], "lamp", 0, 8, 3)
        for x, y, z, r, nm in ((0, -.10, 2.38, .13, "lamp"), (-.20, .06, 2.24, .12, "autumn"), (.20, .06, 2.24, .12, "autumn"), (0, .24, 2.20, .13, "error"), (-.13, .36, 1.98, .11, "red"), (.13, .36, 1.98, .11, "red")):
            cone((x * .4, y * .6, 1.76), (x, y, z), r, nm, .08)
        eyes(.20, -.375, 1.52, .07)
    for s, side in ((-1, "L"), (1, "R")):
        with part(f"phoenix.wing{side}", (s * .22, .20, .98)):
            for i, (x, z, nm) in enumerate(((1.24, 1.92, "lamp"), (1.36, 1.56, "autumn"), (1.26, 1.20, "red"), (1.02, .88, "autumn"), (.74, .68, "red"))):
                bx, bz = .30 + .10 * (4 - i) * .5, 1.14 - .06 * i
                sheet([(s * .20, .24, 1.0), (s * bx, .28, bz + .16), (s * (x * .8), .36, z + .10), (s * x, .40, z), (s * (x * .82), .36, z - .16), (s * bx, .28, bz - .12)], nm, .08)
            limb([(s * .20, .22, 1.0), (s * .62, .30, 1.46), (s * 1.06, .36, 1.78)], [.11, .10, .03], "red", .06, 8, 3)
    with part("phoenix.tail", (0, .28, .56)):
        for x, y, z, nm in ((-.42, .92, .52, "autumn"), (.42, .92, .52, "autumn"), (-.20, 1.14, .70, "red"), (.20, 1.14, .70, "red"), (0, 1.24, .92, "lamp")):
            limb([(x * .2, .26, .58), (x * .7, y * .62, z * .62), (x, y, z)], [.07, .11, .02], nm, .08, 7, 3)
    legs("phoenix", "gold", "gold", -.04, .08)
    arms("phoenix", "autumn", "gold", .10, .10, glow="lamp", wood="red")


def minotaur():
    fur_body("minotaur", "bark", "wood", .14, 1.18)
    with part("minotaur.body"):
        spin([(.40, .40), (.47, .46), (.46, .58), (.40, .62)], "red", .06, sy=.9)
        dome((0, -.42, .54), .10, "gold", .08, 2)
        limb([(-.34, -.20, 1.02), (0, -.40, .80), (.38, -.22, .60)], [.05, .055, .05], "wood", -.14, 6, 3)
    with part("minotaur.head", (0, 0, 1.08)):
        dome((0, .02, 1.50), (.48, .44, .42), "bark", .16)
        dome((0, -.40, 1.32), (.33, .28, .24), "wood", .14)
        for s in (-1, 1):
            dome((s * .13, -.65, 1.37), (.05, .04, .05), "dark", 0, 1)
            limb([(s * .36, .02, 1.74), (s * .80, -.02, 1.84), (s * 1.00, -.10, 2.16), (s * .90, -.18, 2.44)], [.15, .14, .09, .012], "bone", .02)
            cone((s * .42, .10, 1.52), (s * .76, .16, 1.40), .11, "bark", .10)
        for i in range(9):
            a = math.pi * i / 8
            dome((.10 * math.cos(a), -.69, 1.25 - .10 * math.sin(a)), .035, "gold", .1, 1)
        for x, y, z in ((0, -.22, 1.92), (-.16, -.12, 1.92), (.16, -.12, 1.92), (0, .06, 1.96)):
            cone((x * .8, y, z - .12), (x * 1.3, y - .16, z + .10), .13, "shell", .04)
        eyes(.21, -.36, 1.58, .065, "error", False, 1)
    with part("minotaur.tail", (0, .32, .56)):
        limb([(0, .30, .56), (.10, .62, .50), (.20, .74, .22)], [.05, .045, .04], "bark", .1, 6, 3)
        dome((.21, .75, .14), (.09, .09, .13), "shell", .04, 2)
    legs("minotaur", "bark", "shell", .06, .15)
    arms("minotaur", "bark", off=.14, r=.155, glow="lamp", wood="steel")


def build():
    for make in (fox, panda, frog, fairy, demon, dracula, dragon, unicorn, yeti, phoenix, minotaur):
        make()
