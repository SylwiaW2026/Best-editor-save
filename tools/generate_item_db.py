#!/usr/bin/env python3
"""Generate item-table JSON snapshots from DevilutionX's canonical TSV assets.

DevilutionX's item tables are data files, not C++ initializer arrays. This tool
therefore reads the TSV files consumed by Source/tables/itemdat.cpp instead of
trying to scrape runtime C++ structs. The default upstream revision is pinned
so generated mapping IDs are reproducible.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

UPSTREAM_REPOSITORY = "diasurgical/DevilutionX"
DEFAULT_REF = "e1c377775a206274f73b5f01c84a967d06e74d54"

BASE_ITEMS = "assets/txtdata/items/itemdat.tsv"
DIABLO_TABLES = {
    "uniqueItems": "assets/txtdata/items/unique_itemdat.tsv",
    "prefixes": "assets/txtdata/items/item_prefixes.tsv",
    "suffixes": "assets/txtdata/items/item_suffixes.tsv",
}
HELLFIRE_TABLES = {
    "uniqueItems": "mods/hf/txtdata/items/unique_itemdat.tsv",
    "prefixes": "mods/hf/txtdata/items/item_prefixes.tsv",
    "suffixes": "mods/hf/txtdata/items/item_suffixes.tsv",
}

REQUIRED_COLUMNS = {
    "items": {"id", "name", "uniqueBaseItem", "itemType", "equipType"},
    "uniqueItems": {"name", "uniqueBaseItem", "minLevel", "value"},
    "prefixes": {"name", "power", "minLevel", "itemTypes", "alignment"},
    "suffixes": {"name", "power", "minLevel", "itemTypes", "alignment"},
}
INTEGER_COLUMNS = {
    "items": {
        "dropRate", "minMonsterLevel", "durability", "minDamage", "maxDamage",
        "minArmor", "maxArmor", "minStrength", "minMagic", "minDexterity", "value",
    },
    "uniqueItems": {"minLevel", "value"},
    "prefixes": {"power.value1", "power.value2", "minLevel", "chance", "minVal", "maxVal", "multVal"},
    "suffixes": {"power.value1", "power.value2", "minLevel", "chance", "minVal", "maxVal", "multVal"},
}
BOOLEAN_COLUMNS = {"usable", "useful"}


class GenerationError(Exception):
    """Raised when source data cannot safely be converted."""


def fetch_tsv(path: str, ref: str, timeout: float) -> str:
    url = f"https://raw.githubusercontent.com/{UPSTREAM_REPOSITORY}/{ref}/{path}"
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "Best-editor-save-item-db-generator/1.0"},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.read().decode("utf-8-sig")
    except (urllib.error.URLError, TimeoutError, UnicodeDecodeError) as exc:
        raise GenerationError(f"Could not fetch {url}: {exc}") from exc


def parse_tsv(text: str, table_name: str, source_path: str) -> list[dict[str, Any]]:
    reader = csv.DictReader(text.splitlines(), delimiter="\t")
    headers = reader.fieldnames or []
    missing = REQUIRED_COLUMNS[table_name] - set(headers)
    if missing:
        raise GenerationError(
            f"{source_path}: missing expected {table_name} columns: {', '.join(sorted(missing))}"
        )
    if len(headers) != len(set(headers)):
        raise GenerationError(f"{source_path}: duplicate TSV column names")

    records: list[dict[str, Any]] = []
    for row in reader:
        line_number = reader.line_num
        if None in row:
            raise GenerationError(f"{source_path}:{line_number}: too many TSV fields")
        if not any(value and value.strip() for value in row.values()):
            continue

        converted: dict[str, Any] = {}
        for key, raw_value in row.items():
            value = raw_value.strip() if raw_value is not None else ""
            if key in INTEGER_COLUMNS[table_name]:
                if value == "":
                    converted[key] = None
                else:
                    try:
                        converted[key] = int(value, 10)
                    except ValueError as exc:
                        raise GenerationError(
                            f"{source_path}:{line_number}: {key} must be an integer, got {value!r}"
                        ) from exc
            elif key in BOOLEAN_COLUMNS:
                if value == "":
                    converted[key] = None
                elif value.lower() in {"true", "false"}:
                    converted[key] = value.lower() == "true"
                else:
                    raise GenerationError(
                        f"{source_path}:{line_number}: {key} must be true or false, got {value!r}"
                    )
            else:
                converted[key] = value if value else None
        records.append(converted)

    if not records:
        raise GenerationError(f"{source_path}: table contains no records")
    return records


def load_table(path: str, table_name: str, ref: str, timeout: float) -> list[dict[str, Any]]:
    records = parse_tsv(fetch_tsv(path, ref, timeout), table_name, path)
    # These are positional IDs assigned by DevilutionX when it loads each table.
    # Keep them distinct from the symbolic uniqueBaseItem enum in the TSV.
    index_key = {
        "items": "itemIndex",
        "uniqueItems": "uniqueIndex",
        "prefixes": "affixIndex",
        "suffixes": "affixIndex",
    }[table_name]
    for index, record in enumerate(records):
        record[index_key] = index
        if table_name in {"items", "uniqueItems"}:
            record["mappingId"] = index

    if table_name == "items":
        ids = [record["id"] for record in records]
        if len(ids) != len(set(ids)):
            raise GenerationError(f"{path}: duplicate symbolic item IDs found")
    return records


def build_database(edition: str, ref: str, timeout: float) -> dict[str, Any]:
    tables = DIABLO_TABLES if edition == "diablo" else HELLFIRE_TABLES
    source_paths = {"items": BASE_ITEMS, **tables}
    data = {
        table_name: load_table(path, table_name, ref, timeout)
        for table_name, path in source_paths.items()
    }
    return {
        "schemaVersion": 1,
        "edition": edition,
        "source": {
            "repository": UPSTREAM_REPOSITORY,
            "ref": ref,
            "files": source_paths,
            "note": (
                "itemIndex/mappingId, uniqueIndex/mappingId, and affixIndex are table positions; "
                "uniqueBaseItem remains the source enum, not an itemIndex."
            ),
        },
        **data,
    }


def write_json(output_dir: Path, edition: str, data: dict[str, Any]) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    destination = output_dir / f"{edition}.json"
    temporary = destination.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(destination)
    return destination


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--edition", choices=("diablo", "hellfire", "both"), default="both",
        help="which table profile(s) to generate (default: both)",
    )
    parser.add_argument(
        "--ref", default=DEFAULT_REF,
        help="DevilutionX commit, tag, or branch (default is a pinned commit)",
    )
    parser.add_argument(
        "--output-dir", type=Path, default=Path("generated/item-db"),
        help="output directory (default: generated/item-db)",
    )
    parser.add_argument("--timeout", type=float, default=30.0, help="HTTP timeout in seconds")
    args = parser.parse_args()

    if args.timeout <= 0:
        parser.error("--timeout must be greater than zero")
    editions = ("diablo", "hellfire") if args.edition == "both" else (args.edition,)
    try:
        for edition in editions:
            database = build_database(edition, args.ref, args.timeout)
            destination = write_json(args.output_dir, edition, database)
            print(
                f"Generated {destination}: {len(database['items'])} base items, "
                f"{len(database['uniqueItems'])} uniques, {len(database['prefixes'])} prefixes, "
                f"{len(database['suffixes'])} suffixes (DevilutionX {args.ref})"
            )
    except (GenerationError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
