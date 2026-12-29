#pragma once

#include "core_api.hpp"
#include "bindings.hpp"

#include <cstddef>
#include <optional>
#include <string>

namespace merchants {

struct Stock {
    std::uint16_t level;
    double goldFactor;
    std::uint16_t gold(std::uint16_t generated) const;
};

std::optional<Stock> stockFor(const std::string& node, faction_economies::ReadProsperity read);

// Partial layouts of InventoryChanges, CALCED_OBJECT and BSScrapArray.
namespace game {
struct Changes {
    void* entries;
    const Reference* owner;
};
struct Result {
    const Form* item;
    std::uint16_t count;
    std::byte rest[0x1E];
};
struct Results {
    void* allocator;
    Result* items;
    std::uint32_t capacity;
    std::uint32_t padding;
    std::uint32_t size;
};
static_assert(offsetof(Changes, owner) == 8 && sizeof(Result) == 0x28);
static_assert(offsetof(Results, items) == 8 && offsetof(Results, size) == 0x18);

using Init = void (*)(Changes*);
using Roll = void (*)(void*, std::uint16_t, std::int16_t, Results*, std::uint32_t, bool);

struct Restock {
    const std::string* node = nullptr;
    std::optional<Stock> stock;
    std::uint32_t rolls = 0, generated = 0, adjusted = 0;
};
Restock initialize(Changes* changes, Init original, const Bindings& bindings,
                   faction_economies::ReadProsperity read, const Options& options);
inline Restock initialize(Changes* changes, Init original, const Bindings& bindings,
                          faction_economies::ReadProsperity read) {
    return initialize(changes, original, bindings, read, bindings);
}
void roll(void* list, std::uint16_t level, std::int16_t count, Results* results,
          std::uint32_t flags, bool usePlayerLevel, Roll original);
}  // namespace game
}  // namespace merchants
