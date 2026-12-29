#include "stock.hpp"

#include <algorithm>
#include <cmath>

namespace merchants {

std::optional<Stock> stockFor(const std::string& node, faction_economies::ReadProsperity read) {
    double score = 0;
    if (node.empty() || !read || !read(node.c_str(), &score) ||
        !std::isfinite(score) || score < 0 || score > 100) return std::nullopt;
    const double prosperity = std::max(1.0, score);
    // Each side of 50 spans one power of ten. The low end starts at 1.
    const double span = prosperity < 50.0 ? 49.0 : 50.0;
    const double goldFactor = std::pow(10.0, (prosperity - 50.0) / span);
    return Stock{static_cast<std::uint16_t>(std::lround(prosperity)), goldFactor};
}

std::uint16_t Stock::gold(std::uint16_t generated) const {
    if (!generated) return 0;
    return static_cast<std::uint16_t>(std::clamp(std::lround(generated * goldFactor), 1L, 65535L));
}

namespace game {
namespace {
constexpr std::uint32_t septim = 0x0000000F;  // Gold001

// One frame per inventory initialization, including unmapped nested inventories.
// Never change the player's level, a shared LVLI, or a chest's persistent balance.
struct Frame {
    static thread_local Frame* current;
    Frame* previous = current;
    const Options& options;
    Restock result;
    bool rolling = false;

    explicit Frame(const Options& settings) : options(settings) { current = this; }
    ~Frame() { current = previous; }
};
thread_local Frame* Frame::current = nullptr;
}  // namespace

Restock initialize(Changes* changes, Init original, const Bindings& bindings,
                   faction_economies::ReadProsperity read, const Options& options) {
    Frame frame(options);
    if ((options.levelStock || options.scaleGold) && changes && changes->owner) {
        frame.result.node = bindings.resolve(*changes->owner, options.autoDetect);
        if (frame.result.node) frame.result.stock = stockFor(*frame.result.node, read);
    }
    original(changes);
    return frame.result;
}

void roll(void* list, std::uint16_t level, std::int16_t count, Results* results,
          std::uint32_t flags, bool usePlayerLevel, Roll original) {
    auto* frame = Frame::current;
    if (!frame || !frame->result.stock) {
        original(list, level, count, results, flags, usePlayerLevel);
        return;
    }

    // Skyrim handles list flags, chance, nested selections and random draws.
    // Nested calls share the level. Only the outer roll adjusts generated coins.
    const bool nested = frame->rolling;
    frame->rolling = true;
    const auto first = results ? results->size : 0;
    if (frame->options.levelStock) {
        level = frame->result.stock->level;
        usePlayerLevel = false;
    }
    original(list, level, count, results, flags, usePlayerLevel);
    frame->rolling = nested;
    if (nested) return;
    ++frame->result.rolls;
    if (!results || !results->items || results->size > results->capacity) return;
    for (auto i = first; i < results->size; ++i) {
        auto& result = results->items[i];
        if (result.item && result.item->id == septim) {
            frame->result.generated += result.count;
            if (frame->options.scaleGold) result.count = frame->result.stock->gold(result.count);
            frame->result.adjusted += result.count;
        }
    }
}
}  // namespace game
}  // namespace merchants
