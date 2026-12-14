"""Industrial neighbours at full scale. Each lot fits the 8.36 m city grid.
Three independent sections and a hanging block, exported from editable
Blender parts. Relative Y=0 is the kerb, 21.94 m below the playable roof.
"""

import sys
from math import cos, pi, sin, tau
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from last_light_fabrication import X, Y, assembly, box, path, publish, rand, spin


def bracket(p, q, m="coal", r=0.062):
    path("Rolled steel", m, [p, q], r, 5)


def horizontal(x, y, z, r, t=0.037):
    path(
        "Rolled strap",
        "gun",
        [(x + r * cos(i * tau / 36), y, z + r * sin(i * tau / 36)) for i in range(36)],
        t,
        6,
        True,
    )


def aviation(x, y, z):
    spin("Obstruction light", "alarm", (x, y, z), [(0, 0.105), (0.202, 0.108), (0.241, 0.059)], Y, 10)
    spin("Ceramic plug", "coal", (x, y, z), [(-0.245, 0.114), (0, 0.132)], Y, 10)


def beam(m, x, y, z, w, h, d):
    box("Lintel", m, (x, y, z), (w, h, d), 0)


def towerbase(x, y, skin, n):
    beam(skin, x, y * 0.5, 0, 7.785, y + 0.081, 7.78)
    for sign in [-1, 1]:
        for u in (-3.72, -1.24, 1.24, 3.72):
            beam("black", x + u, y * 0.5, sign * 3.913, 0.18, y, 0.15)
            beam("black", x + sign * 3.913, y * 0.5, u, 0.15, y, 0.18)
    h = y / n
    for k in range(n):
        b = (k + 0.5) * h
        for sign in (-1, 1):
            beam("grout", x, b - h * 0.47, sign * 3.921, 7.98, 0.185, 0.174)
            beam("grout", x + sign * 3.921, b - h * 0.47, 0, 0.174, 0.185, 7.98)
            for d in (-2.48, 0, 2.48):
                m = "light" if rand.random() < 0.17 else "night"
                beam(m, x + d, b + 0.049, sign * 3.906, 2.045, h * 0.54, 0.075)
                beam("black", x + d, b + 0.049, sign * 3.957, 0.069, h * 0.55, 0.052)
                beam("black", x + d, b + 0.311, sign * 3.952, 2.045, 0.086, 0.048)
                m = "light" if rand.random() < 0.19 else "night"
                beam(m, x + sign * 3.906, b + 0.049, d, 0.075, h * 0.54, 2.045)
                beam("black", x + sign * 3.957, b + 0.049, d, 0.052, h * 0.55, 0.069)
                beam("black", x + sign * 3.952, b + 0.311, d, 0.048, 0.086, 2.045)
    beam("coal", x, y, 0, 8.04, 0.336, 8.04)
    for s in (-1, 1):
        beam("black", x + 3.77 * s, y + 0.38, 0, 0.264, 0.61, 8)
        beam("black", x, y + 0.38, 3.77 * s, 7.6, 0.61, 0.264)


def ladder(x, y, z, h):
    for s in (-1, 1):
        bracket((x + s * 0.293, y, z), (x + s * 0.293, y + h, z), "gun", 0.036)
    for j in range(int(h / 0.34) - 1):
        bracket((x - 0.291, y + 0.36 + 0.34 * j, z), (x + 0.291, y + 0.36 + 0.34 * j, z), "gun", 0.029)
    for j in range(2, int(h) - 1, 2):
        path(
            "Safety cage",
            "coal",
            [(x + 0.5 * cos(i * pi / 10), y + j, z + 0.65 * sin(i * pi / 10)) for i in range(11)],
            0.025,
            5,
        )


x = -22
assembly("Reservoir", (x, 0, 0))
towerbase(x, 19.62, "walnut", 6)
for i in range(4):
    a = tau * i / 4 - pi / 4
    b = a + pi * 0.5
    u, w = cos(a) * 2.46, sin(a) * 2.46
    v, q = cos(b) * 2.46, sin(b) * 2.46
    bracket((x + u * 1.17, 19.62, w * 1.17), (x + u, 25.36, w), "coal", 0.152)
    for j in range(2):
        k = 19.83 + j * 2.69
        r = 1.17 - 0.085 * j
        bracket((x + u * r, k, w * r), (x + v * r, k, q * r), "coal", 0.088)
        bracket((x + u * r, k, w * r), (x + v * (r - 0.085), k + 2.69, q * (r - 0.085)), "gun", 0.053)
        bracket((x + v * r, k, q * r), (x + u * (r - 0.085), k + 2.69, w * (r - 0.085)), "gun", 0.053)
spin("Standpipe", "rust", (x, 19.64, 0), [(0, 0.364), (4.72, 0.364), (5.41, 1.42)], Y, 18)
spin("Service catwalk", "coal", (x, 25.19, 0), [(-0.137, 3.02), (0.115, 3.02)], Y, 42)
spin("Cedar tank", "oak", (x, 25.22, 0), [(0, 2.32), (0.21, 2.436), (4.403, 2.417)], Y, 48)
for i in range(38):
    a = i * tau / 38
    bracket(
        (x + 2.429 * cos(a), 25.36, 2.429 * sin(a)),
        (x + 2.412 * cos(a), 29.61, 2.412 * sin(a)),
        "walnut" if i % 3 else "hide",
        0.023,
    )
    if i % 2 == 0:
        bracket(
            (x + 2.943 * cos(a), 25.31, 2.943 * sin(a)),
            (x + 2.943 * cos(a), 26.318, 2.943 * sin(a)),
            "gun",
            0.028,
        )
for h in (25.45, 25.811, 26.904, 28.08, 29.38):
    horizontal(x, h, 0, 2.44, 0.064)
for h in (25.735, 26.318):
    horizontal(x, h, 0, 2.946)
spin("Pressed zinc cupola", "tide", (x, 29.614, 0), [(-0.064, 2.66), (0.083, 2.68), (1.16, 0.276)], Y, 40)
spin(
    "Vent cap", "copper", (x, 30.731, 0), [(-0.028, 0.291), (0.32, 0.29), (0.323, 0.37), (0.46, 0.093)], Y, 16
)
aviation(x, 31.208, 0)
ladder(x, 19.816, 3.047, 6.808)
path(
    "Ball valve feed",
    "gun",
    [
        (x + 1.2, 19.83, 3.055),
        (x + 1.2, 24.04, 3.055),
        (x + 0.93, 24.451, 3.055),
        (x, 24.48, 3.055),
        (x, 25.2, 2.2),
    ],
    0.096,
    8,
)

x = 0
assembly("DistrictBoilers")
towerbase(x, 17.891, "box", 5)
for xx, z, h in [(-1.741, -1.15, 14), (1.635, -1.02, 12.08)]:
    y = 17.94
    spin(
        "Brick stack",
        "walnut",
        (xx, y, z),
        [(0, 1.34), (0.904, 1.34), (1.702, 1.096), (h - 0.36, 0.664), (h - 0.06, 0.728), (h, 0.715)],
        Y,
        32,
    )
    for j in range(5):
        v = h - 0.467 - j * 0.775
        r = 0.692 + 0.03 * (h - v)
        spin(
            "Warning band",
            "plaster" if j % 2 else "maroon",
            (xx, y + v, z),
            [(-0.65, r + 0.022), (0, r)],
            Y,
            24,
        )
    for dy in [1.38, 2.032, 3.396, 6.007, 7.56, h - 1.44, h - 0.09]:
        horizontal(xx, y + dy, z, 0.683 + 0.034 * (h - dy), 0.047)
    ladder(xx, 18.018, z + 1.411, h + 0.04)
    aviation(xx + 0.622, y + h + 0.08, z)
    for j in range(10):
        a = j * tau / 10
        bracket(
            (xx + 1.209 * cos(a), y + h - 2.31, z + 1.209 * sin(a)),
            (xx + 1.209 * cos(a), y + h - 1.476, z + 1.209 * sin(a)),
            "gun",
            0.027,
        )
    horizontal(xx, y + h - 1.48, z, 1.208)
    spin("Stack platform", "coal", (xx, y + h - 2.361, z), [(0, 1.263), (0.103, 1.263)], Y, 20)
for i in range(4):
    z = 1.06 + 0.597 * i
    path(
        "Vent duct",
        "gun",
        [
            (x - 2.96, 18, z),
            (x - 2.96, 18.947, z),
            (x - 2.65, 19.269, z),
            (x + 2.63, 19.269, z),
            (x + 2.96, 18.947, z),
            (x + 2.96, 18, z),
        ],
        0.217,
        12,
    )
    for dx in (-1, 1):
        spin("Sweated collar", "brass", (x + dx * 2.21, 19.269, z), [(-0.074, 0.241), (0.074, 0.241)], X, 16)

x = 23
assembly("TowerCrane", (x, 0, 0))
beam("grout", x, 0.681, 0, 7.744, 1.372, 7.76)
for s in (-1, 1):
    for q in (-1, 1):
        beam("grout", x + s * 2.21, 1.862, q * 2.21, 2.24, 1.35, 2.24)
        beam("chip", x + s * 1.04, 17.41, q * 1.04, 0.209, 32.671, 0.209)
        bracket((x + s * 2.31, 2.22, q * 2.31), (x + s * 1.04, 6.53, q * 1.04), "brass", 0.146)
    for j in range(12):
        a, b = (-1, 1) if j % 2 else (1, -1)
        y = 1.92 + 2.632 * j
        m = "rust" if j < 6 else "brass"
        bracket((x + a, y, s), (x + b, y + 2.632, s), m, 0.083)
        bracket((x + s, y, a), (x + s, y + 2.632, b), m, 0.083)
        beam(m, x + s * 1.04, y, s * 0.02, 0.093, 0.156, 2.13)
        beam(m, x, y, s * 1.04, 2.157, 0.156, 0.093)
        if j in (3, 7, 10):
            beam("grout", x, y, 0, 2.7, 0.136, 2.7)
spin("Swing bearing", "coal", (x, 33.604, 0), [(-0.22, 1.607), (0.28, 1.688)], Y, 24)
beam("rust", x, 34.24, 0, 4.03, 0.72, 2.86)
beam("maroon", x + 1.48, 35.132, 1.251, 1.64, 1.71, 0.945)
beam("night", x + 1.569, 35.314, 1.74, 1.365, 0.969, 0.058)
beam("chip", x + 1.467, 36.02, 1.259, 1.91, 0.144, 1.26)
for i in range(6):
    beam("grout" if i % 2 else "coal", x - 9.18 + 0.52 * i, 34.814, 0, 0.488, 2.272, 2.447)
for s in (-1, 1):
    beam("chip", x + 6.17, 34.66, s * 0.745, 31.732, 0.167, 0.126)
    for j in range(16):
        a = x - 9.686 + j * 1.983
        bracket((a, 34.64, s * 0.745), (a + 0.9915, 36.11, 0), "brass", 0.066)
        bracket((a + 1.983, 34.64, s * 0.745), (a + 0.9915, 36.11, 0), "chip", 0.064)
        bracket((a, 34.64, s * 0.745), (a, 34.64, -s * 0.745), "rust", 0.058)
    bracket((x - 1.39, 34.56, s * 1.154), (x - 0.28, 40.33, s * 0.347), "rust", 0.136)
    bracket((x + 0.916, 34.46, s * 1.154), (x - 0.28, 40.33, s * 0.347), "rust", 0.136)
    for tip in (-8.38, 11.48, 20.269):
        bracket((x - 0.28, 40.33, s * 0.347), (x + tip, 36.067, 0), "gun", 0.045)
beam("rust", x + 6.176, 36.11, 0, 31.73, 0.167, 0.166)
beam("brass", x + 13.847, 34.49, 0, 1.152, 0.435, 1.891)
for p, h in [(-9.14, 36.241), (-0.28, 40.611), (21.83, 36.216)]:
    aviation(x + p, h, 0)
assembly("CraneBlock", (x + 13.847, 34.39, 0))
for s in (-1, 1):
    bracket((x + 13.847, 34.52, s * 0.312), (x + 13.847, 27.42, s * 0.132), "coal", 0.027)
spin("Sheave", "brass", (x + 13.847, 27.311, 0), [(-0.19, 0.32), (0.19, 0.32)], steps=14)
path(
    "Free hook",
    "coal",
    [
        (x + 13.847 + u, 27.064 + h, 0)
        for u, h in [
            (0, 0.17),
            (0, -0.227),
            (-0.182, -0.401),
            (-0.163, -0.584),
            (0.066, -0.675),
            (0.22, -0.601),
            (0.256, -0.441),
        ]
    ],
    0.062,
    7,
)

publish("west-district")
