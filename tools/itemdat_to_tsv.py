#!/usr/bin/env python3
"""Convert a DevilutionX-based mod's Source/itemdat.cpp into editor TSV files.

No MPQ involved: Diablo item tables live in code, so the mod's own source is the
authoritative source of item/unique/affix data.

Usage: itemdat_to_tsv.py <path/to/itemdat.cpp> <output_dir>
(itemdat.h next to the .cpp is read too for the ItemData field order)
"""
import os
import re
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else "/tmp/me_itemdat.cpp"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/mod_tsv_out"

CLASS = {"ICLASS_NONE": "None", "ICLASS_WEAPON": "Weapon", "ICLASS_ARMOR": "Armor",
         "ICLASS_MISC": "Misc", "ICLASS_GOLD": "Gold", "ICLASS_QUEST": "Quest"}
LOC = {"ILOC_NONE": "Unequippable", "ILOC_ONEHAND": "One-handed", "ILOC_TWOHAND": "Two-handed",
       "ILOC_ARMOR": "Armor", "ILOC_HELM": "Helm", "ILOC_RING": "Ring",
       "ILOC_AMULET": "Amulet", "ILOC_UNEQUIPABLE": "Unequippable", "ILOC_BELT": "Belt"}
DROP = {"IDROP_NEVER": "0", "IDROP_REGULAR": "1", "IDROP_DOUBLE": "2"}
GOE = {"GOE_ANY": "Any", "GOE_GOOD": "Good", "GOE_EVIL": "Evil"}

PREFIXES = ("ItemType::", "ItemSpecialEffect::", "ItemSpecialEffectHf::", "AffixItemType::",
            "SpellID::", "IPL_", "IMISC_", "UITYPE_", "ICURS_", "SPL_", "IDROP_")


def strip_ns(tok):
    tok = tok.strip()
    for p in PREFIXES:
        if tok.startswith(p):
            return tok[len(p):]
    if tok.startswith("SpellID::"):
        return tok[len("SpellID::"):]
    return tok


def unquote(tok):
    tok = tok.strip()
    if tok in ("nullptr", "NULL", "0", ""):
        return ""
    m = re.search(r'N_\("((?:[^"\\]|\\.)*)"\)', tok) or re.search(r'"((?:[^"\\]|\\.)*)"', tok)
    return m.group(1) if m else tok


def split_top(text):
    parts, depth, cur, in_str, i = [], 0, "", False, 0
    while i < len(text):
        ch = text[i]
        if in_str:
            cur += ch
            if ch == "\\":
                cur += text[i + 1]
                i += 2
                continue
            if ch == '"':
                in_str = False
            i += 1
            continue
        if ch == '"':
            in_str = True
            cur += ch
        elif ch in "([{":
            depth += 1
            cur += ch
        elif ch in ")]}":
            depth -= 1
            cur += ch
        elif ch == "," and depth == 0:
            parts.append(cur.strip())
            cur = ""
        else:
            cur += ch
        i += 1
    if cur.strip():
        parts.append(cur.strip())
    return parts


def clean_line(line):
    """Drop // and /* */ comments outside string literals."""
    out, in_str, i = "", False, 0
    while i < len(line):
        ch = line[i]
        if in_str:
            out += ch
            if ch == "\\":
                out += line[i + 1]
                i += 2
                continue
            if ch == '"':
                in_str = False
            i += 1
            continue
        if ch == '"':
            in_str = True
            out += ch
            i += 1
            continue
        if line.startswith("//", i):
            break
        if line.startswith("/*", i):
            end = line.find("*/", i + 2)
            i = len(line) if end < 0 else end + 2
            continue
        out += ch
        i += 1
    return out


def block_rows(text, start_marker):
    idx = text.index(start_marker)
    body = text[idx:]
    open_brace = body.index("{")
    depth, i, in_str = 0, open_brace, False
    while i < len(body):
        ch = body[i]
        if in_str:
            if ch == "\\":
                i += 2
                continue
            if ch == '"':
                in_str = False
        elif ch == '"':
            in_str = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                break
        i += 1
    body = body[open_brace + 1:i]
    # keep /* ... */ comments so a row's leading id comment can be read,
    # drop only // comments
    body = "\n".join(re.sub(r"//[^\n]*", "", raw) if '"' not in raw else raw for raw in body.split("\n"))
    body = "\n".join(_strip_line_comments(raw) for raw in body.split("\n"))
    out, depth, cur, in_str, i = [], 0, "", False, 0
    pending = ""
    while i < len(body):
        ch = body[i]
        if in_str:
            cur += ch
            if ch == "\\":
                cur += body[i + 1]
                i += 2
                continue
            if ch == '"':
                in_str = False
            i += 1
            continue
        if ch == '"':
            in_str = True
            cur += ch
        elif ch == "/" and depth == 0 and body.startswith("/*", i):
            end = body.find("*/", i + 2)
            end = len(body) - 2 if end < 0 else end
            pending += body[i:end + 2]
            i = end + 2
            continue
        elif ch == "{":
            depth += 1
            if depth == 1:
                cur = ""
            else:
                cur += ch
        elif ch == "}":
            depth -= 1
            if depth == 0:
                if cur.strip():
                    out.append((pending.strip(), cur.strip()))
                pending = ""
                cur = ""
            else:
                cur += ch
        elif depth >= 1:
            cur += ch
        i += 1
    return out


def _strip_line_comments(line):
    """Remove // comments outside string literals."""
    out, in_str, i = "", False, 0
    while i < len(line):
        ch = line[i]
        if in_str:
            out += ch
            if ch == "\\":
                out += line[i + 1]
                i += 2
                continue
            if ch == '"':
                in_str = False
            i += 1
            continue
        if ch == '"':
            in_str = True
            out += ch
            i += 1
            continue
        if line.startswith("//", i):
            break
        out += ch
        i += 1
    return out


def enum_names(text, marker):
    """Enumerator name per numeric value (aliases like `A = B` are skipped)."""
    idx = text.index(marker)
    body = text[idx:]
    body = re.sub(r"//[^\n]*", "", body[body.index("{") + 1: body.index("}")])
    values, next_val = {}, 0
    for raw in body.split(","):
        tok = raw.strip()
        if not tok:
            continue
        if "=" in tok:
            name, expr = [p.strip() for p in tok.split("=", 1)]
            if not expr.lstrip("-").isdigit():
                continue  # alias of an earlier enumerator
            val = int(expr)
            values[val] = name
            next_val = val + 1
            continue
        values[next_val] = tok
        next_val += 1
    size = max(values) + 1 if values else 0
    return [values.get(i, "") for i in range(size)]


def item_field_order(header_text):
    """Field names of `struct ItemData { ... }` in declaration order."""
    m = re.search(r"struct ItemData\s*\{(.*?)\};", header_text, re.S)
    if not m:
        raise SystemExit("struct ItemData not found in itemdat.h")
    fields = []
    for raw in m.group(1).split("\n"):
        line = clean_line(raw).strip()
        if not line or "(" in line or line.startswith("//"):
            continue
        m2 = re.search(r"([A-Za-z_][A-Za-z0-9_]*)\s*(?:\[[^\]]*\])?\s*;", line)
        if m2:
            fields.append(m2.group(1))
    return fields


def main():
    with open(SRC, encoding="utf-8", errors="replace") as fh:
        text = fh.read()
    os.makedirs(OUT, exist_ok=True)
    header_path = SRC.replace(".cpp", ".h")
    with open(header_path, encoding="utf-8", errors="replace") as fh:
        header_text = fh.read()

    fields = item_field_order(header_text)
    try:
        item_ids = enum_names(header_text, "enum _item_indexes")
    except ValueError:
        item_ids = []

    # Rows may be prefixed with an explicit id comment: /*IDI_GOLD */ { ... }
    raw_rows = block_rows(text, "AllItemsList[]")
    comment_ids = [re.findall(r"/\*\s*(IDI_[A-Z0-9_]+)\s*\*/", lead) for lead, _ in raw_rows]

    def field(row_fields, name):
        try:
            return row_fields[fields.index(name)].strip()
        except (ValueError, IndexError):
            return ""

    items_out = []
    for n, (_, row) in enumerate(raw_rows):
        f = split_top(row)
        if len(f) != len(fields):
            print(f"  ! item row {n}: {len(f)} fields, expected {len(fields)}", file=sys.stderr)
        name = unquote(field(f, "iName"))
        short = unquote(field(f, "iSName"))
        flags = field(f, "iFlags")
        spell = strip_ns(field(f, "iSpell"))
        if spell in ("", "NULL", "Null"):
            spell = "Null"
        rec = [
            (item_ids[n] if n < len(item_ids) and item_ids[n]
             else (comment_ids[n][0] if comment_ids[n] else "")),
            DROP.get(field(f, "iRnd"), field(f, "iRnd") or "0"),
            CLASS.get(field(f, "iClass"), strip_ns(field(f, "iClass"))),
            LOC.get(field(f, "iLoc"), strip_ns(field(f, "iLoc"))),
            strip_ns(field(f, "iCurs")),
            strip_ns(field(f, "itype")),
            strip_ns(field(f, "iItemId")),
            name,
            short,
            field(f, "iMinMLvl") or "0", field(f, "iDurability") or "0",
            field(f, "iMinDam") or "0", field(f, "iMaxDam") or "0",
            field(f, "iMinAC") or "0", field(f, "iMaxAC") or "0",
            field(f, "iMinStr") or "0", field(f, "iMinMag") or "0",
            field(f, "iMinDex") or "0",
            "" if flags in ("", "ItemSpecialEffect::None", "None") else strip_ns(flags),
            strip_ns(field(f, "iMiscId")) or "NONE",
            spell,
            "true" if field(f, "iUsable") == "true" else "false",
            field(f, "iValue") or "0",
        ]
        items_out.append(rec)

    items_cols = ["id", "dropRate", "class", "equipType", "cursorGraphic", "itemType",
                  "uniqueBaseItem", "name", "shortName", "minMonsterLevel", "durability",
                  "minDamage", "maxDamage", "minArmor", "maxArmor", "minStrength",
                  "minMagic", "minDexterity", "specialEffects", "miscId", "spell",
                  "usable", "value"]
    with open(os.path.join(OUT, "items.tsv"), "w", encoding="utf-8") as fh:
        fh.write("\t".join(items_cols) + "\n")
        for rec in items_out:
            fh.write("\t".join(rec) + "\n")

    # ---- uniques
    urows = block_rows(text, "UniqueItems[]")
    ucols = ["name", "cursorGraphic", "uniqueBaseItem", "minLevel", "value"]
    for p in range(6):
        ucols += [f"power{p}", f"power{p}.value1", f"power{p}.value2"]
    uniq_out = []
    for _, row in urows:
        f = split_top(row)
        if len(f) < 6:
            print(f"  ! unique row: {len(f)} fields", file=sys.stderr)
            continue
        rec = [unquote(f[0]), "", strip_ns(f[1]), f[2].strip(), f[4].strip()]
        powers_blob = f[5]
        groups = split_top(re.sub(r"^\s*\{|\}\s*$", "", powers_blob.strip()))
        slots = []
        for g in groups:
            g = g.strip()
            if g.startswith("{") and g.endswith("}"):
                g = g[1:-1]
            parts = split_top(g)
            if not parts or not parts[0].strip():
                slots.append(("", "", ""))
                continue
            pw = strip_ns(parts[0])
            v1 = parts[1].strip() if len(parts) > 1 else "0"
            v2 = parts[2].strip() if len(parts) > 2 else "0"
            if pw in ("INVALID", "NONE"):
                slots.append(("", "0", "0"))
            else:
                slots.append((pw, v1, v2))
        while len(slots) < 6:
            slots.append(("", "", ""))
        for pw, v1, v2 in slots[:6]:
            rec += [pw, v1, v2]
        uniq_out.append(rec)
    with open(os.path.join(OUT, "uniqueitems.tsv"), "w", encoding="utf-8") as fh:
        fh.write("\t".join(ucols) + "\n")
        for rec in uniq_out:
            fh.write("\t".join(rec) + "\n")

    # ---- prefixes / suffixes
    acols = ["name", "power", "power.value1", "power.value2", "minLevel", "itemTypes",
             "alignment", "chance", "useful", "minVal", "maxVal", "multVal"]
    for kind, marker in (("prefixes", "ItemPrefixes[]"), ("suffixes", "ItemSuffixes[]")):
        out = []
        for _, row in block_rows(text, marker):
            f = split_top(row)
            if len(f) < 4:
                continue
            m = re.match(r"\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*(?:,\s*(-?\d+))?\s*(?:,\s*(-?\d+))?\s*\}", f[1].strip())
            if not m:
                print(f"  ! {kind} row without power: {row[:60]}", file=sys.stderr)
                continue
            name = unquote(f[0]).strip()
            if not name:
                continue  # empty sentinel row
            types = [strip_ns(t) for t in re.findall(r"AffixItemType::([A-Za-z]+)", row)]
            out.append([
                name, strip_ns(m.group(1)), m.group(2) or "0", m.group(3) or "0",
                f[2].strip(), ",".join(types), GOE.get(f[4].strip(), strip_ns(f[4])),
                "2" if f[5].strip() == "true" else "1",
                "true" if f[6].strip() == "true" else "false",
                f[7].strip(), f[8].strip(), f[9].strip(),
            ])
        with open(os.path.join(OUT, f"{kind}.tsv"), "w", encoding="utf-8") as fh:
            fh.write("\t".join(acols) + "\n")
            for rec in out:
                fh.write("\t".join(rec) + "\n")

    print(f"items: {len(items_out)} (id tokens: {len(item_ids)}, comment ids: {len(comment_ids)})")
    print(f"uniques: {len(uniq_out)}")
    for name in sorted(os.listdir(OUT)):
        print(" ", name, sum(1 for _ in open(os.path.join(OUT, name))) - 1, "rows")


if __name__ == "__main__":
    main()
