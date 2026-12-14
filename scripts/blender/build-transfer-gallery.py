"""The short night post, using ceiling sockets along the 333.6 m transfer line.
Y=0 is the ceiling or the mechanical centre of the moving part. Positive Z
faces approaching runners. All measurements in metres.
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
    frame,
    part,
    path,
    publish,
    rivet,
    spin,
)


def cord(name, m, p, q, drop, r):
    points = []
    for i in range(23):
        u = i / 22
        x, y, z = [a + (b - a) * u for a, b in zip(p, q)]
        points.append((x, y - 4 * drop * u * (1 - u), z + 0.012 * sin(pi * u)))
    path(name, m, points, r, 7)


def shoe(x, depth=0.38):
    box("Expansion plate", "coal", (x, -0.015, 0), (0.24, 0.033, depth), 0.008)
    for side in (-1, 1):
        spin("Through bolt", "brass", (x + side * 0.08, -0.036, 0.11), [(-0.012, 0.015), (0, 0.016)], Y, 6)
        box("Washer", "rust", (x + side * 0.08, -0.032, 0.11), (0.044, 0.01, 0.047), 0.002)


def label(x, y, z, w, h):
    box("Pressing", "gun", (x, y, z), (w, h, 0.028), 0.004)
    box("Baked enamel", "night", (x, y, z + 0.017), (w - 0.018, h - 0.018, 0.012), 0.004)
    for side in (-1, 1):
        rivet(x + side * (w * 0.5 - 0.026), y, z + 0.024, 0.009, "tin")


# Intake. A double channel, complete with cloth insulated cable runs,
# split loom, porcelain tie downs, a numbered badge and removable covers.
assembly("DispatchLoom")
for x in (-2.93, -1.24, 1.24, 2.93):
    shoe(x)
    for j in (-1, 1):
        spin("Trapeze", "gun", (x, 0, j * 0.128), [(-0.332, 0.015), (-0.016, 0.015)], Y, 10)
        spin("Double nut", "brass", (x, -0.29, j * 0.128), [(-0.033, 0.022), (0.044, 0.022)], Y, 6)
    box("Foot block", "coal", (x, -0.253, 0), (0.12, 0.049, 0.34), 0.005)
    for j in (-1, 1):
        spin(
            "Porcelain yoke",
            "cream",
            (x, -0.197, j * 0.085),
            [
                (-0.045, 0.042),
                (-0.028, 0.045),
                (-0.022, 0.034),
                (0.022, 0.034),
                (0.028, 0.045),
                (0.047, 0.042),
            ],
            Y,
            16,
        )
for z in (-0.12, 0.12):
    box("Lip", "tide", (0, -0.22, z), (6.49, 0.048, 0.026), 0.005)
    box("Folded steel rail", "gun", (0, -0.194, z), (6.5, 0.038, 0.009))
for i in range(19):
    box("Ladder rung", "gun", ((i - 9) * 0.343, -0.223, 0), (0.039, 0.022, 0.24))
for j, m in enumerate(("cable", "brick", "ink", "brass", "cable")):
    for i, (x, q) in enumerate([(-3.46, -2.93), (-2.93, -1.24), (-1.24, 1.24), (1.24, 2.93), (2.93, 3.46)]):
        z = j * 0.047 - 0.092
        drop = 0.015 + 0.017 * (i % 3)
        cord("Braided cable", m, (x, -0.12, z), (q, -0.12, z), drop, 0.018)
cord("Loose twin", "cable", (-2.93, -0.262, 0.091), (-1.24, -0.263, 0.099), 0.298, 0.013)
cord("Earth", "bottle", (1.24, -0.26, 0.127), (2.93, -0.265, 0.13), 0.192, 0.009)
for x in (-3.16, 3.16):
    box("Terminal shell", "jade", (x, -0.151, 0), (0.36, 0.26, 0.355), 0.024)
    box("Removable lid", "ridge", (x, -0.151, 0.191), (0.32, 0.23, 0.04), 0.015)
    for v in (-0.114, 0.114):
        rivet(x + v, -0.149, 0.211, 0.013)
    for i in range(4):
        box("Louvre", "night", (x, -0.104 - 0.034 * i, 0.214), (0.115, 0.018, 0.012), 0.004)
label(0.09, -0.317, 0.169, 1.34, 0.242)

# The air return. A thin riveted plenum feeds a separately driven axial rotor.
assembly("ReturnPlenum")
for x in (-0.72, 0.72):
    shoe(x, 0.66)
    box("Suspension", "coal", (x, -0.31, 0), (0.072, 0.56, 0.28), 0.008)
box("Expansion bell", "tide", (0, -0.456, -0.137), (1.84, 0.809, 0.391), 0.056, 3)
box("Baffle", "ink", (0, -0.45, 0.079), (1.79, 0.764, 0.053), 0.027)
frame("Saddle", "gun", 0, -0.453, 0.167, 1.86, 0.846, 0.239, 0.062, 0.009)
for side in (-1, 1):
    for j in range(8):
        box("Pressed louvre", "ridge", (side * 0.625, -0.15 - j * 0.086, 0.223), (0.445, 0.048, 0.116), 0.015)
        box("Front chamfer", "tide", (side * 0.625, -0.17 - j * 0.086, 0.282), (0.44, 0.011, 0.008))
    for x in (-0.886, 0.886):
        rivet(x, -0.45 + side * 0.325, 0.287, 0.016, "tin")
for d in (0.115, 0.19, 0.265, 0.347):
    circle("Protective mesh", "gun", (0, -0.451, 0.311), d, 0.007, 38)
for i in range(6):
    u = tau * i / 6
    path(
        "Guard spoke",
        "coal",
        [(0.03 * cos(u), -0.451 + 0.03 * sin(u), 0.316), (0.349 * cos(u), -0.451 + 0.349 * sin(u), 0.314)],
        0.009,
    )
spin("Bearing cover", "gun", (0, -0.45, 0.31), [(-0.03, 0.064), (0.017, 0.06), (0.032, 0.043)], steps=18)
rivet(0, -0.45, 0.343, 0.024)
assembly("ReturnRotor")
for i in range(6):
    a = i * tau / 6
    pts = [
        (r * cos(a + v), r * sin(a + v), z)
        for r, v, z in [
            (0.041, 0, -0.02),
            (0.137, 0.086, -0.02),
            (0.245, 0.34, -0.017),
            (0.332, 0.46, -0.019),
            (0.327, 0.83, 0.021),
            (0.255, 0.82, 0.022),
            (0.125, 0.54, 0.024),
            (0.066, 0.5, 0.013),
        ]
    ]
    n = len(pts)
    part(
        "Swept blade",
        "tin",
        pts + [(x, y, z + 0.009) for x, y, z in pts],
        [tuple(range(n)), tuple(range(n, 2 * n))]
        + [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)],
        0.002,
    )
spin("Fan axis", "coal", (0, 0, 0), [(-0.06, 0.08), (0.01, 0.079), (0.04, 0.032)], steps=24)

# Film dispatch: send the cans above the archive without putting supports
# on the playable strip. Centre the suspended arm on an eye in the track.
assembly("NegativeTrack")
for x in (-2.72, -0.89, 0.89, 2.72):
    shoe(x)
    box("Pendant section", "gun", (x, -0.206, 0), (0.088, 0.39, 0.104), 0.008)
    path("Brace", "coal", [(x, -0.39, -0.018), (x + 0.42, -0.012, -0.018)], 0.021, 8)
for h in (-0.36, -0.464):
    box("Trolley rail", "gun", (0, h, 0), (7.12, 0.038, 0.208), 0.005)
box("Rail web", "coal", (0, -0.409, 0), (7.07, 0.09, 0.031), 0.002)
for i in range(14):
    x = -3.095 + i * 0.486
    box("Roll stop", "rust", (x, -0.432, 0.082), (0.055, 0.073, 0.068), 0.004)
    rivet(x, -0.426, 0.116, 0.012)
cord("Control bus", "brick", (-2.7, -0.25, 0.129), (0.91, -0.241, 0.122), 0.275, 0.016)
cord("Return", "ink", (0.91, -0.231, 0.122), (2.73, -0.244, 0.128), 0.633, 0.012)
assembly("NegativeCarrier")
for side in (-1, 1):
    spin(
        "Roller",
        "black",
        (side * 0.153, 0.05, 0.108),
        [(-0.041, 0.057), (-0.021, 0.068), (0.019, 0.068), (0.035, 0.051)],
        steps=18,
    )
    rivet(side * 0.153, 0.05, 0.158, 0.019)
    path(
        "Sling",
        "gun",
        [
            (side * 0.16, 0.041, 0.134),
            (side * 0.158, -0.09, 0.134),
            (side * 0.079, -0.18, 0.073),
            (side * 0.242, -0.469, 0.041),
        ],
        0.013,
    )
box("Film pocket", "jade", (0, -0.518, 0.036), (0.7, 0.28, 0.268), 0.024)
frame("Punched edge", "tin", 0, -0.52, 0.18, 0.646, 0.23, 0.02, 0.015)
for i in range(6):
    spin(
        "Exposed film can",
        "coal" if i % 2 else "gun",
        (-0.256 + i * 0.103, -0.34, 0.021),
        [(-0.042, 0.112), (-0.036, 0.119), (0.025, 0.119), (0.027, 0.123), (0.042, 0.123)],
        X,
        24,
    )
    box("Reel tab", "card", (-0.25 + i * 0.103, -0.319, 0.14), (0.064, 0.052, 0.01))
label(0, -0.53, 0.193, 0.43, 0.132)
# The stair main: two flanged risers with a drain pad and withdrawal valve.
assembly("StairMain")
for j, m in enumerate(("brick", "box")):
    z = (j - 0.5) * 0.379
    spin("Smoke pipe", m, (0, -0.224, z), [(-3.59, 0.089), (3.59, 0.089)], X, 18)
    for x in (-3.011, -1.18, 1.18, 3.011):
        spin(
            "Cast boss",
            "maroon",
            (x, -0.224, z),
            [
                (-0.108, 0.091),
                (-0.093, 0.129),
                (-0.014, 0.129),
                (-0.012, 0.15),
                (0.012, 0.15),
                (0.014, 0.129),
                (0.093, 0.129),
                (0.108, 0.091),
            ],
            X,
            20,
        )
        for k in range(6):
            theta = tau * k / 6
            spin(
                "Insulated bolt",
                "gun",
                (x, -0.225 + 0.13 * cos(theta), z + 0.13 * sin(theta)),
                [(-0.036, 0.016), (0.042, 0.016)],
                X,
                6,
            )
        path(
            "Trapeze",
            "tin",
            [
                (x, -0.03, z - 0.13),
                (x, -0.332, z - 0.13),
                (x, -0.371, z + 0.01),
                (x, -0.342, z + 0.14),
                (x, -0.03, z + 0.14),
            ],
            0.012,
            6,
        )
    for x in (-3.011, 3.011):
        shoe(x, 0.92)
for i in (-1, 1):
    x = 2.85 * i
    spin(
        "Drain neck",
        "brass",
        (x, -0.34, 0.199),
        [(-0.203, 0.051), (-0.169, 0.051), (-0.164, 0.03), (0.08, 0.03)],
        Y,
        16,
    )
    spin("Tee", "copper", (x, -0.465, 0.232), [(-0.071, 0.069), (0.08, 0.066), (0.1, 0.027)], steps=16)
    circle("Drain handwheel", "brick", (x, -0.465, 0.358), 0.124, 0.014, 28)
    for j in range(4):
        a = pi * 0.5 * j + 0.4
        path(
            "Wheel spoke",
            "brick",
            [(x, -0.465, 0.35), (x + 0.125 * cos(a), -0.465 + 0.125 * sin(a), 0.358)],
            0.009,
            6,
        )
    rivet(x, -0.465, 0.366, 0.024)
# Safety beacons have individual phasing; the steel shell and cage stay dark.
assembly("PostBeacon")
shoe(0)
spin(
    "Bakelite base",
    "black",
    (0, -0.084, 0),
    [(-0.073, 0.111), (-0.068, 0.134), (-0.028, 0.135), (-0.012, 0.111), (0.046, 0.13)],
    Y,
    20,
)
spin(
    "Fresnel lens",
    "alarm",
    (0, -0.206, 0),
    [(-0.128, 0.063), (-0.119, 0.085), (-0.095, 0.096)]
    + [(-0.094 + j * 0.014, 0.097 - 0.008 * (j % 2)) for j in range(13)],
    Y,
    24,
)
for j in range(8):
    a = j * tau / 8
    path(
        "Lamp grille",
        "coal",
        [
            (r * cos(a), h, r * sin(a))
            for h, r in [(-0.118, 0.127), (-0.313, 0.114), (-0.352, 0.069), (-0.354, 0.011)]
        ],
        0.006,
        6,
    )
for h in (-0.205, -0.29):
    path(
        "Weld",
        "gun",
        [(0.116 * cos(i * tau / 18), h, 0.116 * sin(i * tau / 18)) for i in range(18)],
        0.006,
        6,
        True,
    )
publish("transfer-gallery")
