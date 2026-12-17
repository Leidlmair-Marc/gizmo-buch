"""Erzeugt die Splash-Bilder und den QR-Code aus icon-1024.png.

Aufruf im Projektordner:
    python tools/make_assets.py                                    nur Splash-Bilder
    python tools/make_assets.py https://NAME.github.io/REPO/       Splash-Bilder und QR-Code

Benötigt:  python -m pip install pillow qrcode
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ICON = ROOT / "icons" / "foto-2-karton" / "icon-1024.png"  # hier ein anderes Icon wählen
CREAM = "#FFF7EE"
BROWN = "#5A4636"
PINK = "#F2A7A5"

# Muss zu den <link rel="apple-touch-startup-image">-Zeilen in index.html passen.
SPLASH_SIZES = [
    (750, 1334), (828, 1792), (1125, 2436), (1170, 2532), (1179, 2556), (1206, 2622),
    (1242, 2208), (1242, 2688), (1260, 2736), (1284, 2778), (1290, 2796), (1320, 2868),
]


def rounded(image, radius):
    scale = 4  # groß zeichnen und verkleinern ergibt glatte Ecken
    mask = Image.new("L", (image.width * scale, image.height * scale), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, mask.width - 1, mask.height - 1], radius * scale, fill=255)
    result = image.convert("RGBA")
    result.putalpha(mask.resize(image.size, Image.LANCZOS))
    return result


def font(size):
    for name in ("segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def paw(draw, cx, cy, size):
    unit = size / 64
    for x, y, rx, ry in [(11, 28, 7, 9), (24, 13, 7, 9.5), (40, 13, 7, 9.5), (53, 28, 7, 9), (32, 45, 17, 14)]:
        left, top = cx + (x - 32) * unit, cy + (y - 32) * unit
        draw.ellipse([left - rx * unit, top - ry * unit, left + rx * unit, top + ry * unit], fill=PINK)


def make_splash(icon):
    target = ROOT / "img" / "splash"
    target.mkdir(parents=True, exist_ok=True)
    for width, height in SPLASH_SIZES:
        screen = Image.new("RGB", (width, height), CREAM)
        side = round(width * 0.56)
        picture = rounded(icon.resize((side, side), Image.LANCZOS), round(side * 0.224))
        top = round(height * 0.44 - side / 2)
        screen.paste(picture, ((width - side) // 2, top), picture)
        draw = ImageDraw.Draw(screen)
        draw.text((width / 2, top + side + width * 0.11), "Gizmos Erinnerungsbuch",
                  font=font(round(width * 0.062)), fill=BROWN, anchor="mm")
        paw(draw, width / 2, top + side + width * 0.24, width * 0.09)
        # 256 Farben halten die Dateien klein.
        screen.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(
            target / f"{width}x{height}.png", optimize=True)
    total = sum(f.stat().st_size for f in target.glob("*.png"))
    print(f"{len(SPLASH_SIZES)} Splash-Bilder in img/splash ({total / 1048576:.1f} MB)")


def make_qr(url, icon):
    import qrcode
    from qrcode.constants import ERROR_CORRECT_H

    code = qrcode.QRCode(error_correction=ERROR_CORRECT_H, box_size=28, border=4)
    code.add_data(url)
    code.make(fit=True)
    image = code.make_image(fill_color="#3F2F24", back_color="white").convert("RGB")

    # Gizmo in die Mitte; die hohe Fehlerkorrektur gleicht die verdeckten Felder aus.
    side = round(image.width * 0.2)
    pad = round(side * 0.09)
    plate = rounded(Image.new("RGB", (side + 2 * pad, side + 2 * pad), "white"), round((side + 2 * pad) * 0.22))
    picture = rounded(icon.resize((side, side), Image.LANCZOS), round(side * 0.22))
    plate.paste(picture, (pad, pad), picture)
    image.paste(plate, ((image.width - plate.width) // 2, (image.height - plate.height) // 2), plate)

    target = ROOT / "karte" / "qr-code.png"
    target.parent.mkdir(exist_ok=True)
    image.save(target, dpi=(300, 300))
    print(f"QR-Code für {url} -> {target} ({image.width}x{image.height} px)")
    check_qr(target, url)


def check_qr(path, url):
    """Liest den Code probehalber wieder ein, falls OpenCV installiert ist."""
    try:
        import cv2
    except ImportError:
        print("Bitte den QR-Code vor dem Drucken mit dem Handy testen.")
        return
    picture = cv2.imread(str(path))
    picture = cv2.resize(picture, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)
    text = cv2.QRCodeDetector().detectAndDecode(picture)[0]
    print("Probe-Lesen: OK" if text == url else "Probe-Lesen nicht gelungen: bitte mit dem Handy testen!")


if __name__ == "__main__":
    source = Image.open(ICON).convert("RGB")
    make_splash(source)
    if len(sys.argv) > 1:
        make_qr(sys.argv[1], source)
    else:
        print("Kein QR-Code: dafür die App-Adresse als Argument angeben.")
