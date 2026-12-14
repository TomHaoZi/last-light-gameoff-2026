"""Fitted wardrobe for the recollection. Local origin is the worker head bone.
A mostly cloth set. The folds, binding and badge are built in millimetres.
"""

import sys
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from last_light_fabrication import (
    Y,
    assembly,
    box,
    material,
    part,
    path,
    publish,
    rgb,
    spin,
    swatch,
)

for name, colour in [
    ("twill", "193141"),
    ("denim", "233e4d"),
    ("braid", "3a5360"),
    ("topstitch", "79827d"),
    ("hair", "241915"),
    ("umberhair", "35251e"),
    ("temple", "49312a"),
    ("ash", "544239"),
]:
    swatch[name] = ("Soft", material(name, rgb(colour), 0.76, 0.013), rgb(colour))


def surface(name, finish, rings, closed=False):
    n = len(rings[0])
    faces = []
    for i in range(len(rings) - 1):
        for j in range(n if closed else n - 1):
            a = i * n + j
            b = i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    part(name, finish, [p for ring in rings for p in ring], faces, smooth=True)


def angles(n):
    return [i * tau / n for i in range(n)]


# An eight-panel service cap. Leave clearance above the brows, with the
# rear band lower than the front. Coordinates come from the actual skin.
assembly("GaryCap")


def crown(theta, height, w, d):
    a = 1 + 0.014 * cos(8 * theta + 0.16) + 0.011 * sin(5 * theta + height * 17)
    return w * a * sin(theta), height + 0.009 * cos(theta), 0.013 + d * a * cos(theta)


profile = [
    (0.066, 0.088, 0.108),
    (0.066, 0.096, 0.117),
    (0.072, 0.097, 0.121),
    (0.092, 0.098, 0.121),
    (0.104, 0.099, 0.121),
    (0.119, 0.095, 0.115),
    (0.142, 0.083, 0.099),
    (0.164, 0.063, 0.075),
    (0.177, 0.032, 0.043),
    (0.182, 0.009, 0.012),
    (0.182, 0.0007, 0.0008),
]
surface("Pinched twill crown", "twill", [[crown(t, *row) for t in angles(56)] for row in profile], True)
for h, rad, colour in [(0.068, 0.003, "denim"), (0.076, 0.00085, "topstitch"), (0.093, 0.002, "braid")]:
    path("Rolled edge", colour, [crown(t, h, 0.097, 0.121) for t in angles(56)], rad, 6, True)
for t in angles(8):
    path(
        "Felled radial seam",
        "braid",
        [crown(t + pi / 8, h, w + 0.001, d + 0.001) for h, w, d in profile[3:]],
        0.0013,
        5,
    )
spin(
    "Crown button",
    "denim",
    (0, 0.181, 0.012),
    [(-0.002, 0.007), (0, 0.009), (0.004, 0.007), (0.006, 0.002)],
    Y,
    16,
)


def brim(u, v, y=0):
    a = u * 1.26
    return (
        0.097 * sin(a) * (1 + 0.077 * v),
        0.091 - 0.007 * u * u - 0.013 * v - 0.007 * v * v + y,
        0.017 + 0.117 * cos(a) + (0.082 - 0.064 * u * u) * v,
    )


xx = [-1 + i / 16 for i in range(33)]
for h, colour in [(0, "denim"), (-0.005, "ink")]:
    surface("Pressed visor", colour, [[brim(x, v, h) for x in xx] for v in [-0.11, 0.15, 0.44, 0.75, 1.0]])
path("Bound peak", "twill", [brim(x, 1, -0.0025) for x in xx], 0.0036, 8)
for v in [0.8, 0.91]:
    path("Peak stitch", "braid", [brim(x, v, 0.0004) for x in xx], 0.00068, 4)
for s in [-1, 1]:
    path("Folded peak sides", "denim", [brim(s, v, -0.002) for v in [0, 0.4, 0.8, 1]], 0.003, 6)
    for a in (0.97, 1.37):
        x, y, z = crown(s * a, 0.113, 0.097, 0.118)
        axis = (s * sin(a), 0, cos(a))
        spin(
            "Vented copper eyelet",
            "brass",
            (x, y, z),
            [(-0.001, 0.003), (0.001, 0.0036), (0.002, 0.0021)],
            axis,
            12,
        )
        spin("Open bore", "ink", (x, y, z), [(0.0018, 0.0021), (0.0023, 0.0018)], axis, 10)
box("Embroidered patch", "ink", (0, 0.127, 0.129), (0.074, 0.033, 0.009), 0.003)
box("Brass badge", "brass", (0, 0.127, 0.134), (0.066, 0.026, 0.003), 0.0012)
box("Dark inset", "twill", (0, 0.127, 0.136), (0.061, 0.022, 0.002), 0.0008)
path(
    "West monogram",
    "lit",
    [
        (x, 0.127 + y, 0.138)
        for x, y in [(-0.012, 0.007), (-0.006, -0.007), (0, 0.003), (0.006, -0.007), (0.012, 0.007)]
    ],
    0.00155,
    6,
)
for s in [-1, 1]:
    for i in range(3):
        box(
            "Badge bars",
            "lit",
            (s * (0.019 + i * 0.003), 0.127, 0.138),
            (0.001, 0.011 - i * 0.002, 0.0015),
            0.0003,
            1,
        )

# The crown follows the skull, with space around both ear rims and a low nape.
# Grooves run from the part to the hairline rather than over the surface UV seam.
assembly("CombedHair")


def hairpoint(t, v, offset=0):
    a = t + 0.48 * v + 0.078 * sin(5 * t) * v
    behind = (1 - cos(t)) * 0.5
    side = abs((t + pi) % tau - pi)
    temple = exp(-(((side - 1.44) / 0.4) ** 2))
    elevation = 0.39 - 1.40 * behind + 0.18 * temple + 0.05 * sin(3 * t)
    # Comb over the helix, then settle behind the ear. The raised band
    # also clears the rim under the flat cap, which compresses the crown 7%.
    arch = exp(-(((side - 1.665) / 0.33) ** 6))
    elevation += arch * max(0, 0.129 - elevation)
    theta = elevation + (pi / 2 - 0.01 - elevation) * v
    wave = 0.0022 * sin(23 * t - 0.28) + 0.0017 * cos(17 * t) + 0.0023 * cos(7 * t)
    wave -= arch * (0.006 * (1 - v) ** 4 + 0.54 * wave)
    depth = cos(theta) * (0.123 + wave + offset)
    return (
        0.005 * v + sin(a) * cos(theta) * (0.086 + wave + offset),
        0.054 + sin(theta) * (0.123 + offset),
        0.012 + depth * cos(a),
    )


roots = [
    (0.78 * x, y + 0.004, 0.011 + 0.79 * (z - 0.011)) for x, y, z in (hairpoint(t, 0) for t in angles(96))
]
surface(
    "Taper to nape", "hair", [roots] + [[hairpoint(t, v / 13) for t in angles(96)] for v in range(14)], True
)
for i, t in enumerate(angles(58)):
    colour = ["umberhair", "hair", "temple", "umberhair", "hair"][i % 5]
    path("Combed ridge", colour, [hairpoint(t, v / 14, 0.0016) for v in range(12)], 0.00132, 4)


# Each lock grows off the same curved temple. Cross sections of the
# worker's skull in head-local mm, from the cap band down to the ear.
# The free ends fan and taper independently instead of ending in a tube.
def temple(s, u, t, loft):
    reach = 0.067 + 0.012 * sin(pi * u) + 0.003 * sin(17 * u + s) + 0.002 * sin(33 * u)
    y = 0.079 - t * reach
    z = 0.0264 + 0.014 * u + (0.005 + 0.032 * u) * ((1 - t) ** 2) + 0.002 * sin(5 * t + u)
    x = 0.074 - 0.226 * (z - 0.020) - 1.22 * (y - 0.032) ** 2 + 0.0015 * sin(pi * t)
    return (s * (x + loft), y, z)


for s in [-1, 1]:
    surface(
        "Velvet hairline",
        "hair",
        [
            [
                temple(s, i / 12, j / 9, 0.0017 - 0.005 * (2 * i / 12 - 1) ** 4 - 0.005 * (j / 9) ** 8)
                for i in range(13)
            ]
            for j in range(10)
        ],
    )
    for i in range(19):
        u = (i + 0.4) / 19
        length = 0.87 + 0.146 * (0.5 + 0.5 * sin(13.8 * i + s))
        colour = ["umberhair", "hair", "ash", "temple", "hair", "umberhair", "hair"][i % 7]
        locks = []
        for j in range(9):
            t = j / 8
            width = (0.00195 - 0.00053 * cos(16 * u)) * (1 - 0.964 * t * t)
            x, y, z = temple(
                s, u + 0.031 * sin(7 * t + 17 * u), t * length, 0.002 + 0.00035 * sin(i) - 0.003 * t**7
            )
            locks.append([(x + s * width * 0.65 * cos(a), y, z + width * sin(a)) for a in angles(5)])
        surface("Temple sweep", colour, locks, True)
    path(
        "Ear fold",
        "hair",
        [(s * 0.067, 0.037, -0.026), (s * 0.061, 0.016, -0.031), (s * 0.047, -0.016, -0.046)],
        0.005,
        6,
    )

# White and oxblood are the two desks' colours. In the recollection the
# fabric is still intact: the same two people, before the building shut.
assembly("CountingCap")


def capfold(u, v):
    a = 1.72 * u
    fold = abs(u) ** 3
    x = (0.094 + 0.022 * v - 0.012 * fold) * sin(a)
    y = 0.092 + 0.082 * v - 0.026 * fold + 0.009 * cos(u * 3.2) * v
    z = 0.008 + (0.127 - 0.016 * v) * cos(a) - 0.027 * fold - 0.042 * v * v
    return x, y, z


us = [i / 24 for i in range(-24, 25)]
surface("Starched folded linen", "linen", [[capfold(u, v / 10) for u in us] for v in range(11)])
path("Piped crest", "cream", [capfold(u, 1) for u in us], 0.0021, 6)
path("Fold at brow", "linen", [capfold(u, 0) for u in us], 0.0029, 7)
for v, r in [(0.072, 0.001), (0.15, 0.0021)]:
    path("Petrol blue braid", "twill", [capfold(u, v) for u in us], r, 6)
for s in (-1, 1):
    path("Box pleat", "linen", [capfold(s, i / 9) for i in range(10)], 0.002, 5)
    x, y, z = capfold(0.88 * s, 0.38)
    path(
        "Pinched return",
        "linen",
        [(x, y, z), (0.092 * s, 0.084, -0.075), (0.051 * s, 0.063, -0.105)],
        0.011,
        8,
    )
    spin("Dress pin", "lit", (x, y, z), [(0, 0.006), (0.003, 0.006), (0.005, 0.003)], (s, 0, 0), 12)
surface(
    "Tucked bun",
    "hair",
    [
        [
            (0.06 * sin(v) * cos(a), 0.063 + 0.051 * sin(v) * sin(a), -0.102 + 0.058 * cos(v))
            for a in angles(36)
        ]
        for v in [0.015 + pi * 0.985 * i / 14 for i in range(15)]
    ],
    True,
)
for i in range(8):
    r = 0.028 + i * 0.0039
    path(
        "Coiled plait",
        "umberhair" if i % 2 else "hair",
        [
            (r * cos(a), 0.063 + 0.88 * r * sin(a), -0.104 - sqrt(max(0, 0.061**2 - r * r)))
            for a in angles(32)
        ],
        0.0035,
        6,
        True,
    )


# The keeper wears two slim wire frames, a double bridge and folded hooks.
# Leave the lenses open to keep the pupils readable at grazing angles.
def spectacle_rim(side, t):
    x = 0.033 + 0.024 * cos(t)
    return side * x, 0.035 + 0.020 * sin(t), 0.13 - 0.132 * x + 0.0014 * sin(t)


assembly("KeeperFrames")
for s in (-1, 1):
    rim = [spectacle_rim(s, t) for t in angles(44)]
    for r, finish in [(0.00178, "umber"), (0.00104, "brass")]:
        path(
            "Spectacle rim",
            finish,
            [(x, y, z + (0.00125 if finish == "brass" else 0)) for x, y, z in rim],
            r,
            5,
            True,
        )
    path(
        "Folded ear hook",
        "brass",
        [
            spectacle_rim(s, 0),
            (0.064 * s, 0.035, 0.122),
            (0.077 * s, 0.032, 0.093),
            (0.086 * s, 0.036, 0.043),
            (0.087 * s, 0.031, 0.014),
            (0.087 * s, 0.009, -0.005),
        ],
        0.00175,
        6,
    )
    box("Hinge", "lit", (0.061 * s, 0.035, 0.122), (0.006, 0.005, 0.008), 0.001, 2)
    path(
        "Floating lock",
        "umberhair",
        [
            (s * 0.054, 0.096, 0.102),
            (s * 0.07, 0.079, 0.098),
            (s * 0.069, 0.056, 0.097),
            (s * 0.073, 0.026, 0.075),
            (s * 0.063, -0.013, 0.077),
        ],
        0.0037,
        6,
    )
for h, r in [(0.038, 0.0014), (0.043, 0.00065)]:
    path(
        "Bridge",
        "brass",
        [(0.011 * t, h + 0.003 * (1 - t * t), 0.129 + 0.004 * (1 - t * t)) for t in [-1, -0.5, 0, 0.5, 1]],
        r,
        6,
    )

# The second sister's low, tied hair has a separate pivot for secondary motion.
assembly("LooseTie")
for i, t in enumerate(angles(21)):
    rings = []
    for j in range(12):
        f = j / 11
        spread = 0.036 + 0.037 * sin(pi * (f**0.45))
        radius = 0.006 + 0.011 * sin(pi * (f**0.61)) ** 0.7
        if j == 11:
            radius = 0.0011
        angle = t + 0.44 * sin(5 * f + t * 0.86)
        x = spread * sin(angle) + 0.009 * cos(7 * f)
        z = 0.012 + 0.66 * spread * cos(angle) - 0.031 * sin(3 * f)
        y = -f * (0.239 + 0.022 * sin(5 * t))
        rings.append([(x + radius * sin(k), y, z + radius * 0.85 * cos(k)) for k in angles(6)])
    surface("Loose wavy lock", ["hair", "umberhair", "temple"][i % 3], rings, True)
spin("Bunched braid", "umber", (0, 0.002, 0.013), [(-0.017, 0.047), (0.002, 0.055), (0.02, 0.047)], Y, 24)
for i in range(4):
    path(
        "Red archive cord",
        "brick" if i == 2 else "maroon",
        [(0.061 * sin(a), 0.008 - i * 0.005, 0.013 + 0.061 * cos(a)) for a in angles(32)],
        0.0035,
        5,
        True,
    )
publish("portrait-kit")
