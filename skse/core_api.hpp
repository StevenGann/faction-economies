#pragma once

#include <cstdint>

// Register for "FactionEconomies" during SKSE PostLoad. Core broadcasts the
// following API during PostPostLoad. Copy the function pointer, never the score.
namespace faction_economies {
inline constexpr std::uint32_t apiMessageV1 = 0x46454131;  // FEA1
using ReadProsperity = bool (*)(const char* role, double* score) noexcept;
struct ApiV1 {
    // False for unknown roles or when no playable session is available.
    ReadProsperity readProsperity;
};
}  // namespace faction_economies
