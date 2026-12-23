"""Vietnamese text normalizer for natural TTS pronunciation."""

from __future__ import annotations

import re

DIGITS = [
    "không",
    "một",
    "hai",
    "ba",
    "bốn",
    "năm",
    "sáu",
    "bảy",
    "tám",
    "chín",
]


def _read_two_digits(n: int, full: bool = False) -> str:
    tens, ones = divmod(n, 10)
    if tens == 0:
        if ones == 0:
            return ""
        return f"linh {DIGITS[ones]}" if full else DIGITS[ones]
    if tens == 1:
        if ones == 0:
            return "mười"
        if ones == 5:
            return "mười lăm"
        return f"mười {DIGITS[ones]}"

    base = f"{DIGITS[tens]} mươi"
    if ones == 0:
        return base
    if ones == 1:
        return f"{base} mốt"
    if ones == 4:
        return f"{base} tư"
    if ones == 5:
        return f"{base} lăm"
    return f"{base} {DIGITS[ones]}"


def _read_three_digits(n: int, full_hundreds: bool = False) -> str:
    hundreds, rem = divmod(n, 100)
    parts: list[str] = []
    if hundreds > 0 or full_hundreds:
        parts.append(f"{DIGITS[hundreds]} trăm")
        if rem > 0:
            parts.append(_read_two_digits(rem, full=True))
    else:
        parts.append(_read_two_digits(rem, full=False))
    return " ".join(p for p in parts if p).strip()


def number_to_vietnamese(num: int) -> str:
    """Convert a non-negative integer (0..999_999_999) into Vietnamese words."""
    if num < 0:
        return f"âm {number_to_vietnamese(abs(num))}"
    if num == 0:
        return "không"
    if num < 1000:
        return _read_three_digits(num, full_hundreds=False)

    millions, rem_mil = divmod(num, 1_000_000)
    thousands, rem_thou = divmod(rem_mil, 1_000)

    parts: list[str] = []
    if millions > 0:
        parts.append(f"{_read_three_digits(millions, full_hundreds=False)} triệu")
    if thousands > 0:
        parts.append(
            f"{_read_three_digits(thousands, full_hundreds=millions > 0)} nghìn"
        )
    elif millions > 0 and rem_thou > 0:
        parts.append("không nghìn")

    if rem_thou > 0:
        parts.append(
            _read_three_digits(rem_thou, full_hundreds=(millions > 0 or thousands > 0))
        )

    return " ".join(p for p in parts if p).strip()


def _decimal_str_to_vietnamese(raw: str) -> str:
    normalized = raw.replace(",", ".")
    if "." not in normalized:
        return number_to_vietnamese(int(normalized))
    whole_str, frac_str = normalized.split(".", 1)
    whole_words = number_to_vietnamese(int(whole_str))
    if len(frac_str) == 1:
        frac_words = DIGITS[int(frac_str)]
    elif frac_str.startswith("0"):
        frac_words = " ".join(DIGITS[int(ch)] for ch in frac_str)
    else:
        frac_words = number_to_vietnamese(int(frac_str))
    return f"{whole_words} phẩy {frac_words}"


def _replace_unit_ranges(text: str) -> str:
    # Ranges with °C: 90-95°C or 90–95°C
    text = re.sub(
        r"(~\s*)?(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*°\s*[Cc]\b",
        lambda m: (
            f"{'khoảng ' if m.group(1) else ''}"
            f"{_decimal_str_to_vietnamese(m.group(2))} đến "
            f"{_decimal_str_to_vietnamese(m.group(3))} độ xê"
        ),
        text,
    )
    # Ranges with K/k currency: 35K–45K or 35-45K
    text = re.sub(
        r"(~\s*)?(\d+(?:[.,]\d+)?)\s*[Kk]?\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*[Kk]\b",
        lambda m: (
            f"{'khoảng ' if m.group(1) else ''}"
            f"{_decimal_str_to_vietnamese(m.group(2))} đến "
            f"{_decimal_str_to_vietnamese(m.group(3))} nghìn"
        ),
        text,
    )
    # Generic numeric range: 4-5 phút -> bốn đến năm phút
    text = re.sub(
        r"(~\s*)?(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\b",
        lambda m: (
            f"{'khoảng ' if m.group(1) else ''}"
            f"{_decimal_str_to_vietnamese(m.group(2))} đến "
            f"{_decimal_str_to_vietnamese(m.group(3))}"
        ),
        text,
    )
    return text


def _replace_single_units(text: str) -> str:
    unit_patterns = [
        (r"(~\s*)?(\d+(?:[.,]\d+)?)\s*°\s*[Cc]\b", "độ xê"),
        (r"(~\s*)?(\d+(?:[.,]\d+)?)\s*ml\b", "mi li lít"),
        (r"(~\s*)?(\d+(?:[.,]\d+)?)\s*kg\b", "ki lô gam"),
        (r"(~\s*)?(\d+(?:[.,]\d+)?)\s*g\b", "gam"),
        (r"(~\s*)?(\d+(?:[.,]\d+)?)\s*s\b", "giây"),
        (r"(~\s*)?(\d+(?:[.,]\d+)?)\s*[Kk]\b", "nghìn"),
        (r"(~\s*)?(\d+(?:[.,]\d+)?)\s*%", "phần trăm"),
    ]
    for pattern, unit_word in unit_patterns:
        text = re.sub(
            pattern,
            lambda m, uw=unit_word: (
                f"{'khoảng ' if m.group(1) else ''}"
                f"{_decimal_str_to_vietnamese(m.group(2))} {uw}"
            ),
            text,
            flags=re.IGNORECASE if unit_word in {"mi li lít", "ki lô gam"} else 0,
        )
    return text


def normalize_vietnamese_text(text: str) -> str:
    """Normalize Vietnamese measurement symbols, numbers, and punctuation for TTS."""
    result = text.strip()
    if not result:
        return ""

    # Replace approximate currency per unit like ~10K/ly before unit conversion
    result = re.sub(r"/\s*ly\b", " mỗi ly", result, flags=re.IGNORECASE)
    result = _replace_unit_ranges(result)
    result = _replace_single_units(result)

    # Leading ~ before standalone number
    result = re.sub(
        r"~\s*(\d+(?:[.,]\d+)?)",
        lambda m: f"khoảng {_decimal_str_to_vietnamese(m.group(1))}",
        result,
    )
    # Remaining standalone numbers/decimals
    result = re.sub(
        r"\b(\d+(?:[.,]\d+)?)\b",
        lambda m: _decimal_str_to_vietnamese(m.group(1)),
        result,
    )

    # Punctuation & symbols
    replacements = [
        ("→", ", thu được "),
        ("->", ", thu được "),
        ("&", " và "),
        ("+", " thêm "),
        ("—", ", "),
        ("–", " đến "),
        ("°C", " độ xê"),
        ("°c", " độ xê"),
    ]
    for old, new in replacements:
        result = result.replace(old, new)

    # Collapse duplicate spaces and fix spacing before punctuation
    result = re.sub(r"\s+", " ", result).strip()
    result = re.sub(r"\s+([,.;:!?])", r"\1", result)
    return result


def estimate_vietnamese_syllables(text: str) -> int:
    """Estimate spoken syllable count for Vietnamese text (words after normalization)."""
    normalized = normalize_vietnamese_text(text)
    tokens = re.findall(r"[A-Za-zÀ-ỹ]+", normalized)
    return max(1, len(tokens))
