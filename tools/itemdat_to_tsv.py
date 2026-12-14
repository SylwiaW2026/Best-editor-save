#!/usr/bin/env python3
"""Convert a DevilutionX-based mod's Source/itemdat.cpp into editor TSV files.

No MPQ involved: Diablo item tables live in code, so the mod's own source is the
authoritative source of item/unique/affix data.
"""
import re
import sys
import os

SRC = sys.argv[1] if len(sys.argv) > 1 else "/tmp/me_itemdat.cpp"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/tmp/mod_tsv_out"

CLASS = {"ICLASS_NONE": "None", "ICLASS_WEAPON": "Weapon", "ICLASS_ARMOR": "Armor",
         "ICLASS_MISC": "Misc", "ICLASS_GOLD": "Gold", "ICLASS_QUEST": "Quest"}
LOC = {"ILOC_NONE": "Unequippable", "ILOC_ONEHAND": "One-handed", "ILOC_TWOHAND": "Two-handed",
       "ILOC_ARMOR": "Armor", "ILOC_HELM": "Helm", "ILOC_RING": "Ring",
       "ILOC_AMULET": "Amulet", "ILOC_UNEQUIPABLE": "Unequippable", "ILOC_BELT": "Belt"}
GOE = {"GOE_ANY": "Any", "GOE_GOOD": "Good", "GOE_EVIL": "Evil"}


def strip_ns(tok, prefixes=("ItemType::", "ItemSpecialEffect::", "ItemSpecialEffectHf::",
                            "AffixItemType::", "IPL_", "IMISC_", "UITYPE_", "ICURS_",
                            "SPL_", "IDROP_")):
    tok = tok.strip()
    for p in prefixes:
        if tok.startswith(p):
            return tok[len(p):]
    return tok


def unquote(tok):
    """N_("Gold") / "Gold" / nullptr -> text"""
    tok = tok.strip()
    if tok in ("nullptr", "NULL", "0"):
        return ""
    m = re.search(r'N_\("((?:[^"\\]|\\.)*)"\)', tok) or re.search(r'"((?:[^"\\]|\\.)*)"', tok)
    return m.group(1) if m else tok


def split_top(text):
    """Split a flattened initializer row on top-level commas."""
    parts, depth, cur = [], 0, ""
    in_str = False
    i = 0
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
    # drop // comments outside strings (mod rows keep code only)
    out, in_str = "", False
    i = 0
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


def block_rows(text, start_marker):
    idx = text.index(start_marker)
    body = text[idx:]
    open_brace = body.index("{")
    depth, i = 0, open_brace
    in_str = False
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
    rows = []
    for raw in body.split("\n"):
        rows.append(clean_line(raw))
    body = "\n".join(rows)
    # top-level initializers: {...}, {...}
    out, depth, cur, in_str = [], 0, "", False
    i = 0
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
        elif ch == "{":
            depth += 1
            if depth > 1:
                cur += ch
        elif ch == "}":
            depth -= 1
            if depth == 0:
                if cur.strip():
                    out.append(cur.strip())
                cur = ""
            else:
                cur += ch
        elif depth >= 1:
            cur += ch
        i += 1
    return out


def enum_names(text, marker, aliases_ok=False):
    idx = text.index(marker)
    body = text[idx:]
    body = body[body.index("{") + 1: body.index("}")]
    body = re.sub(r"//[^\n]*", "", body)
    names, value = [], 0
    for raw in body.split(","):
        tok = raw.strip()
        if not tok:
            continue
        if "=" in tok:
            name, expr = [p.strip() for p in tok.split("=", 1)]
            if expr.isdigit():
                value = int(expr)
            names.append((value, name, expr))
            value += 1
            continue
        names.append((value, tok, None))
        value += 1
    out = []
    for v, name, expr in names:
        if expr is not None and not expr.isdigit():
            continue  # alias of an earlier entry
        out.append(name)
    return out


def main():
    with open(SRC, encoding="utf-8", errors="replace") as fh:
        text = fh.read()
    os.makedirs(OUT, exist_ok=True)

    header_path = SRC.replace(".cpp", ".h")
    item_ids = []
    if os.path.exists(header_path):
        with open(header_path, encoding="utf-8", errors="replace") as fh:
            item_ids = enum_names(fh.read(), "enum _item_indexes")

    rows = block_rows(text, "ItemData AllItemsList[]")
    items_out = []
    for n, row in enumerate(rows):
        f = split_top(row)
        if len(f) < 23:
            print(f"  ! item row {n}: {len(f)} fields", file=sys.stderr)
            continue
        name = unquote(f[8])
        short = unquote(f[9])
        misc = strip_ns(f[20]).replace("IMISC_", "")
        rec = [
            item_ids[n] if n < len(item_ids) else "",
            str(int(f[0])) if f[0].strip().isdigit() else "0",
            CLASS.get(f[3].strip(), strip_ns(f[3])),
            LOC.get(f[4].strip(), strip_ns(f[4])),
            strip_ns(f[5]),
            strip_ns(f[6]),
            strip_ns(f[7]),
            name,
            short,
            f[10].strip(), f[11].strip(), f[12].strip(), f[13].strip(),
            f[14].strip(), f[15].strip(), f[16].strip(), f[17].strip(), f[18].strip(),
            "" if f[19].strip() in ("ItemSpecialEffect::None", "None") else strip_ns(f[19]),
            misc if misc != "NONE" else "NONE",
            ("Null" if strip_ns(f[21]) == "NULL" else strip_ns(f[21])),
            "true" if f[22].strip() == "true" else "false",
            f[23].strip() if len(f) > 23 else "0",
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
    urows = block_rows(text, "const UniqueItem UniqueItems[]")
    ucols = ["name", "cursorGraphic", "uniqueBaseItem", "minLevel", "value"]
    for p in range(6):
        ucols += [f"power{p}", f"power{p}.value1", f"power{p}.value2"]
    uniq_out = []
    for row in urows:
        f = split_top(row)
        if len(f) < 6:
            print(f"  ! unique row: {len(f)} fields", file=sys.stderr)
            continue
        power_blob = row[row.index("{ {") + 1:] if "{ {" in row else row
        powers = re.findall(r"([A-Za-z][A-Za-z_:]+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)", power_blob)
        rec = [unquote(f[0]), "", strip_ns(f[1]), f[2].strip(), f[4].strip()]
        by_idx = {}
        for pname, v1, v2 in powers:
            by_idx[len(by_idx)] = (strip_ns(pname), v1, v2)
        for p in range(6):
            if p in by_idx:
                pw, v1, v2 = by_idx[p]
                rec += ["" if pw == "INVALID" else pw, v1, v2]
            else:
                rec += ["", "", ""]
        uniq_out.append(rec)
    with open(os.path.join(OUT, "uniqueitems.tsv"), "w", encoding="utf-8") as fh:
        fh.write("\t".join(ucols) + "\n")
        for rec in uniq_out:
            fh.write("\t".join(rec) + "\n")

    # ---- prefixes / suffixes
    acols = ["name", "power", "power.value1", "power.value2", "minLevel", "itemTypes",
             "alignment", "chance", "useful", "minVal", "maxVal", "multVal"]
    for kind, marker in (("prefixes", "const PLStruct ItemPrefixes[]"),
                         ("suffixes", "const PLStruct ItemSuffixes[]")):
        rows_ = block_rows(text, marker)
        out = []
        for row in rows_:
            f = split_top(row)
            if len(f) < 4:
                continue
            m = re.match(r"\{\s*([A-Za-z_]+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*\}", f[1].strip())
            if not m:
                continue
            types = [strip_ns(t) for t in re.findall(r"AffixItemType::([A-Za-z]+)", row)]
            rec = [
                unquote(f[0]), strip_ns(m.group(1)), m.group(2), m.group(3),
                f[2].strip(), ",".join(types), GOE.get(f[4].strip(), strip_ns(f[4])),
                "2" if f[5].strip() == "true" else "1",
                "true" if f[6].strip() == "true" else "false",
                f[7].strip(), f[8].strip(), f[9].strip(),
            ]
            out.append(rec)
        with open(os.path.join(OUT, f"{kind}.tsv"), "w", encoding="utf-8") as fh:
            fh.write("\t".join(acols) + "\n")
            for rec in out:
                fh.write("\t".join(rec) + "\n")

    print(f"items: {len(items_out)} (id tokens: {len(item_ids)})")
    print(f"uniques: {len(uniq_out)}")
    for name in sorted(os.listdir(OUT)):
        print(" ", name, sum(1 for _ in open(os.path.join(OUT, name))) - 1, "rows")


if __name__ == "__main__":
    main()
