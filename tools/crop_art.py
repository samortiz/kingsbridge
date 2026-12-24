"""Cuts the drawings out of the photos of the cards, into assets/photo_drawings/<card id>.webp.

The game shows the redrawn versions in client/public/art/. These are the originals to compare them with.

Setup:  python3 -m venv /tmp/art && /tmp/art/bin/pip install opencv-python-headless
Run:    /tmp/art/bin/python tools/crop_art.py

To use better photos, add them to assets/source_photos and change the positions below.
"""
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/photo_drawings"
CARD = (600, 960)  # every card is straightened to this size
LONGEST = 360  # pixels of a finished drawing

# Cards that lie apart are found by looking for their outline around this point (in the upright photo).
FOUND = {
    1: {
        "minnows": (266, 273), "grunt": (502, 257), "untap": (723, 259), "drip": (935, 272), "dry": (1140, 300),
        "mackerel": (1364, 303), "shock": (1784, 310), "zap": (246, 613), "energy-shield": (1154, 645),
        "soldier": (1378, 664), "furry": (1605, 647), "flash-bomb": (1828, 664), "burning-cheese": (1352, 995),
        "blob": (1571, 997), "fire-ball": (169, 1361), "fire-worm": (418, 1380), "restore": (1866, 1394),
    },
    2: {
        "fire-flower": (369, 270), "chompy": (615, 280), "rot": (856, 286), "bark-skin": (1083, 293),
        "wizard-thief": (1300, 281), "spy-bush": (1522, 280), "campfire": (1755, 306), "flaming-sword": (860, 638),
        "liquid-skin": (1098, 621), "fox": (1759, 638), "water-shield": (301, 1026), "fire-shield": (574, 1016),
        "catapult": (850, 1012), "tree": (1771, 1011), "sprint": (575, 1428), "worker": (1572, 1371), "dace": (1812, 1386),
    },
    3: {
        "boost": (479, 381), "obsidian-skin": (748, 379), "parasite": (1034, 377), "salvage": (1309, 349),
        "live-wire": (1589, 364), "block": (165, 835), "napalm": (462, 834), "trout": (762, 819),
        "fire-bomb": (149, 1304), "fencer": (462, 1257), "heal": (779, 1258), "rock-skin": (1650, 1241), "spark": (1933, 1271),
    },
}

# Cards that touch others: their corners in the photo as it was taken, clockwise from the card's top left.
CORNERS = {
    1: {
        "twinkle": [(395, 440), (588, 447), (575, 755), (374, 750)],
        "electric-eel": [(602, 435), (792, 447), (769, 759), (581, 748)],
        "light-bulb": [(1046, 820), (1238, 818), (1245, 1150), (1049, 1138)],
        "barracuda": [(576, 1175), (782, 1190), (745, 1540), (535, 1525)],
        "swap": [(775, 1180), (974, 1172), (985, 1520), (777, 1533)],
        "wet": [(1010, 1196), (1203, 1195), (1208, 1547), (1004, 1550)],
    },
    2: {
        "leaf-shield": [(431, 718), (415, 937), (57, 920), (52, 705)],
        "candle": [(454, 993), (455, 1207), (78, 1196), (74, 990)],
        "flare-squid": [(441, 1242), (440, 1437), (74, 1454), (60, 1243)],
        "fizz-blizz": [(834, 982), (842, 1188), (496, 1203), (482, 997)],
        "princess": [(843, 1198), (865, 1402), (524, 1447), (495, 1245)],
        "the-spy": [(836, 1420), (862, 1617), (524, 1677), (493, 1477)],
        "lightning": [(1197, 1442), (1192, 1640), (862, 1636), (867, 1442)],
        "lava-lump": [(1197, 265), (1182, 472), (838, 433), (857, 213)],
        "phoenix": [(1167, 481), (1173, 686), (833, 691), (826, 475)],
    },
    3: {
        "tentacular": [(1051, 926), (1054, 1168), (651, 1171), (650, 928)],
        "resistance-skin": [(1062, 1186), (1079, 1422), (683, 1454), (667, 1218)],
        "splash": [(645, 1245), (628, 1483), (219, 1457), (234, 1216)],
        "shield": [(1074, 1485), (1069, 1722), (672, 1711), (679, 1481)],
        "leech": [(1048, 1748), (1022, 1986), (629, 1950), (655, 1714)],
    },
}

# The top and bottom of each drawing, as parts of the card's height.
ROWS = {
    "twinkle": (0.225, 0.62), "electric-eel": (0.26, 0.61), "light-bulb": (0.245, 0.62), "barracuda": (0.27, 0.56),
    "swap": (0.275, 0.585), "wet": (0.27, 0.52), "minnows": (0.25, 0.50), "grunt": (0.29, 0.60), "untap": (0.27, 0.58),
    "drip": (0.228, 0.61), "dry": (0.272, 0.58), "mackerel": (0.28, 0.49), "shock": (0.225, 0.545), "zap": (0.34, 0.662),
    "energy-shield": (0.268, 0.62), "soldier": (0.29, 0.60), "furry": (0.222, 0.555), "flash-bomb": (0.26, 0.565),
    "burning-cheese": (0.07, 0.53), "blob": (0.27, 0.53), "fire-ball": (0.26, 0.52), "fire-worm": (0.31, 0.57),
    "restore": (0.24, 0.53), "leaf-shield": (0.285, 0.665), "candle": (0.27, 0.50), "flare-squid": (0.195, 0.64),
    "fizz-blizz": (0.35, 0.57), "princess": (0.235, 0.645), "the-spy": (0.235, 0.54), "lightning": (0.30, 0.64),
    "lava-lump": (0.26, 0.575), "phoenix": (0.235, 0.565), "fire-flower": (0.29, 0.565), "chompy": (0.21, 0.57),
    "rot": (0.32, 0.645), "bark-skin": (0.21, 0.42), "wizard-thief": (0.24, 0.545), "spy-bush": (0.225, 0.56),
    "campfire": (0.28, 0.57), "flaming-sword": (0.21, 0.60), "liquid-skin": (0.33, 0.52), "fox": (0.185, 0.55),
    "water-shield": (0.265, 0.655), "fire-shield": (0.255, 0.60), "catapult": (0.30, 0.57), "tree": (0.205, 0.69),
    "sprint": (0.32, 0.545), "worker": (0.25, 0.54), "dace": (0.22, 0.42), "tentacular": (0.175, 0.585),
    "resistance-skin": (0.28, 0.47), "splash": (0.30, 0.745), "shield": (0.29, 0.59), "leech": (0.225, 0.60),
    "boost": (0.325, 0.50), "obsidian-skin": (0.27, 0.49), "parasite": (0.33, 0.58), "salvage": (0.33, 0.50),
    "live-wire": (0.345, 0.57), "block": (0.365, 0.575), "napalm": (0.34, 0.50), "trout": (0.255, 0.45),
    "fire-bomb": (0.26, 0.475), "fencer": (0.30, 0.545), "heal": (0.335, 0.55), "rock-skin": (0.265, 0.47), "spark": (0.265, 0.53),
}
# The left and right of the drawings that need something other than the usual.
USUAL_COLUMNS = (0.06, 0.94)
COLUMNS = {"twinkle": (0.03, 0.97), "barracuda": (0.03, 0.985), "chompy": (0.06, 0.985), "flare-squid": (0.0, 0.76), "salvage": (0.3, 0.57)}
# Writing that is beside a drawing: left, top, right, bottom of what to wipe.
WIPE = {
    "burning-cheese": [(0, 0, 0.44, 0.125), (0.64, 0, 1, 0.12)],
    "princess": [(0, 0.6, 0.525, 1), (0.6, 0.585, 1, 1)],
    "parasite": [(0.45, 0.55, 1, 1)],
}


def upright(photo: np.ndarray) -> np.ndarray:
    """Two of the photos were taken with the cards lying on their side."""
    return cv2.rotate(photo, cv2.ROTATE_90_COUNTERCLOCKWISE) if photo.shape[0] > photo.shape[1] else photo


def outlines(photo: np.ndarray) -> list:
    grey = cv2.GaussianBlur(cv2.cvtColor(photo, cv2.COLOR_BGR2GRAY), (5, 5), 0)
    white = cv2.morphologyEx((grey > 95).astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    contours, _ = cv2.findContours(white, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    return [cv2.minAreaRect(c) for c in contours if 40_000 < cv2.contourArea(c) < 115_000]


def clockwise(box: np.ndarray) -> np.ndarray:
    """Corners from the top left. Good for cards that are only slightly tilted."""
    total, difference = box.sum(axis=1), box[:, 0] - box[:, 1]
    return np.array([box[total.argmin()], box[difference.argmax()], box[total.argmax()], box[difference.argmin()]])


def straighten(photo: np.ndarray, corners: np.ndarray) -> np.ndarray:
    w, h = CARD
    target = np.array([(0, 0), (w, 0), (w, h), (0, h)], np.float32)
    return cv2.warpPerspective(photo, cv2.getPerspectiveTransform(corners.astype(np.float32), target), CARD, flags=cv2.INTER_CUBIC)


def clean(card: np.ndarray) -> np.ndarray:
    """Makes the paper white whatever the light was, and the ink stronger."""
    small = cv2.resize(card, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    # The paper's own brightness: the lightest thing nearby, smoothed.
    paper = cv2.morphologyEx(small, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)), borderType=cv2.BORDER_REPLICATE)
    paper = cv2.resize(cv2.GaussianBlur(paper, (0, 0), 12), CARD).astype(np.float32)
    even = np.clip(card / np.maximum(paper, 1), 0, 1)
    even = np.clip((even - 0.12) / (0.90 - 0.12), 0, 1)
    hsv = cv2.cvtColor(even.astype(np.float32), cv2.COLOR_BGR2HSV)
    # Pale, bright and hardly coloured is paper with a tint from the lamp, not ink.
    paperness = np.clip((hsv[..., 2] - 0.80) / 0.12, 0, 1) * np.clip((0.26 - hsv[..., 1]) / 0.10, 0, 1)
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.35, 0, 1) * (1 - paperness)
    hsv[..., 2] += (1 - hsv[..., 2]) * paperness
    return (cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR) * 255).round().astype(np.uint8)


def trim(art: np.ndarray, margin: int = 10) -> np.ndarray:
    """Cuts off the empty paper around the drawing."""
    ink = cv2.morphologyEx((art.min(axis=2) < 200).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    ys, xs = np.nonzero(ink)
    if len(ys) == 0:
        return art
    return art[max(0, ys.min() - margin): ys.max() + margin, max(0, xs.min() - margin): xs.max() + margin]


def cards() -> dict[str, np.ndarray]:
    result = {}
    for n in (1, 2, 3):
        taken = cv2.imread(str(ROOT / f"assets/source_photos/cards_{n}.jpg"))
        for name, corners in CORNERS[n].items():
            result[name] = straighten(taken, np.array(corners))
        photo = upright(taken)
        rects = outlines(photo)
        for name, (x, y) in FOUND[n].items():
            rect = min(rects, key=lambda r: abs(r[0][0] - x) + abs(r[0][1] - y))
            if abs(rect[0][0] - x) + abs(rect[0][1] - y) > 40:
                raise SystemExit(f"No card found for {name} in photo {n}")
            result[name] = straighten(photo, clockwise(cv2.boxPoints(rect)))
    return result


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, card in cards().items():
        w, h = CARD
        (left, right), (top, bottom) = COLUMNS.get(name, USUAL_COLUMNS), ROWS[name]
        card = clean(card)
        for x1, y1, x2, y2 in WIPE.get(name, []):
            card[int(y1 * h): int(y2 * h), int(x1 * w): int(x2 * w)] = 255
        art = trim(card[int(top * h): int(bottom * h), int(left * w): int(right * w)])
        scale = LONGEST / max(art.shape[:2])
        art = cv2.resize(art, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC)
        cv2.imwrite(str(OUT / f"{name}.webp"), art, [cv2.IMWRITE_WEBP_QUALITY, 82])
    print(f"{len(list(OUT.glob('*.webp')))} drawings in {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
