"""LAST LIGHT / The last minute. Original, parametric Blender set, metres.
    blender -b --factory-startup --python-exit-code 1 -P scripts/blender/build-last-minute.py
Editable sources retain every casting. Export joins immobile parts by hinge,
bakes a local AO pass into vertex finishes and keeps all animated pivots.
Design coordinates below are the game's +Y up, +Z toward the audience.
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

# A real dial. The three clock hands have separate axes above the porcelain.
cx, cy = -1.43, 1.495
assembly("TimeRecorder", (cx, 0.87, 0.09))
box("Granite foot", "night", (cx, 0.9, 0.065), (0.722, 0.064, 0.398), 0.02, 4)
box("Oil catch lip", "brass", (cx, 0.934, 0.069), (0.688, 0.013, 0.36), 0.005)
for width, depth, z, skin in [
    (0.64, 0.291, 0.063, "jade"),
    (0.60, 0.022, 0.213, "ridge"),
    (0.575, 0.018, 0.229, "jade"),
]:
    shape = [(cx - width / 2, 0.929), (cx - width / 2, cy)]
    shape.extend(
        (cx - cos(t) * width / 2, cy + sin(t) * width * 0.475) for t in [i * pi / 36 for i in range(1, 37)]
    )
    shape.append((cx + width / 2, 0.929))
    extrude(
        "Arched sand casting",
        skin,
        shape,
        (z - depth / 2, z + depth / 2),
        bevel=min(depth * 0.28, 0.012),
        segments=3,
    )
for s in [-1, 1]:
    for j in range(3):
        box(
            "Art deco fluting",
            "ridge",
            (cx + s * (0.219 + 0.022 * j), 1.12, 0.244),
            (0.012, 0.292 + j * 0.079, 0.019),
            0.004,
        )
    for y in [0.966, 1.233, 1.56]:
        rivet(cx + s * 0.269, y, 0.25, 0.007)
    for j in range(8):
        box(
            "Motor cooling louvre",
            "night",
            (cx + s * 0.321, 1.117 + j * 0.033, 0.05),
            (0.008, 0.016, 0.19),
            0.003,
        )
    box("Card guide", "brass", (cx + s * 0.149, 1.07, 0.283), (0.021, 0.175, 0.097), 0.006)
    box("Card guide mouth", "lit", (cx + s * 0.141, 1.063, 0.333), (0.032, 0.16, 0.012), 0.003)
    for y in [1.009, 1.125]:
        rivet(cx + s * 0.142, y, 0.339, 0.005, "gun")
box("Card slot", "ink", (cx, 1.065, 0.254), (0.302, 0.206, 0.035), 0.01)
box("Anvil", "gun", (cx, 0.982, 0.331), (0.354, 0.033, 0.126), 0.009)
box("Ticket backing", "walnut", (cx, 1.086, 0.302), (0.265, 0.187, 0.026))
box("Roller cover", "jade", (cx, 1.184, 0.29), (0.402, 0.079, 0.139), 0.019, 4)
box("Return flag mount", "brass", (cx, 1.186, 0.361), (0.286, 0.049, 0.012), 0.004)
for s in (-1, 1):
    rivet(cx + s * 0.129, 1.186, 0.367, 0.0045)
for j in range(2):
    spin(
        "Rubber print rollers",
        "black",
        (cx, 1.141, 0.333 - 0.03 * j),
        [(-0.128, 0.014), (-0.12, 0.015), (0.12, 0.015), (0.128, 0.014)],
        X,
    )
spin("Clock housing flange", "gun", (cx, cy, 0.228), [(0, 0.266), (0.022, 0.266), (0.030, 0.247)], steps=112)
spin(
    "Pressed bezel",
    "brass",
    (cx, cy, 0.247),
    [(0, 0.243), (0.021, 0.246), (0.029, 0.238), (0.034, 0.231)],
    steps=128,
)
spin("Porcelain backing", "cream", (cx, cy, 0.277), [(0, 0.219), (0.005, 0.219)], steps=112)
for r, z, f, t in [
    (0.25, 0.258, "night", 0.0035),
    (0.24, 0.27, "lit", 0.004),
    (0.227, 0.283, "night", 0.009),
    (0.219, 0.292, "lit", 0.0045),
    (0.222, 0.305, "brass", 0.004),
    (0.226, 0.307, "lit", 0.002),
]:
    circle("Concentric rolled trim", f, (cx, cy, z), r, t, 112)
for i in range(10):
    rivet(cx + 0.253 * sin(0.31 + i * tau / 10), cy + 0.253 * cos(0.31 + i * tau / 10), 0.250, 0.0055, "tin")
for i in range(60):
    a = tau * i / 60
    path(
        "Minute graduation",
        "ink",
        [
            (cx + sin(a) * r, cy + cos(a) * r, 0.284)
            for r in ([0.188, 0.207] if i % 5 == 0 else [0.198, 0.207])
        ],
        0.0022 if not i % 5 else 0.00082,
        6,
    )
for name, z, end, r, tail, m in [
    ("Hour", 0.287, 0.128, 0.013, 0.032, "night"),
    ("Minute", 0.293, 0.180, 0.008, 0.04, "black"),
    ("Second", 0.299, 0.196, 0.0025, 0.064, "brick"),
]:
    assembly(name, (cx, cy, z))
    shape = [
        (-r * 0.61, -tail),
        (-r, 0.012),
        (-r * 0.62, end * 0.63),
        (-r * 0.92, end * 0.74),
        (0, end),
        (r * 0.92, end * 0.74),
        (r * 0.62, end * 0.63),
        (r, 0.012),
        (r * 0.61, -tail),
    ]
    extrude(
        "Breguet " + name, m, [(cx + x, cy + y) for x, y in shape], (z - 0.0016, z + 0.0016), bevel=0.0005
    )
    if name == "Second":
        circle("Counterbalance", "brick", (cx, cy - 0.046, z + 0.0015), 0.011, 0.003, 28)
    else:
        path("Hand inlay", "lit", [(cx, cy + y, z + 0.0016) for y in [0.022, end * 0.8]], r * 0.17, 6)
    spin("Pivot", m, (cx, cy, z), [(-0.002, r + 0.01), (0.002, r + 0.009)], steps=40)
assembly("StrikeBar", (cx, 1.15, 0.338))
box("Printer carriage", "gun", (cx, 1.126, 0.345), (0.25, 0.024, 0.024), 0.004)
box("Impact edge", "ink", (cx, 1.117, 0.356), (0.235, 0.006, 0.004))
for s in [-1, 1]:
    box("Slide bushing", "brass", (cx + s * 0.103, 1.138, 0.350), (0.015, 0.041, 0.021), 0.003)
    rivet(cx + s * 0.103, 1.131, 0.361, 0.004, "tin")
assembly("Spindle", (cx, cy, 0.302))
spin("Capped jewel", "lit", (cx, cy, 0.301), [(0, 0.010), (0.004, 0.010), (0.007, 0.007)], steps=48)
rivet(cx, cy, 0.308, 0.005, "gun")
assembly("TimeLever", (cx + 0.329, 1.105, 0.081))
spin("Spindle", "brass", (cx + 0.325, 1.105, 0.081), [(0, 0.036), (0.06, 0.036), (0.067, 0.03)], X)
path(
    "Crank shaft",
    "tin",
    [(cx + 0.372, 1.105, 0.081), (cx + 0.372, 1.25, 0.16), (cx + 0.372, 1.28, 0.285)],
    0.012,
    14,
)
spin(
    "Bakelite handle",
    "maroon",
    (cx + 0.371, 1.28, 0.281),
    [(-0.039, 0.011), (-0.025, 0.021), (0.038, 0.034), (0.06, 0.031), (0.07, 0.023)],
    X,
)

# The pail hinges from the hand on its real handle. Separate clasp, folded metal
# hem, pressed grooves, worn trim and thread-wrapped grip at screen scale.
lx, lz = -0.592, 0.401
assembly("GaryLunch", (lx, 1.184, lz))
box("Pressed lunch pail", "box", (lx, 0.974, lz), (0.342, 0.186, 0.192), 0.018, 4)
for y, r in [(0.889, 0.009), (0.91, 0.004), (1.048, 0.006), (1.068, 0.007)]:
    box("Rolled steel bead", "gun" if y == 1.048 else "copper", (lx, y, lz), (0.349, r, 0.198), 0.003)
shape = [(lz - 0.096, 1.066)] + [
    (lz - 0.096 * cos(t), 1.066 + 0.076 * sin(t)) for t in [j * pi / 24 for j in range(1, 25)]
]
extrude("Curved lid", "brick", shape, (lx - 0.17, lx + 0.17), "x", 0.005, 3)
for s in [-1, 1]:
    for dx in (0.118, 0.164):
        path("Ribbed lid", "copper" if dx > 0.15 else "chip", [(lx + s * dx, y, z) for z, y in shape], 0.0035)
    x = lx + s * 0.117
    box("Case clasp", "brass", (x, 1.041, lz + 0.102), (0.038, 0.068, 0.012), 0.0025)
    box("Case clasp tongue", "gun", (x, 1.034, lz + 0.109), (0.028, 0.052, 0.011), 0.0025)
    spin("Clasp hinge", "tin", (x, 1.056, lz + 0.115), [(-0.02, 0.006), (0.02, 0.006)], X, 16)
    for y in [0.938, 0.946, 1.005]:
        box("Pressed seam", "chip", (lx + s * 0.105, y, lz + 0.096), (0.081, 0.004, 0.005))
    path(
        "Return hook",
        "gun",
        [
            (lx + s * 0.079, 1.139, lz),
            (lx + s * 0.083, 1.177, lz),
            (lx + s * 0.07, 1.184, lz),
            (lx + s * 0.063, 1.184, lz),
        ],
        0.005,
    )
    box("Handle plate", "brass", (lx + s * 0.08, 1.14, lz), (0.032, 0.009, 0.043), 0.002)
    for j in (-1, 1):
        spin("Rivet", "tin", (lx + s * 0.08, 1.145, lz + j * 0.013), [(0, 0.003), (0.002, 0.003)], Y, 10)
box("Name tab", "lit", (lx, 0.983, lz + 0.1), (0.164, 0.064, 0.006), 0.002)
for s in [-1, 1]:
    rivet(lx + s * 0.073, 0.983, lz + 0.103, 0.0035, "gun")
spin(
    "Wound leather grip",
    "hide",
    (lx, 1.184, lz),
    [(-0.072, 0.009), (-0.064, 0.014), (0.064, 0.014), (0.072, 0.009)],
    X,
)
for j in range(12):
    spin(
        "Binding",
        "saddle",
        (lx - 0.061 + j * 0.0111, 1.184, lz),
        [(-0.0007, 0.0143), (0.0007, 0.0143)],
        X,
        12,
    )

assembly("Bench")
box("Walnut counter", "walnut", (-1.45, 0.828, 0.20), (2.33, 0.082, 0.932), 0.011, 3)
box("Inlaid linoleum", "felt", (-1.45, 0.867, 0.22), (2.27, 0.012, 0.845), 0.004)
box("Counter front cap", "brass", (-1.45, 0.836, 0.66), (2.32, 0.015, 0.012), 0.004)
for j in range(3):
    x = -0.715 - j * 0.745
    box("File cabinet", "hall", (x, 0.410, 0.176), (0.738, 0.812, 0.838), 0.015)
    for y in [0.21, 0.524, 0.722]:
        height = 0.345 if y == 0.21 else 0.177
        box("Drawer", "tide", (x, y, 0.609), (0.703, height, 0.036), 0.01)
        frame("Index ticket", "brass", x, y, 0.632, 0.155, 0.059, 0.019, 0.009)
        box("Key ticket", "paper", (x, y, 0.63), (0.145, 0.046, 0.01))
        for s in (-1, 1):
            path(
                "Drawer pull",
                "gun",
                [
                    (x + s * 0.14, y, 0.62),
                    (x + s * 0.136, y - 0.02, 0.679),
                    (x + s * 0.249, y - 0.02, 0.679),
                    (x + s * 0.255, y, 0.62),
                ],
                0.009,
            )
for j in range(9):
    x = -0.916 + rand.uniform(-0.025, 0.025)
    y = 0.877 + j * 0.008
    z = 0.124 + rand.uniform(-0.022, 0.022)
    box("Intake file", "card" if j % 3 else "saddle", (x, y, z), (0.259, 0.007, 0.35), 0.001)
    box("Unfiled leaves", "linen", (x, y + 0.003, z + 0.004), (0.25, 0.004, 0.352), 0.001)
for j in range(5):
    box(
        "Personnel forms",
        "linen" if j % 2 else "paper",
        (-1.786 + j * 0.004, 0.876 + 0.002 * j, 0.475),
        (0.29, 0.002, 0.25),
        0.0005,
    )
# A bent brass lamp and opal diffuser, Bakelite switch, short pull chain.
ax, az = -2.113, 0.344
assembly("BankLamp", (ax, 0.87, az))
spin(
    "Bronze base",
    "brass",
    (ax, 0.875, az),
    [
        (0, 0.141),
        (0.016, 0.141),
        (0.02, 0.129),
        (0.026, 0.134),
        (0.054, 0.079),
        (0.06, 0.048),
        (0.068, 0.048),
        (0.088, 0.028),
    ],
    Y,
    64,
)
spin(
    "Turned brass post",
    "brass",
    (ax, 0.95, az),
    [(0, 0.026), (0.04, 0.034), (0.072, 0.021), (0.44, 0.016), (0.481, 0.027), (0.501, 0.025)],
    Y,
)
for j in [0, 0.035, 0.32, 0.33, 0.41, 0.46]:
    spin("Lamp collar", "lit", (ax, 1.018 + j, az), [(0, 0.024), (0.004, 0.025), (0.009, 0.024)], Y)
for s in [-1, 1]:
    path(
        "Shade cradle",
        "brass",
        [
            (ax, 1.43, az),
            (ax + s * 0.148, 1.454, az),
            (ax + s * 0.193, 1.52, az),
            (ax + s * 0.193, 1.609, az),
        ],
        0.011,
    )
    spin(
        "Shade thumbwheel",
        "brass",
        (ax + s * 0.194, 1.609, az),
        [(-0.026, 0.019), (0.025, 0.019), (0.026, 0.016)],
        X,
    )
profile = [
    (az - 0.125, 1.549),
    (az - 0.095, 1.627),
    (az - 0.065, 1.664),
    (az - 0.022, 1.681),
    (az + 0.051, 1.681),
    (az + 0.108, 1.64),
    (az + 0.146, 1.55),
]
extrude("Green cased glass", "shade", profile, (ax - 0.174, ax + 0.174), "x", 0.024, 5)
box("Ivory diffuser", "light", (ax, 1.547, az + 0.014), (0.315, 0.021, 0.24), 0.01, 3)
for s in (-1, 1):
    path("Shade welt", "brass", [(ax + s * 0.154, y, z) for z, y in profile], 0.0036)
    path("Rim", "lit", [(ax + s * 0.163, 1.548, az - 0.11), (ax + s * 0.163, 1.548, az + 0.135)], 0.003)
    path(
        "Rim",
        "lit",
        [
            (ax - 0.158, 1.549, az + (0.146 if s == 1 else -0.125)),
            (ax + 0.158, 1.549, az + (0.146 if s == 1 else -0.125)),
        ],
        0.003,
    )
for j in range(31):
    spin(
        "Pull chain bead",
        "lit",
        (ax + 0.134, 1.545 - 0.009 * j, az + 0.076),
        [(-0.004, 0.002), (-0.001, 0.004), (0.002, 0.004), (0.005, 0.002)],
        Y,
        7,
    )
spin(
    "Switch weight",
    "brass",
    (ax + 0.134, 1.273, az + 0.076),
    [(-0.034, 0.007), (-0.021, 0.014), (-0.002, 0.006)],
    Y,
)
path(
    "Cloth flex",
    "cable",
    [
        (ax, 0.895, az),
        (-2.31, 0.879, 0.159),
        (-2.43, 0.882, 0.052),
        (-2.51, 0.875, -0.13),
        (-2.51, 0.63, -0.25),
    ],
    0.007,
)
# The street door is genuinely pierced, with a window and crash bar per leaf.
assembly("Threshold")
for s in (-1, 1):
    x = 1 + s * 1.148
    box("Jamb", "tide", (x, 1.34, -2.678), (0.135, 2.68, 0.277), 0.012)
    box("Worn reveal", "brass", (x - s * 0.049, 1.3, -2.536), (0.027, 2.6, 0.026), 0.004)
    for y in [0.246, 1.31, 2.36]:
        spin("Gate pintle", "gun", (x - s * 0.069, y, -2.548), [(-0.103, 0.023), (0.104, 0.023)], Y, 18)
    box("Waiting hall", "plaster", (1 + s * 2.495, 1.86, -2.9), (2.75, 3.72, 0.274), 0.008)
    box("Dado", "wainscot", (1 + s * 2.495, 0.666, -2.73), (2.75, 1.33, 0.062))
    for y in [0.095, 1.325]:
        box("Door surround", "black", (1 + s * 2.495, y, -2.674), (2.75, 0.064, 0.088))
    for y in [1.371, 2.801]:
        box("Painted brass dado", "brass", (1 + s * 2.495, y, -2.717), (2.77, 0.018, 0.039))
    for i in range(4):
        frame(
            "Wall moulding",
            "tide",
            1 + s * (1.525 + i * 0.67),
            0.69,
            -2.682,
            0.566,
            0.94,
            0.044,
            0.024,
            0.003,
        )
box("Exit transom", "plaster", (1, 3.14, -2.864), (2.25, 1.13, 0.28))
box("Lintel", "tide", (1, 2.634, -2.671), (2.435, 0.127, 0.294), 0.01)
box("Quartz stop", "gun", (1, 0.011, -2.674), (2.21, 0.027, 0.283))
for j in range(7):
    box("Anti-slip", "tin", (1, 0.026, -2.784 + 0.036 * j), (2.17, 0.004, 0.013))
box("Enamel EXIT case", "night", (1, 2.925, -2.594), (1.003, 0.355, 0.24), 0.034, 4)
frame("Emergency sign surround", "brass", 1, 2.925, -2.458, 0.951, 0.304, 0.044, 0.021, 0.005)
for x in [0.21, 1.79]:
    path("Protected conduit", "gun", [(x, 2.702, -2.66), (x, 2.93, -2.66), (1, 2.93, -2.66)], 0.016)
for s in (-1, 1):
    hinge = 1 + s * 1.076
    x = hinge - s * 0.535
    z = -2.65
    assembly("WestDoor" if s == -1 else "EastDoor", (hinge, 0.03, z))
    for y, h in [(0.656, 1.225), (2.35, 0.436)]:
        box("Panel core", "jade", (x, y, z), (1.065, h, 0.116), 0.007)
    for q in (-1, 1):
        box("Glazing stile", "jade", (x + q * 0.423, 1.70, z), (0.219, 0.897, 0.116), 0.006)
        face = z + q * 0.069
        frame("Recessed panel", "ridge", x, 0.746, face, 0.918, 0.715, 0.039, 0.049, 0.006)
        frame("Glazing stop", "gun", x, 1.703, face, 0.724, 0.977, 0.037, 0.061, 0.007)
        box("Kick plate", "gun", (x, 0.19, face), (0.997, 0.233, 0.022), 0.005)
        box("Panic pad", "black", (x, 1.11, z + q * 0.105), (0.922, 0.122, 0.103), 0.024, 3)
        box("Panic bar", "tin", (x, 1.11, z + q * 0.153), (0.83, 0.097, 0.036), 0.014, 3)
        box("Vertical brass edge", "brass", (x - s * 0.502, 1.297, face), (0.031, 2.49, 0.015))
    for j in range(10):
        path(
            "Wired glass", "gun", [(x + j * 0.06 - 0.27, 1.273, z), (x + j * 0.06 - 0.27, 2.14, z)], 0.0018, 5
        )
    for j in range(13):
        path(
            "Wired glass",
            "gun",
            [(x - 0.31, 1.305 + j * 0.066, z), (x + 0.31, 1.305 + j * 0.066, z)],
            0.0018,
            5,
        )
    for j in range(3):
        rivet(x - s * 0.502, 0.199 + 1.08 * j, -2.573, 0.008, "tin")
    if s == 1:
        box("Door closer", "gun", (x, 2.422, -2.56), (0.57, 0.131, 0.08), 0.018)

assembly("Booth")
box("Booth foot", "wainscot", (-1.889, 0.55, -0.403), (3.438, 1.1, 0.174))
for x in [-3.469, -2.71, -1.94, -1.18, -0.414, -0.216]:
    box("Glazing mullion", "night", (x, 2.16, -0.402), (0.078, 2.64, 0.132), 0.006)
    box("Window bead", "brass", (x, 2.16, -0.328), (0.016, 2.64, 0.022))
for y in [1.032, 2.426, 3.389]:
    box("Cross rail", "night", (-1.844, y, -0.4), (3.31, 0.089, 0.18), 0.006)
    box("Cross rail trim", "gun", (-1.844, y, -0.299), (3.3, 0.027, 0.036))
box("Alarm relay", "night", (-0.227, 1.974, -0.28), (0.244, 0.38, 0.15), 0.009)
spin("Alarm housing", "gun", (-0.227, 2.04, -0.222), [(0, 0.114), (0.044, 0.116), (0.062, 0.096)])
spin(
    "Ruby glass",
    "alarm",
    (-0.227, 2.04, -0.19),
    [(0, 0.082), (0.044, 0.081), (0.077, 0.061), (0.083, 0.042)],
    steps=36,
)
for j in range(4):
    rivet(-0.227 + (-1) ** j * 0.099, 1.82 + 0.307 * (j // 2), -0.201, 0.007)
for j in range(2):
    path(
        "Relay supply",
        "gun",
        [
            (-0.253 + j * 0.05, 2.161, -0.254),
            (-0.253 + j * 0.05, 3.049, -0.254),
            (-0.323 + j * 0.05, 3.151 + j * 0.05, -0.254),
            (-3.31, 3.151 + j * 0.05, -0.254),
        ],
        0.013,
    )
# Fire separation wall, waiting-room conduits and side light.
box("Coffered ceiling", "hall", (0, 3.6, 0.23), (8, 0.22, 7))
box("East wall", "plaster", (3.079, 1.8, 0.316), (0.255, 3.61, 6.15))
for y in [0.105, 1.253, 3.32]:
    box("East rail", "black", (2.918, y, 0.316), (0.117, 0.077, 6.15))
for k in range(4):
    y = 2.857 + 0.109 * k
    path(
        "Bent service main",
        "copper" if k == 1 else "tide",
        [
            (2.748, y, 3.2),
            (2.748, y, -2.224),
            (2.695, y, -2.381),
            (2.552, y, -2.456),
            (2.38, y, -2.489),
            (2.273, y, -2.605),
            (2.273, y, -2.823),
        ],
        0.035,
        12,
    )
    for z in [-2, -0.37, 1.36, 2.99]:
        spin(
            "Raised coupling",
            "brass",
            (2.748, y, z),
            [(-0.04, 0.042), (-0.03, 0.05), (0.03, 0.05), (0.04, 0.042)],
            steps=12,
        )
for j in range(4):
    z = j * 1.319 - 1.611
    box("Stormlight fixture", "night", (2.91, 2.137, z), (0.144, 0.735, 0.33), 0.039)
    box("Opal glass", "light", (2.822, 2.137, z), (0.114, 0.624, 0.217), 0.048, 4)
    for k in range(6):
        box("Fixture guard", "gun", (2.759, 1.92 + k * 0.084, z), (0.027, 0.015, 0.272))

# The west wall is in Gary's return shot. The row of brass hooks matters:
# everyone except the person on the last shift has collected their coat.
assembly("CloakRoom")
box("West side of lobby", "plaster", (-3.712, 1.71, -0.15), (0.201, 3.64, 7.072))
box("Return wall", "plaster", (-3.244, 1.783, -2.897), (1.462, 3.76, 0.269))
box("Wainscot return", "wainscot", (-3.244, 0.666, -2.73), (1.46, 1.33, 0.062))
box("Side dado", "wainscot", (-3.572, 0.667, -1.627), (0.102, 1.34, 2.37))
for y in [0.105, 1.303, 3.318]:
    box("West plate", "black", (-3.53, y, -1.608), (0.136, 0.076, 2.378), 0.007)
for y in [0.098, 1.315, 1.373, 2.8]:
    box("Bead", "brass", (-3.218, y, -2.679), (1.436, 0.017, 0.043))
for j in range(3):
    x = -2.856 + j * 0.932
    box("Painted locker", "jade", (x, 1.084, -2.495), (0.903, 2.08, 0.324), 0.038, 3)
    for i in (-1, 1):
        q = x + i * 0.218
        box("Locker door", "tide", (q, 1.074, -2.312), (0.412, 1.92, 0.037), 0.015, 3)
        frame("Embossed lip", "bottle", q, 1.084, -2.293, 0.341, 1.76, 0.012, 0.017, 0.003)
        frame("Number tag", "brass", q, 1.788, -2.28, 0.147, 0.068, 0.027, 0.012, 0.003)
        box("Intake number", "card", (q, 1.788, -2.28), (0.131, 0.049, 0.012))
        for k in range(5):
            box("Vent fold", "night", (q, 1.481 + 0.045 * k, -2.28), (0.233, 0.021, 0.046), 0.009, 2)
        path(
            "Nickel pull",
            "tin",
            [
                (q + 0.106, 1.054, -2.307),
                (q + 0.106, 1.022, -2.214),
                (q + 0.106, 0.935, -2.214),
                (q + 0.106, 0.918, -2.307),
            ],
            0.011,
        )
        for y in [0.27, 1.81]:
            spin("Locker hinge", "gun", (q - 0.201, y, -2.295), [(-0.081, 0.013), (0.081, 0.013)], Y, 12)
    for s in (-1, 1):
        box("Steel foot", "gun", (x + 0.367 * s, 0.034, -2.509), (0.042, 0.069, 0.251))
for j in range(3):
    x = -1.974 + 0.205 * j
    spin("Coat anchor", "black", (x, 2.411, -2.754), [(0, 0.047), (0.043, 0.044)], steps=22)
    path(
        "Coat hook",
        "brass",
        [(x, 2.443, -2.73), (x, 2.354, -2.702), (x, 2.33, -2.632), (x, 2.36, -2.581), (x, 2.388, -2.581)],
        0.014,
    )
# One visitor pass still hangs on the middle hook.
path(
    "Cotton lanyard",
    "maroon",
    [(-1.767, 2.379, -2.563), (-1.826, 2.171, -2.227), (-1.788, 1.977, -2.215), (-1.748, 2.153, -2.225)],
    0.009,
    9,
    True,
)
box("Battered pass", "paper", (-1.79, 1.922, -2.201), (0.102, 0.134, 0.004))
box("Carmine band", "maroon", (-1.79, 1.943, -2.197), (0.101, 0.024, 0.003))
spin("Key clip", "lit", (-1.79, 1.983, -2.195), [(0, 0.013), (0.012, 0.011)], steps=12)
publish("last-minute")
