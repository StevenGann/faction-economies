#pragma once

#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <string_view>

namespace skyrim {
// Partial TESFile and TESDataHandler layouts for Steam 1.7.104.
struct File {
    std::byte prefix[0x58];
    char name[260];
    std::byte padding[0x31C];
    std::uint8_t index, unused;
    std::uint16_t lightIndex;
};
template<class T>
struct Array {
    const T* const* entries;
    std::uint32_t capacity, padding, size;
};
template<class Faction = void>
struct DataHandler {
    std::byte prefix[0x118];  // formArrays[FACT]
    Array<Faction> factions;
    std::byte padding[0xC40];
    Array<File> files, lightFiles;
};
static_assert(offsetof(File, index) == 0x478 && offsetof(File, lightIndex) == 0x47A);
static_assert(offsetof(Array<File>, size) == 0x10 && offsetof(DataHandler<>, files) == 0xD70);
static_assert(offsetof(DataHandler<>, lightFiles) == 0xD88);

namespace mcm {
struct Global {
    std::byte prefix[0x14];
    std::uint32_t id;
    std::byte padding[2];
    std::uint8_t type;
    std::byte unused[0x19];
    float value;
};
static_assert(offsetof(Global, type) == 0x1A && offsetof(Global, value) == 0x34);
using Lookup = const Global* (*)(std::uint32_t);
inline constexpr std::uintptr_t lookupFormOffset = 0x001E5860;  // SKSE 2.3.1 GameForms.cpp

// Cache record addresses at DataLoaded. Skyrim restores their values per save.
// Each menu owns a quest at 800 and consecutive GLOB records starting at 801.
template<std::size_t Count>
class Menu {
public:
    bool bind(const Array<File>& light, std::string_view plugin, Lookup lookup) {
        records_ = {};
        if (!light.entries || light.size > light.capacity || !lookup) return false;
        for (std::uint32_t i = 0; i < light.size; ++i) {
            const auto* file = light.entries[i];
            if (!file || file->index != 0xFE || file->lightIndex > 0xFFF || plugin != file->name) continue;
            const auto base = 0xFE000000u | (std::uint32_t(file->lightIndex) << 12);
            for (std::uint32_t j = 0; j < records_.size(); ++j) {
                const auto id = base | (0x801u + j);
                const auto* form = lookup(id);
                if (!form || form->id != id || form->type != 9) {
                    records_ = {};
                    return false;
                }
                records_[j] = form;
            }
            return true;
        }
        return false;
    }

    bool available() const { return records_[0] != nullptr; }

    int read(std::uint32_t local, int maximum, int fallback) const {
        const auto index = local - 0x801u;
        if (index >= records_.size() || !records_[index]) return fallback;
        const auto value = records_[index]->value;
        if (!std::isfinite(value) || value < 0 || value > maximum || std::trunc(value) != value)
            return fallback;
        return static_cast<int>(value);
    }

private:
    std::array<const Global*, Count> records_{};
};
}  // namespace mcm
}  // namespace skyrim
