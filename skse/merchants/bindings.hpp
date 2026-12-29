#pragma once

#include "mcm.hpp"
#include <cstddef>
#include <cstdint>
#include <filesystem>
#include <iosfwd>
#include <string>
#include <unordered_map>
#include <unordered_set>

namespace merchants {
namespace game {
// Partial layouts for Steam Skyrim SE 1.7.104. All FormIDs here are runtime IDs.
struct Form {
    std::byte prefix[0x14];
    std::uint32_t id;
    std::uint16_t padding;
    std::uint8_t type;
    std::byte unused[5];
};
struct Reference {
    Form form;
    std::byte padding[0x20];
    const Form* base;
};
struct Location {
    Form form;
    std::byte padding[0x28];
    const Location* parent;
};
struct Faction {
    Form form;
    std::byte prefix[0x38];
    std::uint32_t flags;
    std::byte padding[0x74];
    const Reference* merchantContainer;
};
using skyrim::File;
using skyrim::Array;
using DataHandler = skyrim::DataHandler<Faction>;
static_assert(offsetof(Form, type) == 0x1A && offsetof(Reference, base) == 0x40);
static_assert(offsetof(Location, parent) == 0x48 && offsetof(Faction, flags) == 0x58);
static_assert(offsetof(Faction, merchantContainer) == 0xD0);
using GetLocation = const Location* (*)(const Reference*);
}  // namespace game

using Nodes = std::unordered_map<std::uint32_t, std::string>;
using LoadOrder = std::unordered_map<std::string, std::uint32_t>;

using MerchantMenu = skyrim::mcm::Menu<4>;

struct Options {
    bool autoDetect = true;
    bool levelStock = true;
    bool scaleGold = true;
    bool logRestocks = true;

    Options withMenu(const MerchantMenu& menu) const;
};

struct Bindings : Options {
    Nodes references, factions, containers, locations;
    std::unordered_set<std::uint32_t> vendors;
    game::GetLocation getLocation = nullptr;

    void apply(std::istream& input, const LoadOrder& plugins, std::ostream& log);
    void indexVendors(const game::Array<game::Faction>& records);
    const std::string* resolve(const game::Reference& chest, bool matchLocation) const;
    const std::string* resolve(const game::Reference& chest) const { return resolve(chest, autoDetect); }
};

Bindings loadBindings(const std::filesystem::path& folder, const game::DataHandler& data,
                      game::GetLocation getLocation, std::ostream& log);
}  // namespace merchants
