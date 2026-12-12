
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).with_name("materials.db")

AGRICULTURAL_MATERIALS = [
    (
        "Sugarcane Bagasse",
        "Fibrous residue, cellulose-rich, produced after juice extraction",
        "Paper and pulp, moulded packaging, fibreboards, bioenergy"
    ),
    (
        "Rice Straw",
        "Dry fibrous crop residue, contains cellulose and lignin",
        "Paper and pulp, particle boards, bioenergy"
    ),
    (
        "Wheat Straw",
        "Fibrous agricultural residue, contains cellulose and hemicellulose",
        "Paper products, fibreboards, animal bedding"
    ),
    (
        "Coconut Husk",
        "Fibrous outer covering of coconut, contains coir fibre",
        "Coir products, ropes, mats, growing media"
    ),
    (
        "Banana Pseudostem",
        "Moist plant residue containing natural fibres",
        "Natural fibre products, paper, handicrafts"
    ),
    (
        "Groundnut Shell",
        "Hard agricultural shell containing lignocellulosic material",
        "Particle boards, biochar research, bioenergy"
    ),
    (
        "Corn Cob",
        "Hard central part of the maize cob, rich in fibrous material",
        "Biochar research, particle boards, bioenergy"
    ),
    (
        "Coffee Husk",
        "Outer processing residue from coffee production",
        "Composting, bioenergy research, soil amendments"
    )
]


def initialize_database():
    """Create the materials table and safely add or update default materials."""

    with sqlite3.connect(DB_PATH, timeout=30) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS materials (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                properties TEXT NOT NULL,
                next_life TEXT NOT NULL
            )
        """)

        conn.executemany("""
            INSERT INTO materials (name, properties, next_life)
            VALUES (?, ?, ?)
            ON CONFLICT(name) DO UPDATE SET
                properties = excluded.properties,
                next_life = excluded.next_life
        """, AGRICULTURAL_MATERIALS)

    print("MATRYVEX agricultural database initialized successfully!")


def get_material(name):
    """Retrieve a material without modifying or deleting database records."""

    if not isinstance(name, str) or not name.strip():
        return None

    with sqlite3.connect(DB_PATH, timeout=30) as conn:
        cursor = conn.execute("""
            SELECT name, properties, next_life
            FROM materials
            WHERE LOWER(name) = LOWER(?)
        """, (name.strip(),))

        result = cursor.fetchone()

    if not result:
        return None

    return {
        "name": result[0],
        "properties": [
            item.strip()
            for item in result[1].split(",")
            if item.strip()
        ],
        "next_life": [
            item.strip()
            for item in result[2].split(",")
            if item.strip()
        ]
    }


if __name__ == "__main__":
    initialize_database()

    print("\nDatabase test:")
    print(get_material("Sugarcane Bagasse"))
