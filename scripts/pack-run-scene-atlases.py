"""Pack the approved transparent loops for the Three.js preview (Pillow required)."""

import json
import sys
from pathlib import Path

from PIL import Image, ImageSequence


ASSETS = Path(__file__).resolve().parents[1] / "public/images/run-scenes"
SIZE = (256, 285)
TEXTURE_EDGE = 2048
GUTTER = 1
MOBILE_SIZE = (144, 160)


def pack_mobile(mode):
    with Image.open(ASSETS / f"athlete-{mode}.webp") as clip:
        frames, durations = [], []
        for index, frame in enumerate(ImageSequence.Iterator(clip)):
            frame.load()
            if index % 2 == 0:
                frames.append(frame.convert("RGBA").resize(MOBILE_SIZE, Image.Resampling.LANCZOS))
                durations.append(0)
            durations[-1] += frame.info["duration"]
    width, height = MOBILE_SIZE
    columns = min(10, len(frames))
    rows = (len(frames) + columns - 1) // columns
    sheet = Image.new("RGBA", (columns * width, rows * height))
    for index, frame in enumerate(frames):
        sheet.paste(frame, ((index % columns) * width, (index // columns) * height))
    destination = ASSETS / "atlases" / mode
    destination.mkdir(parents=True, exist_ok=True)
    sheet.save(destination / "mobile.webp", quality=78, method=6)
    data = {"width": width, "height": height, "columns": columns, "durations": durations}
    (destination / "mobile.json").write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")


def pack(mode):
    with Image.open(ASSETS / f"athlete-{mode}.webp") as clip:
        frames = [
            (frame.convert("RGBA").resize(SIZE, Image.Resampling.LANCZOS), frame.info["duration"])
            for frame in ImageSequence.Iterator(clip)
        ]
    bounds = [frame.getchannel("A").getbbox() for frame, _ in frames]
    left, top = min(box[0] for box in bounds), min(box[1] for box in bounds)
    right, bottom = max(box[2] for box in bounds), max(box[3] for box in bounds)
    width, height = right - left, bottom - top
    pitch_x, pitch_y = width + 2 * GUTTER, height + 2 * GUTTER
    columns, rows = TEXTURE_EDGE // pitch_x, TEXTURE_EDGE // pitch_y
    page_size = columns * rows
    destination = ASSETS / "atlases" / mode
    destination.mkdir(parents=True, exist_ok=True)
    pages = []
    for start in range(0, len(frames), page_size):
        batch = frames[start:start + page_size]
        page_columns = min(columns, len(batch))
        page_rows = (len(batch) + page_columns - 1) // page_columns
        sheet = Image.new("RGBA", (page_columns * pitch_x, page_rows * pitch_y))
        for index, (frame, _) in enumerate(batch):
            x = (index % page_columns) * pitch_x + GUTTER
            y = (index // page_columns) * pitch_y + GUTTER
            sheet.paste(frame.crop((left, top, right, bottom)), (x, y))
        name = f"frames-{len(pages)}.webp"
        sheet.save(destination / name, quality=86, method=4)
        pages.append({"image": name, "columns": page_columns, "count": len(batch)})
    data = {
        "size": SIZE,
        "region": [left, top, width, height],
        "gutter": GUTTER,
        "pages": pages,
        "durations": [duration for _, duration in frames],
    }
    (destination / "timeline.json").write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    for scene in ("desk-break", "weekend-at-home", "incline-training"):
        if "--mobile-only" not in sys.argv[1:]:
            pack(scene)
        pack_mobile(scene)
