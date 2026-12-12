
from pathlib import Path

file = Path("src/App.jsx")
text = file.read_text(encoding="utf-8")

replacements = {
    "â†’": "→",
    "ðŸŒ¾": "🌾",
    "â™»ï¸": "♻️",
    "ðŸŒ±": "🌱",
    "â—Â": "●",
    "â—‰": "◉",
    "â–¦": "▦",
    "âš™": "⚙️",
}

for old, new in replacements.items():
    count = text.count(old)
    if count:
        text = text.replace(old, new)
        print(f"Fixed {count} occurrence(s): {old}")

file.write_text(text, encoding="utf-8")
print("Repair completed.")
