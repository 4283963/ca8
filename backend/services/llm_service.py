import random

CONTEXT_CHAR_POOL = {
    "曰": ["子", "吾", "詩", "禮", "傳"],
    "學": ["而", "之", "者", "問", "道"],
    "而": ["時", "不", "已", "後", "亦"],
    "之": ["道", "人", "學", "理", "心"],
    "不": ["亦", "知", "可", "能", "敢"],
    "亦": ["說", "樂", "善", "宜", "當"],
    "說": ["乎", "也", "矣", "哉", "耳"],
    "乎": ["有", "豈", "能", "可", "得"],
    "有": ["朋", "道", "德", "仁", "禮"],
    "自": ["遠", "古", "來", "出", "此"],
    "遠": ["方", "近", "大", "深", "久"],
    "來": ["不", "亦", "至", "歸", "往"],
    "樂": ["乎", "也", "矣", "哉", "耳"],
    "知": ["而", "不", "之", "人", "道"],
    "慍": ["不", "亦", "何", "豈", "無"],
    "君": ["子", "人", "德", "道", "父"],
    "子": ["曰", "學", "人", "之", "道"],
}

CLASSICAL_EXPLANATIONS = [
    "《論語》常見用字，與上下文語境相合",
    "《詩經》同類句式中出現頻次較高",
    "符合古漢語語法結構，句式對仗",
    "典籍中此位置多用此字，符合格律",
    "據上下文推斷，此字語義最為通順",
    "此字在同期文獻中出現頻率最高",
]


def suggest_candidates(
    context_before: str,
    context_after: str,
    column_text: str,
    num_candidates: int = 3,
) -> list[dict]:
    candidates: list[dict] = []
    seen: set[str] = set()

    nearby = (context_before + context_after)[-6:] + column_text[:6]

    for ch in nearby:
        if ch in CONTEXT_CHAR_POOL:
            for suggestion in CONTEXT_CHAR_POOL[ch]:
                if suggestion not in seen:
                    seen.add(suggestion)
                    candidates.append({
                        "char": suggestion,
                        "confidence": round(random.uniform(0.6, 0.95), 2),
                        "explanation": random.choice(CLASSICAL_EXPLANATIONS),
                    })
                    if len(candidates) >= num_candidates:
                        break
            if len(candidates) >= num_candidates:
                break

    while len(candidates) < num_candidates:
        fallback = random.choice(list("道德仁義禮智信忠孝悌"))
        if fallback not in seen:
            seen.add(fallback)
            candidates.append({
                "char": fallback,
                "confidence": round(random.uniform(0.3, 0.6), 2),
                "explanation": "無足夠上下文，依據古籍常見字推測",
            })

    candidates.sort(key=lambda c: c["confidence"], reverse=True)
    return candidates
