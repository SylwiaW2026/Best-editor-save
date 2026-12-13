// Portions derived from DevilutionX. License:
// https://github.com/diasurgical/devilutionX/blob/master/LICENSE.md

#include "hero_json.h"

#include <algorithm>
#include <array>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#ifdef __ANDROID__
#include <android/log.h>
#endif

namespace devilution {

using nlohmann::json;

namespace {

#ifdef __ANDROID__
void LogBuiltItem(const std::string &message)
{
    __android_log_print(ANDROID_LOG_INFO, "D1ItemBuild", "%s", message.c_str());
}
#else
void LogBuiltItem(const std::string &message)
{
    std::fprintf(stderr, "[D1ItemBuild] %s\n", message.c_str());
}
#endif

std::string ItemPackToHex(const ItemPack &item)
{
    static constexpr char Digits[] = "0123456789ABCDEF";
    const auto *bytes = reinterpret_cast<const uint8_t *>(&item);
    std::string hex;
    hex.reserve(sizeof(ItemPack) * 2);
    for (size_t i = 0; i < sizeof(ItemPack); ++i) {
        hex.push_back(Digits[bytes[i] >> 4]);
        hex.push_back(Digits[bytes[i] & 0x0F]);
    }
    return hex;
}

bool ItemPackFromHex(const std::string &hex, ItemPack &item)
{
    if (hex.size() != sizeof(ItemPack) * 2)
        return false;

    auto nibble = [](char c) -> int {
        if (c >= '0' && c <= '9') return c - '0';
        if (c >= 'a' && c <= 'f') return c - 'a' + 10;
        if (c >= 'A' && c <= 'F') return c - 'A' + 10;
        return -1;
    };

    std::array<uint8_t, sizeof(ItemPack)> bytes{};
    for (size_t i = 0; i < bytes.size(); ++i) {
        const int hi = nibble(hex[i * 2]);
        const int lo = nibble(hex[i * 2 + 1]);
        if (hi < 0 || lo < 0)
            return false;
        bytes[i] = static_cast<uint8_t>((hi << 4) | lo);
    }
    std::memcpy(&item, bytes.data(), bytes.size());
    return true;
}

/** Restores an ItemPack from a JSON "rawBytes" hex string, if present. */
bool TryParseRawBytes(const json &itemMeta, ItemPack &item)
{
    if (!itemMeta.contains("rawBytes") || !itemMeta["rawBytes"].is_string())
        return false;
    return ItemPackFromHex(itemMeta["rawBytes"].get<std::string>(), item);
}

json ItemPackToJson(const ItemPack &item)
{
    return json{
        {"iSeed", item.iSeed},
        {"iCreateInfo", item.iCreateInfo},
        {"idx", item.idx},
        {"bId", item.bId},
        {"bDur", item.bDur},
        {"bMDur", item.bMDur},
        {"bCh", item.bCh},
        {"bMCh", item.bMCh},
        {"wValue", item.wValue},
        {"dwBuff", item.dwBuff},
        {"rawBytes", ItemPackToHex(item)},
    };
}

void JsonToItemPack(const json &j, ItemPack &item)
{
    if (TryParseRawBytes(j, item))
        return;

    j.at("iSeed").get_to(item.iSeed);
    j.at("iCreateInfo").get_to(item.iCreateInfo);
    j.at("idx").get_to(item.idx);
    j.at("bId").get_to(item.bId);
    j.at("bDur").get_to(item.bDur);
    j.at("bMDur").get_to(item.bMDur);
    j.at("bCh").get_to(item.bCh);
    j.at("bMCh").get_to(item.bMCh);
    j.at("wValue").get_to(item.wValue);
    j.at("dwBuff").get_to(item.dwBuff);
}

void BuildItemPack(const json &itemMeta, ItemPack &item) {
    // Unmodified items from a save carry their exact 19 bytes; insert them as-is.
    if (TryParseRawBytes(itemMeta, item)) {
        LogBuiltItem("item=\"" + itemMeta.value("name", std::string("<raw>"))
            + "\" rawBytes passthrough idx=" + std::to_string(item.idx)
            + " iCreateInfo=" + std::to_string(item.iCreateInfo)
            + " iSeed=" + std::to_string(item.iSeed));
        return;
    }

    // Item level written into iCreateInfo (bits 0-5) for every non-unique item.
    constexpr int ItemLevel = 50;
    constexpr uint16_t EmptyItemIdx = 0xFFFF;

    int baseId = itemMeta.value("baseItemId", itemMeta.value("itemId", 0));

    // Empty inventory cells are marked with idx == 0xFFFF and iSeed == 0.
    if (baseId <= 0 || itemMeta.value("idx", 0) == EmptyItemIdx) {
        item = ItemPack{};
        item.idx = EmptyItemIdx;
        return;
    }

    // iSeed == 0 is treated as an empty slot, so it must never be zero.
    const int64_t rawSeed = itemMeta.value("iSeed", int64_t{0});
    uint32_t seed = rawSeed > 0 ? static_cast<uint32_t>(rawSeed) : 0u;
    if (seed == 0)
        seed = static_cast<uint32_t>(std::rand()) % 0x7FFFFFFFu + 1u;
    item.iSeed = seed;

    std::string quality = itemMeta.value("quality", "NORMAL");

    item.idx = static_cast<uint16_t>(baseId);
    if (quality == "UNIQUE") {
        item.bId = 5; // identified | ITEM_QUALITY_UNIQUE
        item.iCreateInfo = static_cast<uint16_t>(0x200 | (ItemLevel & 0x3F)); // CF_UNIQUE | item level
    } else if (quality == "MAGIC") {
        item.bId = 3; // identified | ITEM_QUALITY_MAGIC
        item.iCreateInfo = static_cast<uint16_t>(ItemLevel & 0x3F);
    } else {
        item.bId = 1; // identified | ITEM_QUALITY_NORMAL
        item.iCreateInfo = static_cast<uint16_t>(ItemLevel & 0x3F);
    }

    item.bDur = static_cast<uint8_t>(itemMeta.value("bDur", 50));
    item.bMDur = static_cast<uint8_t>(itemMeta.value("bMDur", 50));
    item.bCh = static_cast<uint8_t>(itemMeta.value("bCh", 0));
    item.bMCh = static_cast<uint8_t>(itemMeta.value("bMCh", 0));
    item.wValue = static_cast<uint16_t>(itemMeta.value("wValue", 100));
    item.dwBuff = static_cast<uint32_t>(itemMeta.value("dwBuff", 0));

    std::string itemName = itemMeta.value("name", std::string());
    if (itemName.empty())
        itemName = itemMeta.value("baseType", std::string("<unnamed>"));
    char createInfoHex[16];
    std::snprintf(createInfoHex, sizeof(createInfoHex), "0x%04X", item.iCreateInfo);
    LogBuiltItem("item=\"" + itemName + "\" quality=" + quality
        + " baseItemId=" + std::to_string(baseId)
        + " idx=" + std::to_string(item.idx)
        + " iCreateInfo=" + createInfoHex
        + " iSeed=" + std::to_string(item.iSeed));
}

} // namespace

json PlayerPackToJson(const PlayerPack &p)
{
    json j;
    j["dwLowDateTime"] = p.dwLowDateTime;
    j["dwHighDateTime"] = p.dwHighDateTime;
    j["destAction"] = p.destAction;
    j["destParam1"] = p.destParam1;
    j["destParam2"] = p.destParam2;
    j["plrlevel"] = p.plrlevel;
    j["px"] = p.px;
    j["py"] = p.py;
    j["targx"] = p.targx;
    j["targy"] = p.targy;
    j["pName"] = std::string(p.pName, strnlen(p.pName, PlayerNameLength));
    j["pClass"] = p.pClass;
    j["pBaseStr"] = p.pBaseStr;
    j["pBaseMag"] = p.pBaseMag;
    j["pBaseDex"] = p.pBaseDex;
    j["pBaseVit"] = p.pBaseVit;
    j["pLevel"] = p.pLevel;
    j["pStatPts"] = p.pStatPts;
    j["pExperience"] = p.pExperience;
    j["pGold"] = p.pGold;
    j["pHPBase"] = p.pHPBase;
    j["pMaxHPBase"] = p.pMaxHPBase;
    j["pManaBase"] = p.pManaBase;
    j["pMaxManaBase"] = p.pMaxManaBase;
    j["pSplLvl"] = std::vector<uint8_t>(std::begin(p.pSplLvl), std::end(p.pSplLvl));
    j["pMemSpells"] = p.pMemSpells;

    json invBody = json::array();
    for (int i = 0; i < NUM_INVLOC; ++i)
        invBody.push_back(ItemPackToJson(p.InvBody[i]));
    j["InvBody"] = invBody;

    json invList = json::array();
    for (int i = 0; i < InventoryGridCells; ++i)
        invList.push_back(ItemPackToJson(p.InvList[i]));
    j["InvList"] = invList;

    j["InvGrid"] = std::vector<int8_t>(std::begin(p.InvGrid), std::end(p.InvGrid));
    j["_pNumInv"] = p._pNumInv;

    json spdList = json::array();
    for (int i = 0; i < MaxBeltItems; ++i)
        spdList.push_back(ItemPackToJson(p.SpdList[i]));
    j["SpdList"] = spdList;

    j["pTownWarps"] = p.pTownWarps;
    j["pDungMsgs"] = p.pDungMsgs;
    j["pLvlLoad"] = p.pLvlLoad;
    j["pBattleNet"] = p.pBattleNet;
    j["pManaShield"] = p.pManaShield;
    j["pDungMsgs2"] = p.pDungMsgs2;
    j["bIsHellfire"] = p.bIsHellfire;
    j["reserved"] = p.reserved;
    j["wReflections"] = p.wReflections;
    j["reserved2"] = std::vector<uint8_t>(std::begin(p.reserved2), std::end(p.reserved2));
    j["pSplLvl2"] = std::vector<uint8_t>(std::begin(p.pSplLvl2), std::end(p.pSplLvl2));
    j["wReserved8"] = p.wReserved8;
    j["pDiabloKillLevel"] = p.pDiabloKillLevel;
    j["pDifficulty"] = p.pDifficulty;
    j["pDamAcFlags"] = p.pDamAcFlags;
    j["reserved3"] = std::vector<uint8_t>(std::begin(p.reserved3), std::end(p.reserved3));
    return j;
}

void JsonToPlayerPack(const json &j, PlayerPack &p)
{
    j.at("dwLowDateTime").get_to(p.dwLowDateTime);
    j.at("dwHighDateTime").get_to(p.dwHighDateTime);
    p.destAction = static_cast<int8_t>(j.at("destAction").get<int>());
    p.destParam1 = static_cast<int8_t>(j.at("destParam1").get<int>());
    p.destParam2 = static_cast<int8_t>(j.at("destParam2").get<int>());
    j.at("plrlevel").get_to(p.plrlevel);
    j.at("px").get_to(p.px);
    j.at("py").get_to(p.py);
    j.at("targx").get_to(p.targx);
    j.at("targy").get_to(p.targy);
    std::string name = j.at("pName").get<std::string>();
    std::memset(p.pName, 0, sizeof(p.pName));
    std::strncpy(p.pName, name.c_str(), PlayerNameLength - 1);
    j.at("pClass").get_to(p.pClass);
    j.at("pBaseStr").get_to(p.pBaseStr);
    j.at("pBaseMag").get_to(p.pBaseMag);
    j.at("pBaseDex").get_to(p.pBaseDex);
    j.at("pBaseVit").get_to(p.pBaseVit);
    j.at("pLevel").get_to(p.pLevel);
    j.at("pStatPts").get_to(p.pStatPts);
    j.at("pExperience").get_to(p.pExperience);
    j.at("pGold").get_to(p.pGold);
    j.at("pHPBase").get_to(p.pHPBase);
    j.at("pMaxHPBase").get_to(p.pMaxHPBase);
    j.at("pManaBase").get_to(p.pManaBase);
    j.at("pMaxManaBase").get_to(p.pMaxManaBase);

    auto spl = j.at("pSplLvl").get<std::vector<int>>();
    p.pMemSpells = 0;
    for (size_t i = 0; i < spl.size() && i < std::size(p.pSplLvl); ++i) {
        p.pSplLvl[i] = static_cast<uint8_t>(spl[i]);
        if (p.pSplLvl[i] > 0) p.pMemSpells |= (1ULL << i);
    }
    auto spl2 = j.at("pSplLvl2").get<std::vector<int>>();
    for (size_t i = 0; i < spl2.size() && i < std::size(p.pSplLvl2); ++i) {
        p.pSplLvl2[i] = static_cast<uint8_t>(spl2[i]);
        if (p.pSplLvl2[i] > 0) p.pMemSpells |= (1ULL << (37 + i));
    }

    auto invBody = j.at("InvBody");
    for (size_t i = 0; i < NUM_INVLOC && i < invBody.size(); ++i)
        JsonToItemPack(invBody.at(i), p.InvBody[i]);

    auto invListJson = j.at("InvList");
    std::memset(p.InvGrid, 0, sizeof(p.InvGrid));
    p._pNumInv = 0;
    bool grid[4][10] = {false};

    for (int i = 0; i < InventoryGridCells; ++i) {
        if (i < invListJson.size()) BuildItemPack(invListJson.at(i), p.InvList[i]);
        else { p.InvList[i] = ItemPack{}; p.InvList[i].idx = 0xFFFF; }
        
        if (p.InvList[i].idx == 0xFFFF) continue;
        p._pNumInv++;

        int w = invListJson.at(i).value("gridWidth", 1);
        int h = invListJson.at(i).value("gridHeight", 1);
        
        for (int r = 0; r <= 4 - h; ++r) {
            for (int c = 0; c <= 10 - w; ++c) {
                bool canPlace = true;
                for (int dr = 0; dr < h; ++dr) for (int dc = 0; dc < w; ++dc) if (grid[r + dr][c + dc]) canPlace = false;
                if (!canPlace) continue;
                for (int dr = 0; dr < h; ++dr) {
                    for (int dc = 0; dc < w; ++dc) {
                        grid[r + dr][c + dc] = true;
                        int cellIndex = (r + dr) * 10 + (c + dc);
                        p.InvGrid[cellIndex] = (dr == 0 && dc == 0) ? (i + 1) : -(i + 1);
                    }
                }
                goto next_item;
            }
        }
        next_item:;
    }

    auto spdList = j.at("SpdList");
    for (size_t i = 0; i < MaxBeltItems && i < spdList.size(); ++i)
        JsonToItemPack(spdList.at(i), p.SpdList[i]);

    p.pTownWarps = static_cast<int8_t>(j.at("pTownWarps").get<int>());
    p.pDungMsgs = static_cast<int8_t>(j.at("pDungMsgs").get<int>());
    p.pLvlLoad = static_cast<int8_t>(j.at("pLvlLoad").get<int>());
    j.at("pBattleNet").get_to(p.pBattleNet);
    j.at("pManaShield").get_to(p.pManaShield);
    j.at("pDungMsgs2").get_to(p.pDungMsgs2);
    p.bIsHellfire = static_cast<int8_t>(j.at("bIsHellfire").get<int>());
    j.at("reserved").get_to(p.reserved);
    j.at("wReflections").get_to(p.wReflections);

    auto reserved2 = j.at("reserved2").get<std::vector<int>>();
    for (size_t i = 0; i < reserved2.size() && i < std::size(p.reserved2); ++i)
        p.reserved2[i] = static_cast<uint8_t>(reserved2[i]);
    j.at("wReserved8").get_to(p.wReserved8);
    j.at("pDiabloKillLevel").get_to(p.pDiabloKillLevel);
    j.at("pDifficulty").get_to(p.pDifficulty);
    j.at("pDamAcFlags").get_to(p.pDamAcFlags);
    auto reserved3 = j.at("reserved3").get<std::vector<int>>();
    for (size_t i = 0; i < reserved3.size() && i < std::size(p.reserved3); ++i)
        p.reserved3[i] = static_cast<uint8_t>(reserved3[i]);
}

} // namespace devilution
