"""Create web-sized assets and a QA contact sheet from generated originals."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets" / "motifs"
NAMES = ["fuchs", "katze", "schmetterling", "schildkroete", "sonnenblumen",
         "leuchtturm", "bergsee", "ballon", "waldhuette", "zitrus"]


def main():
    sheet = Image.new("RGB", (1000, 440), "#f4f1e8")
    draw = ImageDraw.Draw(sheet)
    for i, name in enumerate(NAMES):
        with Image.open(ASSETS / f"{name}.png") as original:
            image = original.convert("RGB")
            image.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
            image.save(ASSETS / f"{name}.webp", quality=86, method=6)
            image.thumbnail((240, 240), Image.Resampling.LANCZOS)
            image.save(ASSETS / f"{name}-thumb.webp", quality=80, method=6)
            image.thumbnail((192, 192), Image.Resampling.LANCZOS)
            x, y = (i % 5) * 200 + 4, (i // 5) * 220
            sheet.paste(image, (x, y))
            draw.text((x + 4, y + 197), name, fill="#263c30")
    destination = ROOT / "tmp" / "motifs-contact-sheet.jpg"
    destination.parent.mkdir(exist_ok=True)
    sheet.save(destination, quality=90)
    print(f"10 full images and 10 thumbnails prepared. QA: {destination}")


if __name__ == "__main__":
    main()
