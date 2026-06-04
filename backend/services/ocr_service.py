import random

from models import OcrCharResult, OcrColumnResult, OcrResult

CLASSICAL_CHARS = list("子曰學而時習之不亦說乎有朋自遠方來不亦樂乎人不知而不慍不亦君子乎")

IMAGE_WIDTH = 800
IMAGE_HEIGHT = 1200
COLUMN_WIDTH = 70
CHAR_HEIGHT = 48
CHAR_WIDTH = 44
COLUMN_GAP = 12
MARGIN_TOP = 40
MARGIN_RIGHT = 60


def generate_mock_ocr(task_id: str) -> OcrResult:
    num_columns = random.randint(5, 8)
    columns: list[OcrColumnResult] = []
    all_chars: list[str] = []

    for col_idx in range(num_columns):
        num_chars = random.randint(8, 15)

        x_right = IMAGE_WIDTH - MARGIN_RIGHT - col_idx * (COLUMN_WIDTH + COLUMN_GAP)
        x_left = x_right - COLUMN_WIDTH
        y_top = MARGIN_TOP
        y_bottom = MARGIN_TOP + num_chars * CHAR_HEIGHT

        column_bbox = [
            float(max(0, x_left)),
            float(y_top),
            float(min(IMAGE_WIDTH, x_right)),
            float(min(IMAGE_HEIGHT, y_bottom)),
        ]

        characters: list[OcrCharResult] = []
        for c_idx in range(num_chars):
            is_unrecognized = random.random() < 0.12
            if is_unrecognized:
                char = random.choice(["?", "？", ""])
            else:
                char = random.choice(CLASSICAL_CHARS)
            all_chars.append(char)

            if is_unrecognized:
                confidence = round(random.uniform(0.0, 0.15), 2)
            else:
                confidence = round(random.uniform(0.50, 0.99), 2)

            cx = max(0, x_left) + (COLUMN_WIDTH - CHAR_WIDTH) / 2
            cy = y_top + c_idx * CHAR_HEIGHT

            char_bbox = [
                float(max(0, cx)),
                float(cy),
                float(min(IMAGE_WIDTH, cx + CHAR_WIDTH)),
                float(min(IMAGE_HEIGHT, cy + CHAR_HEIGHT - 4)),
            ]
            characters.append(OcrCharResult(char=char, bbox=char_bbox, confidence=confidence))

        columns.append(OcrColumnResult(columnIndex=col_idx, bbox=column_bbox, characters=characters))

    raw_text = ""
    for col in columns:
        raw_text += "".join(ch.char for ch in col.characters)
        if col.columnIndex < num_columns - 1:
            raw_text += "\n"

    return OcrResult(
        taskId=task_id,
        status="completed",
        columns=columns,
        rawText=raw_text,
        processingTimeMs=random.randint(800, 3000),
    )
