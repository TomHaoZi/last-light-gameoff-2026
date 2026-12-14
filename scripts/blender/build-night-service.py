"""Service runs, emergency pendant, return governor and records department.
Run in Blender with the adjacent last_light_fabrication.py. All dimensions in m.
The near gallery is authored relative to S, while the other kits are mounted
by their mechanical fixing points in night-service.js.
"""

import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from last_light_fabrication import (
    X,
    Y,
    assembly,
    box,
    circle,
    extrude,
    frame,
    path,
    publish,
    rand,
    rivet,
    spin,
)


def hoop(label, m, o, r, t, n=32):
    x, y, z = o
    path(label, m, [(x + r * sin(tau * i / n), y, z + r * cos(tau * i / n)) for i in range(n)], t, 7, True)


def flange(x, y, z, r):
    spin(
        "Steam flange • split steel",
        "gun",
        (x, y, z),
        [
            (a, b * r)
            for a, b in [
                (-0.106, 1.044),
                (-0.086, 1.16),
                (-0.05, 1.17),
                (-0.045, 1.51),
                (-0.028, 1.54),
                (0.027, 1.54),
                (0.044, 1.51),
                (0.052, 1.17),
                (0.086, 1.16),
                (0.106, 1.044),
            ]
        ],
        steps=32,
    )
    spin("Compressed fibre seam", "ink", (x, y, z), [(-0.006, 1.548 * r), (0.006, 1.548 * r)], steps=32)
    for i in range(8 if r > 0.071 else 6):
        a = (i + 0.5) * tau / (8 if r > 0.071 else 6)
        spin(
            "Through bolt",
            "brass",
            (x + r * 1.32 * cos(a), y + r * 1.32 * sin(a), z),
            [(-0.061, 0.015), (-0.056, 0.018), (0.056, 0.018), (0.061, 0.015)],
            steps=6,
        )


def flexible(name, m, knots, drop, r):
    pts = []
    for (x, y, z), (u, v, w), h in zip(knots, knots[1:], drop):
        for i in range(12):
            t = i / 12
            pts.append(
                (
                    x + t * (u - x),
                    y + t * (v - y) - 4 * h * t * (1 - t),
                    z + t * (w - z) + 0.018 * sin(t * pi),
                )
            )
    path(name, m, pts + [knots[-1]], r, 7)


assembly("B2SteamHeader")
for i, (x, y, r, m, z0) in enumerate(
    [
        (-1.47, 2.993, 0.104, "copper", -6.06),
        (-1.82, 3.063, 0.051, "gun", -6.06),
        (3.91, 3.051, 0.066, "teal", -6.06),
        (4.18, 3.091, 0.052, "copper", -6.06),
    ]
):
    spin("Return main " + str(i), m, (x, y, 0), [(z0, r), (3.64, r)], steps=32)
    for z in (-5.6 + 0.211 * i, -2.94 - 0.16 * i, 1.67 + 0.38 * i):
        flange(x, y, z, r)
    for z in (-4.45, -0.55, 2.96):
        spin(
            "Sliding collar",
            "gun",
            (x, y, z),
            [(-0.05, r * 1.008), (-0.04, r + 0.013), (0.04, r + 0.013), (0.05, r * 1.008)],
        )
        box("Purlin lug", "brass", (x, y + (3.27 - y) / 2, z), (0.034, 3.27 - y, 0.041))
        box("Ceiling foot", "coal", (x, 3.237, z), (0.162, 0.039, 0.153), 0.006)
for x in (-1.47, 3.91):
    spin(
        "Condensate return tap",
        "brass",
        (x, 2.971, 1.13),
        [(-0.17, 0.083), (-0.06, 0.083), (0.08, 0.07)],
        Y,
        16,
    )
    spin("Cross feed • full span", "copper", (x, 2.812, 1.13), [(-2.02, 0.042), (0.031, 0.042)], X, 18)
    spin("End plug", "gun", (x - 2.02, 2.812, 1.13), [(-0.085, 0.062), (0.034, 0.062)], X, 12)
    path(
        "Bent siphon",
        "gun",
        [
            (x - 2.09, 2.812, 1.13),
            (x - 2.168, 2.812, 1.13),
            (x - 2.207, 2.846, 1.13),
            (x - 2.21, 2.938, 1.13),
            (x - 2.21, 3.28, 1.13),
        ],
        0.028,
        12,
    )
for i in range(3):
    x = -1.199 + i * 0.065
    flexible(
        "Catenary • motor control",
        ("rust", "cable", "black")[i],
        [(x, 3.229, z + 0.034 * i) for z in [-5.89, -3.31, -0.05, 3.46]],
        [0.31 - i * 0.056, 0.38 - 0.035 * i, 0.24 + 0.043 * i],
        0.010 + 0.003 * i,
    )
for i in range(2):
    flexible(
        "Bell wire",
        "cable",
        [(x, 3.234, -4.19 - i * 0.034) for x in (-8.42, -5.813, -3.88, -1.91, 0.48, 3.78, 5.98)],
        [0.255, 0.15, 0.27, 0.18 + 0.07 * i, 0.294 - i * 0.068, 0.123],
        0.009,
    )
for x in (-5.813, -3.88, -1.91, 0.48, 3.78):
    box("Porcelain suspender", "coal", (x, 3.211, -4.205), (0.102, 0.083, 0.174), 0.008)
    for i in range(2):
        spin(
            "Insulator",
            "cream",
            (x, 3.218, -4.158 - i * 0.081),
            [(-0.033, 0.026), (-0.017, 0.02), (0.013, 0.023)],
            Y,
            16,
        )
# A hand chain over the compressor, not across the jump envelope.
for k in range(2):
    for i in range(12 + k * 2):
        x = -4.877 + k * 0.096
        cx = x + 0.011 * sin(i * 0.386)
        y = 3.221 - i * 0.055
        pts = []
        for j in range(16):
            a = tau * j / 16
            dx = 0.022 * cos(a)
            dy = 0.022 * sin(a) + (0.017 if j < 8 else -0.017)
            pts.append((cx + (dx if i % 2 else dx * 0.3), y + dy, -3.84 + (dx * 0.1 if i % 2 else dx)))
        path("Hoist • oval link", "gun", pts, 0.006, 6, True)
    spin("Chain block", "brass", (x, 3.194, -3.84), [(-0.04, 0.081), (0.041, 0.081)], steps=16)
path(
    "Lifting hook",
    "brass",
    [
        (-4.876, 2.59, -3.84),
        (-4.872, 2.441, -3.84),
        (-4.85, 2.39, -3.84),
        (-4.811, 2.371, -3.84),
        (-4.77, 2.38, -3.84),
        (-4.732, 2.426, -3.84),
        (-4.728, 2.469, -3.84),
    ],
    0.016,
    8,
)

# Offset component stations keep the editable .blend legible; their meshes are
# stored relative to the pivot and re-homed by each level, not baked together.
x, y, z = -3.8, 3.24, -4.19
assembly("CagePendant", (x, y, z))
spin("Cord", "cable", (x, y, z), [(-0.488, 0.011), (0.027, 0.011)], Y, 10)
spin(
    "Rose and strain relief",
    "night",
    (x, y, z),
    [(-0.09, 0.022), (-0.049, 0.037), (-0.032, 0.096), (0.016, 0.103)],
    Y,
)
spin("Porcelain socket", "cream", (x, y, z), [(-0.531, 0.063), (-0.45, 0.043), (-0.41, 0.026)], Y)
spin(
    "Enamel reflector",
    "jade",
    (x, y, z),
    [(-0.582, 0.182), (-0.567, 0.181), (-0.546, 0.135), (-0.504, 0.084), (-0.489, 0.060)],
    Y,
    48,
)
hoop("Rolled shade", "brass", (x, y - 0.574, z), 0.18, 0.007)
for j in range(10):
    a = j * tau / 10
    path(
        "Guard wire",
        "coal",
        [
            (x + r * cos(a), y + h, z + r * sin(a))
            for r, h in [
                (0.106, -0.546),
                (0.116, -0.621),
                (0.107, -0.756),
                (0.088, -0.798),
                (0.048, -0.818),
                (0.01, -0.827),
            ]
        ],
        0.0048,
        7,
    )
hoop("Cross wire", "tin", (x, y - 0.708, z), 0.111, 0.005)
spin(
    "Opal globe",
    "light",
    (x, y, z),
    [(-0.761, 0.015), (-0.747, 0.052), (-0.705, 0.071), (-0.59, 0.067), (-0.534, 0.045)],
    Y,
)

x, y, z = 1, 1.13, 4.96
assembly("ReturnGovernor", (x, y, z))
box("Pump backboard", "jade", (x, y, z + 0.054), (1.984, 1.69, 0.105), 0.029, 3)
frame("Routed edge", "ridge", x, y, z + 0.112, 1.91, 1.635, 0.034, 0.024, 0.004)
for s in (-1, 1):
    for k in (-1, 1):
        rivet(x + s * 0.894, y + k * 0.741, z + 0.132, 0.024, "tin")
for n in range(4):
    a = x - 0.736 + n * 0.125
    spin(
        "Filter tube",
        "copper" if n % 2 else "brass",
        (a, y, z + 0.193),
        [(-0.682, 0.041), (0.683, 0.041)],
        Y,
        18,
    )
    for k in range(4):
        spin(
            "Compression union",
            "gun",
            (a, y + (k - 1.5) * 0.371, z + 0.193),
            [(-0.046, 0.052), (-0.035, 0.06), (0.035, 0.06), (0.046, 0.052)],
            Y,
            8,
        )
for s in (-1, 1):
    spin(
        "Inlet manifold",
        "gun",
        (x - 0.536, y + 0.656 * s, z + 0.193),
        [(-0.288, 0.081), (0.284, 0.081)],
        X,
        24,
    )
    path(
        "Bent return",
        "copper",
        [
            (x + u, y + s * v, z + 0.195)
            for u, v in [
                (-0.31, 0.656),
                (-0.145, 0.656),
                (-0.07, 0.63),
                (0, 0.571),
                (0.064, 0.504),
                (0.176, 0.44),
                (0.248, 0.431),
            ]
        ],
        0.046,
        18,
    )
gx = x + 0.288
spin(
    "Gate housing",
    "bottle",
    (gx, y, z + 0.223),
    [
        (-0.686, 0.104),
        (-0.63, 0.106),
        (-0.58, 0.098),
        (-0.22, 0.098),
        (-0.091, 0.18),
        (0.086, 0.185),
        (0.21, 0.098),
        (0.57, 0.098),
        (0.676, 0.094),
    ],
    Y,
    32,
)
for s in (-1, 1):
    spin(
        "Gate flange",
        "brass",
        (gx, y + s * 0.388, z + 0.224),
        [(-0.097, 0.102), (-0.053, 0.146), (0.053, 0.146), (0.094, 0.102)],
        Y,
    )
spin(
    "Worm gear housing",
    "gun",
    (gx, y, z + 0.21),
    [(0.052, 0.245), (0.143, 0.245), (0.16, 0.163), (0.213, 0.094), (0.266, 0.085)],
    steps=40,
)
for i in range(12):
    a = i * tau / 12
    rivet(gx + 0.207 * cos(a), y + 0.207 * sin(a), z + 0.358, 0.014)
circle("Painted handwheel", "maroon", (gx, y, z + 0.492), 0.341, 0.026)
for i in range(5):
    a = tau * i / 5
    path(
        "Wheel spoke",
        "brick",
        [
            (gx + r * cos(a + s), y + r * sin(a + s), z + 0.487)
            for r, s in [(0.064, 0), (0.147, 0.072), (0.218, 0.114), (0.347, 0.128)]
        ],
        0.018,
        8,
    )
spin("Handwheel nut", "brass", (gx, y, z + 0.458), [(-0.031, 0.071), (0.054, 0.07), (0.071, 0.061)], steps=6)
for ox in (0.645, 0.754):
    path(
        "Pressure capillary",
        "brass",
        [(x + ox, y - 0.54, z + 0.119), (x + ox, y + 0.287, z + 0.119), (x + ox - 0.1, y + 0.553, z + 0.119)],
        0.012,
        8,
    )
for i in range(3):
    box("Inspection tag", "card", (x + 0.705, y - 0.391 + 0.25 * i, z + 0.19), (0.224, 0.129, 0.012))
    for k in range(3):
        box(
            "Type rule",
            "ink",
            (x + 0.705, y - 0.355 + 0.25 * i - k * 0.029, z + 0.198),
            (0.139 - k * 0.028, 0.008, 0.003),
            0,
        )

# Midnight punch station, paired with the clock seen in the prologue.
x, y, z = 5.5, 2, 4.8
assembly("DeptClock", (x, y, z))
spin(
    "Spun wall case",
    "night",
    (x, y, z),
    [(-0.133, 0.276), (-0.111, 0.295), (-0.073, 0.324), (0.008, 0.324), (0.043, 0.306), (0.051, 0.288)],
    steps=72,
)
circle("Inner brass track", "brass", (x, y, z + 0.049), 0.290, 0.012, 80)
circle("Painted rim", "teal", (x, y, z + 0.029), 0.317, 0.01, 80)
spin("Porcelain face", "cream", (x, y, z), [(0.035, 0.28), (0.043, 0.28)], steps=80)
for i in range(60):
    a = tau * i / 60
    path(
        "Minute index",
        "ink",
        [(x + r * sin(a), y + r * cos(a), z + 0.045) for r in (0.226 if i % 5 == 0 else 0.243, 0.26)],
        0.005 if i % 5 == 0 else 0.002,
        5,
    )
for i in (-1, 1):
    path("Drop tube", "gun", [(x + 0.216 * i, y + 0.218, z), (x + 0.216 * i, y + 1.247, z)], 0.013, 10)
    spin("Socket plate", "brass", (x + 0.216 * i, y + 0.322, z), [(-0.022, 0.028), (0.022, 0.028)], Y, 10)
    spin("Blind fixing", "black", (x + 0.216 * i, y + 1.239, z), [(-0.028, 0.073), (0.022, 0.074)], Y, 18)
for name, length, base, m, offset in [
    ("DeptHour", 0.155, 0.052, "ink", 0.061),
    ("DeptMinute", 0.221, 0.047, "night", 0.073),
    ("DeptDeadbeat", 0.228, 0.071, "brick", 0.082),
]:
    assembly(name, (x, y, z + offset))
    r = 0.0032 if m == "brick" else 0.011
    extrude(
        "Pressed hand",
        m,
        [
            (x - r, y - base),
            (x - r, y + length * 0.76),
            (x, y + length),
            (x + r, y + length * 0.76),
            (x + r, y - base),
        ],
        (z + offset, z + offset + 0.004),
        "z",
        0.0006,
    )
    spin("Arbor", "brass", (x, y, z + offset), [(-0.008, 0.018), (0.008, 0.018), (0.012, 0.009)], steps=22)
x, y, z = 3, 0.82, 4.72
assembly("DispatchDesk", (x, y, z))
# A letter tray with open sides, rolled edges and two shallow drawers.
for k in (-1, 1):
    for s in (-1, 1):
        spin("Bakelite foot", "black", (x + 0.156 * k, y, z + 0.112 * s), [(0, 0.016), (0.022, 0.016)], Y, 12)
        path(
            "Tray stay",
            "brass",
            [(x + 0.156 * k, y + 0.016, z + 0.112 * s), (x + 0.156 * k, y + 0.254, z + 0.112 * s)],
            0.005,
            8,
        )
for i in range(3):
    h = y + 0.024 + 0.107 * i
    box("Letter tray", "teal", (x, h, z), (0.347, 0.009, 0.281), 0.002)
    for s in (-1, 1):
        box("Rolled lip", "bottle", (x + s * 0.170, h + 0.032, z), (0.006, 0.063, 0.283))
        path(
            "Fluted edge",
            "brass",
            [(x + s * 0.171, h + 0.067, z - 0.142), (x + s * 0.171, h + 0.067, z + 0.142)],
            0.003,
            8,
        )
    box("Backstop", "jade", (x, h + 0.032, z - 0.14), (0.339, 0.058, 0.009))
    for j in range((9, 4, 8)[i]):
        dx = rand.uniform(-0.008, 0.008)
        dz = rand.uniform(0.012, 0.035)
        box(
            "Unsigned leave slip",
            ["card", "paper", "linen", "cream"][(i + j) % 4],
            (x + dx, h + 0.009 + 0.005 * j, z + dz),
            (0.298, 0.005, 0.217),
            0.0009,
        )
        box(
            "Thumb index",
            "brick" if j % 2 else "jade",
            (x + dx + j * 0.026 - 0.106, h + 0.0091 + 0.005 * j, z + dz + 0.112),
            (0.034, 0.0046, 0.016),
        )
# Pen well, blotter, pencils and a rubber date stamp.
xx = x - 0.422
box("Stained oak base", "walnut", (xx, y + 0.013, z), (0.294, 0.026, 0.182), 0.009, 3)
for n in (-1, 1):
    spin(
        "Ink bottle",
        "night",
        (xx + n * 0.092, y + 0.026, z),
        [(0, 0.044), (0.064, 0.044), (0.081, 0.024), (0.099, 0.024)],
        Y,
        12,
    )
    spin("Knurled cap", "brass", (xx + n * 0.092, y + 0.116, z), [(0, 0.028), (0.018, 0.028)], Y, 12)
box("Rubber date stamp", "hide", (xx, y + 0.047, z + 0.031), (0.085, 0.041, 0.052), 0.008)
spin(
    "Maple grip",
    "box",
    (xx, y + 0.052, z + 0.031),
    [(0, 0.030), (0.03, 0.021), (0.059, 0.012), (0.095, 0.023), (0.109, 0.016)],
    Y,
    20,
)
for j in range(3):
    path(
        "Carpenter pencil",
        "paper" if j % 2 else "brick",
        [
            (xx - 0.106, y + 0.006, z + 0.127 + 0.012 * j),
            (xx + 0.065 + 0.012 * j, y + 0.006, z + 0.156 - 0.009 * j),
        ],
        0.0041,
        6,
    )
x, y, z = 7.15, 1.86, 4.33
assembly("ArchiveCall", (x, y, z))
box("Annunciator • hammered enamel", "maroon", (x, y, z + 0.04), (0.308, 0.676, 0.086), 0.017, 3)
frame("Stamped escutcheon", "brass", x, y, z + 0.091, 0.28, 0.629, 0.018, 0.016, 0.003)
for s in (-1, 1):
    for k in (-1, 1):
        rivet(x + 0.118 * s, y + 0.294 * k, z + 0.098, 0.009)
for j in range(7):
    box("Alarm grille", "night", (x, y - 0.235 + j * 0.023, z + 0.089), (0.175, 0.011, 0.014), 0.004)
    box("Raised edge", "box", (x, y - 0.23 + j * 0.023, z + 0.094), (0.176, 0.006, 0.016), 0.002)
spin(
    "Warning lens rim",
    "ink",
    (x, y + 0.105, z + 0.09),
    [(0, 0.121), (0.031, 0.132), (0.049, 0.121)],
    steps=40,
)
spin(
    "Ribbed alarm lens",
    "alarm",
    (x, y + 0.105, z + 0.132),
    [(0, 0.11), (0.022, 0.109), (0.064, 0.093), (0.086, 0.063), (0.096, 0.015)],
    steps=40,
)
for i in range(3):
    x0 = (i - 1) * 0.061
    path(
        "Lens guard",
        "gun",
        [
            (x + x0, y + 0.105 + dy, z + dz)
            for dy, dz in [
                (-0.126, 0.106),
                (-0.121, 0.182),
                (-0.079, 0.23),
                (0.079, 0.23),
                (0.117, 0.192),
                (0.125, 0.116),
            ]
        ],
        0.006,
        8,
    )
path("Alarm feed", "coal", [(x, y + 0.325, z + 0.059), (x, y + 1.35, z + 0.059)], 0.022, 12)
for j in (0, 1):
    spin(
        "Conduit collar", "rust", (x, y + 0.4 + 0.57 * j, z + 0.059), [(-0.024, 0.029), (0.024, 0.029)], Y, 16
    )
x, y, z = 8.71, 3.24, 4.61
assembly("Sprinkler", (x, y, z))
for i in (-1, 1):
    spin("Branch", "brick", (x, y - 0.139, z + i * 0.058), [(-5.91, 0.031), (5.91, 0.031)], X, 12)
for x0 in (-5.12, -3.35, -1.39, 0.62, 2.64, 4.52):
    box("U strap", "gun", (x + x0, y - 0.189, z), (0.038, 0.027, 0.208))
    for s in (-1, 1):
        box("Hanger", "coal", (x + x0, y - 0.091, z + s * 0.1), (0.036, 0.209, 0.013))
    spin(
        "Wet pipe joint",
        "rust",
        (x + x0 + 0.217, y - 0.139, z + 0.058),
        [(-0.061, 0.05), (0.061, 0.05)],
        X,
        12,
    )
    spin(
        "Deflector",
        "brass",
        (x + x0 + 0.217, y - 0.176, z + 0.058),
        [(-0.104, 0.037), (-0.099, 0.037), (-0.086, 0.01), (-0.051, 0.01), (-0.04, 0.024), (0.013, 0.022)],
        Y,
        12,
    )
publish("night-service")
