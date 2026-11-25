#!/usr/bin/env python3
"""Generate item-table JSON and Kotlin snapshots from DevilutionX TSV assets.

DevilutionX's item tables are data files, not C++ initializer arrays. This tool
reads the TSV files consumed by Source/tables/itemdat.cpp so it does not depend
on fragile C++ regex parsing. The default upstream revision is pinned for
reproducible table positions and generated output.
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


def kotlin_string(value: str) -> str:
    """Return a Kotlin string literal (including escaping Kotlin interpolation)."""
    return json.dumps(value, ensure_ascii=False).replace("$", "\\$")


def kotlin_value(value: Any, kind: str) -> str:
    if value is None:
        return "null"
    if kind == "String":
        return kotlin_string(str(value))
    if kind == "Boolean":
        return "true" if value else "false"
    return str(value)


def render_data_class(name: str, fields: list[tuple[str, str]]) -> str:
    lines = [f"data class {name}("]
    for index, (field, type_name) in enumerate(fields):
        comma = "," if index < len(fields) - 1 else ""
        lines.append(f"    val {field}: {type_name}{comma}")
    lines.append(")")
    return "\n".join(lines)


def render_records(
    records: list[dict[str, Any]],
    class_name: str,
    fields: list[tuple[str, str, str]],
    indent: str = "        ",
) -> list[str]:
    lines: list[str] = []
    for record in records:
        lines.append(f"{indent}{class_name}(")
        for index, (field, source_field, kind) in enumerate(fields):
            comma = "," if index < len(fields) - 1 else ""
            value = kotlin_value(record.get(source_field), kind)
            lines.append(f"{indent}    {field} = {value}{comma}")
        lines.append(f"{indent}),")
    return lines


ITEM_FIELDS = [
    ("itemIndex", "itemIndex", "Int"),
    ("mappingId", "mappingId", "Int"),
    ("sourceId", "id", "String?"),
    ("dropRate", "dropRate", "Int?"),
    ("itemClass", "class", "String?"),
    ("equipType", "equipType", "String?"),
    ("cursorGraphic", "cursorGraphic", "String?"),
    ("itemType", "itemType", "String?"),
    ("uniqueBaseItem", "uniqueBaseItem", "String?"),
    ("name", "name", "String?"),
    ("shortName", "shortName", "String?"),
    ("minMonsterLevel", "minMonsterLevel", "Int?"),
    ("durability", "durability", "Int?"),
    ("minDamage", "minDamage", "Int?"),
    ("maxDamage", "maxDamage", "Int?"),
    ("minArmor", "minArmor", "Int?"),
    ("maxArmor", "maxArmor", "Int?"),
    ("minStrength", "minStrength", "Int?"),
    ("minMagic", "minMagic", "Int?"),
    ("minDexterity", "minDexterity", "Int?"),
    ("specialEffects", "specialEffects", "String?"),
    ("miscId", "miscId", "String?"),
    ("spell", "spell", "String?"),
    ("usable", "usable", "Boolean?"),
    ("value", "value", "Int?"),
]
UNIQUE_FIELDS = [
    ("uniqueIndex", "uniqueIndex", "Int"),
    ("mappingId", "mappingId", "Int"),
    ("name", "name", "String?"),
    ("cursorGraphic", "cursorGraphic", "String?"),
    ("uniqueBaseItem", "uniqueBaseItem", "String?"),
    ("minLevel", "minLevel", "Int?"),
    ("value", "value", "Int?"),
]
AFFIX_FIELDS = [
    ("affixIndex", "affixIndex", "Int"),
    ("name", "name", "String?"),
    ("power", "power", "String?"),
    ("powerValue1", "power.value1", "Int?"),
    ("powerValue2", "power.value2", "Int?"),
    ("minLevel", "minLevel", "Int?"),
    ("itemTypes", "itemTypes", "String?"),
    ("alignment", "alignment", "String?"),
    ("chance", "chance", "Int?"),
    ("useful", "useful", "Boolean?"),
    ("minVal", "minVal", "Int?"),
    ("maxVal", "maxVal", "Int?"),
    ("multVal", "multVal", "Int?"),
]


def render_edition_map(
    data_by_edition: dict[str, dict[str, Any]],
    table_name: str,
    class_name: str,
    fields: list[tuple[str, str, str]],
) -> list[str]:
    lines = [f"    val {table_name}ByEdition: Map<String, List<{class_name}>> = mapOf("]
    for edition, data in data_by_edition.items():
        lines.append(f"        {kotlin_string(edition)} to listOf(")
        lines.extend(render_records(data[table_name], class_name, fields, indent="            "))
        lines.append("        ),")
    lines.extend(["    )", "", f"    fun {table_name}(edition: String): List<{class_name}> =", f"        {table_name}ByEdition[edition] ?: emptyList()"])
    return lines


def write_kotlin(kotlin_dir: Path, data_by_edition: dict[str, dict[str, Any]], ref: str) -> list[Path]:
    kotlin_dir.mkdir(parents=True, exist_ok=True)
    package = "com.example.data.model"
    source_ref = kotlin_string(ref)

    item_lines = [
        f"package {package}",
        "",
        "// Generated by tools/generate_item_db.py; do not edit by hand.",
        f"const val DEVILUTIONX_ITEM_DB_REF: String = {source_ref}",
        "",
        render_data_class("BaseItemDefinition", [(field, type_name if field in {"itemIndex", "mappingId"} else type_name if type_name.endswith("?") else f"{type_name}?") for field, _, type_name in ITEM_FIELDS]),
        "",
        render_data_class("UniqueItemDefinition", [(field, type_name if field in {"uniqueIndex", "mappingId"} else type_name if type_name.endswith("?") else f"{type_name}?") for field, _, type_name in UNIQUE_FIELDS]),
        "",
        "object ItemDatabase {",
        "    val baseItems: List<BaseItemDefinition> = listOf(",
    ]
    # Base items are identical for the Diablo and Hellfire profiles. Emit once.
    base_data = data_by_edition["diablo"]["items"]
    item_lines.extend(render_records(base_data, "BaseItemDefinition", ITEM_FIELDS))
    item_lines.extend(["    )", ""])
    item_lines.extend(render_edition_map(data_by_edition, "uniqueItems", "UniqueItemDefinition", UNIQUE_FIELDS))
    item_lines.extend(["}", ""])

    affix_lines = [
        f"package {package}",
        "",
        "// Generated by tools/generate_item_db.py; do not edit by hand.",
        f"const val DEVILUTIONX_AFFIX_DB_REF: String = {source_ref}",
        "",
        render_data_class("ItemAffixDefinition", [(field, type_name if field == "affixIndex" else type_name if type_name.endswith("?") else f"{type_name}?") for field, _, type_name in AFFIX_FIELDS]),
        "",
        "object AffixDatabase {",
    ]
    affix_lines.extend(render_edition_map(data_by_edition, "prefixes", "ItemAffixDefinition", AFFIX_FIELDS))
    affix_lines.append("")
    affix_lines.extend(render_edition_map(data_by_edition, "suffixes", "ItemAffixDefinition", AFFIX_FIELDS))
    affix_lines.extend(["}", ""])

    outputs = [
        (kotlin_dir / "ItemDatabase.kt", "\n".join(item_lines)),
        (kotlin_dir / "AffixDatabase.kt", "\n".join(affix_lines)),
    ]
    written: list[Path] = []
    for destination, content in outputs:
        temporary = destination.with_suffix(destination.suffix + ".tmp")
        temporary.write_text(content, encoding="utf-8")
        temporary.replace(destination)
        written.append(destination)
    return written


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
        help="JSON output directory (default: generated/item-db)",
    )
    parser.add_argument(
        "--kotlin-output-dir", type=Path,
        default=Path("app/src/main/java/com/example/data/model"),
        help="Kotlin output directory (default: app/src/main/java/com/example/data/model)",
    )
    parser.add_argument("--timeout", type=float, default=30.0, help="HTTP timeout in seconds")
    args = parser.parse_args()

    if args.timeout <= 0:
        parser.error("--timeout must be greater than zero")
    editions = ("diablo", "hellfire") if args.edition == "both" else (args.edition,)
    try:
        data_by_edition: dict[str, dict[str, Any]] = {}
        for edition in editions:
            database = build_database(edition, args.ref, args.timeout)
            data_by_edition[edition] = database
            destination = write_json(args.output_dir, edition, database)
            print(
                f"Generated {destination}: {len(database['items'])} base items, "
                f"{len(database['uniqueItems'])} uniques, {len(database['prefixes'])} prefixes, "
                f"{len(database['suffixes'])} suffixes (DevilutionX {args.ref})"
            )

        # When only one edition is requested, emit both source profiles so the
        # generated Kotlin APIs retain a consistent Diablo/Hellfire shape.
        if set(data_by_edition) != {"diablo", "hellfire"}:
            missing_edition = ({"diablo", "hellfire"} - set(data_by_edition)).pop()
            data_by_edition[missing_edition] = build_database(missing_edition, args.ref, args.timeout)
        generated = write_kotlin(args.kotlin_output_dir, data_by_edition, args.ref)
        for path in generated:
            print(f"Generated {path}")
    except (GenerationError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
