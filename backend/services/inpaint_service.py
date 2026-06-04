import uuid
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from database import UPLOADS_DIR


async def inpaint_image(original_path: str, mask_path: str) -> str:
    original = Image.open(original_path).convert("RGB")
    mask = Image.open(mask_path).convert("L")

    original_array = np.array(original)
    mask_array = np.array(mask)

    white_pixels = mask_array > 128
    if white_pixels.any():
        blurred = original.filter(ImageFilter.GaussianBlur(radius=15))
        blurred_array = np.array(blurred)
        original_array[white_pixels] = blurred_array[white_pixels]

    result = Image.fromarray(original_array)

    repaired_filename = f"repaired_{uuid.uuid4().hex[:8]}.png"
    repaired_path = UPLOADS_DIR / repaired_filename
    result.save(str(repaired_path))

    return str(repaired_path)
