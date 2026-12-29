#include "bindings.hpp"

#include <nlohmann/json.hpp>
#include <algorithm>
#include <charconv>
#include <fstream>
#include <stdexcept>
#include <vector>

namespace merchants {
namespace {
namespace fs = std::filesystem;

std::string lower(std::string name) {
    for (char& c : name)
        if (c >= 'A' && c <= 'Z') c += 'a' - 'A';
    return name;
}

template<class T, class Visit>
void forEach(const game::Array<T>& records, Visit visit) {
    if (records.size > records.capacity || (records.size && !records.entries))
        throw std::runtime_error("Invalid Skyrim record array");
    for (std::uint32_t i = 0; i < records.size; ++i)
        if (records.entries[i]) visit(*records.entries[i]);
}

LoadOrder loadOrder(const game::DataHandler& data) {
    LoadOrder plugins;
    forEach(data.files, [&](const game::File& file) {
        if (file.index < 0xFE) plugins.emplace(lower(file.name), std::uint32_t(file.index) << 24);
    });
    forEach(data.lightFiles, [&](const game::File& file) {
        if (file.index == 0xFE && file.lightIndex <= 0xFFF)
            plugins.emplace(lower(file.name), 0xFE000000u | (std::uint32_t(file.lightIndex) << 12));
    });
    if (!plugins.count("skyrim.esm")) throw std::runtime_error("Missing Skyrim.esm in load order");
    return plugins;
}
}  // namespace

Options Options::withMenu(const MerchantMenu& menu) const {
    const auto choice = [&](std::uint32_t id, bool configured) {
        switch (menu.read(id, 2, 0)) {
            case 1: return true;
            case 2: return false;
            default: return configured;
        }
    };
    Options result;
    result.scaleGold = choice(0x801, scaleGold);
    result.levelStock = choice(0x802, levelStock);
    result.autoDetect = choice(0x803, autoDetect);
    result.logRestocks = menu.read(0x804, 1, 1) != 0;
    return result;
}

void Bindings::apply(std::istream& input, const LoadOrder& plugins, std::ostream& log) {
    const auto config = nlohmann::json::parse(input);
    if (!config.is_object()) throw std::invalid_argument("Expected merchant mappings");
    // Validate the entire file before publishing any of its overrides.
    auto next = *this;
    next.autoDetect = config.value("autoDetect", autoDetect);
    next.levelStock = config.value("levelStock", levelStock);
    next.scaleGold = config.value("scaleGold", scaleGold);
    for (const auto& [key, rows] : config.items()) {
        if (key == "autoDetect" || key == "levelStock" || key == "scaleGold") continue;
        Nodes* table = nullptr;
        if (key == "references") table = &next.references;
        if (key == "factions") table = &next.factions;
        if (key == "containers") table = &next.containers;
        if (key == "locations") table = &next.locations;
        if (!table || !rows.is_array()) throw std::invalid_argument("Invalid merchant group " + key);
        std::unordered_set<std::uint32_t> seen;
        for (const auto& row : rows) {
            const auto plugin = row.value("plugin", "Skyrim.esm");
            const auto file = plugins.find(lower(plugin));
            if (file == plugins.end()) {
                log << "Skipping missing plugin " << plugin << '\n';
                continue;
            }
            const auto id = row.at("form").get<std::string>();
            const auto& value = row.at("node");
            const auto node = value.is_null() ? std::string{} : value.get<std::string>();
            std::uint32_t local = 0;
            const auto end = id.data() + id.size();
            const auto parsed = std::from_chars(id.data(), end, local, 16);
            if (id.size() > 6 || parsed.ec != std::errc{} || parsed.ptr != end || !local ||
                (file->second >= 0xFE000000u && local > 0xFFF) ||
                (!value.is_null() && node.empty()) || node.find('\0') != std::string::npos ||
                !seen.insert(file->second | local).second)
                throw std::invalid_argument("Invalid or duplicate mapping " + plugin + " " + id);
            (*table)[file->second | local] = node;
        }
    }
    *this = std::move(next);
}

void Bindings::indexVendors(const game::Array<game::Faction>& records) {
    constexpr std::uint32_t vendor = 1u << 14;
    forEach(records, [&](const game::Faction& faction) {
        if (!(faction.flags & vendor) || !faction.merchantContainer) return;
        const auto id = faction.merchantContainer->form.id;
        if (!id) return;
        vendors.insert(id);
        // A direct reference patch takes precedence over its faction.
        const auto node = factions.find(faction.form.id);
        if (node != factions.end()) references.emplace(id, node->second);
    });
}

const std::string* Bindings::resolve(const game::Reference& chest, bool matchLocation) const {
    constexpr std::uint8_t container = 28;
    if (!chest.base || chest.base->type != container) return nullptr;
    const auto ref = references.find(chest.form.id);
    if (ref != references.end()) return &ref->second;
    const auto base = containers.find(chest.base->id);
    if (base != containers.end()) return &base->second;

    // Never infer a vendor from geography alone. A location may contain
    // ordinary loot, player storage and a merchant chest in the same room.
    if (!matchLocation || !getLocation || !vendors.count(chest.form.id)) return nullptr;
    auto* location = getLocation(&chest);
    for (int depth = 0; location && depth < 32; ++depth, location = location->parent) {
        const auto match = locations.find(location->form.id);
        if (match != locations.end()) return &match->second;
    }
    return nullptr;
}

Bindings loadBindings(const fs::path& folder, const game::DataHandler& data,
                      game::GetLocation getLocation, std::ostream& log) {
    const auto plugins = loadOrder(data);
    Bindings bindings;
    bindings.getLocation = getLocation;
    std::ifstream defaults(folder / "FactionEconomiesMerchants.json");
    bindings.apply(defaults, plugins, log);
    const auto patches = folder / "FactionEconomiesMerchants";
    if (fs::is_directory(patches)) {
        std::vector<fs::path> files;
        for (const auto& file : fs::directory_iterator(patches))
            if (file.is_regular_file() && lower(file.path().extension().string()) == ".json")
                files.push_back(file.path());
        std::sort(files.begin(), files.end());
        for (const auto& file : files) {
            try {
                std::ifstream input(file);
                bindings.apply(input, plugins, log);
                log << "Loaded " << file.filename().u8string() << '\n';
            } catch (const std::exception& e) {
                log << "Skipping " << file.filename().u8string() << ": " << e.what() << '\n';
            }
        }
    }
    bindings.indexVendors(data.factions);
    log << "Indexed " << bindings.vendors.size() << " vendor references, "
        << bindings.containers.size() << " containers and " << bindings.locations.size()
        << " locations. " << std::boolalpha << "autoDetect=" << bindings.autoDetect
        << " levelStock=" << bindings.levelStock << " scaleGold=" << bindings.scaleGold << std::endl;
    return bindings;
}
}  // namespace merchants
