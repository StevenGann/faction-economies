#pragma once

#include <array>
#include <cstdint>
#include <istream>
#include <stdexcept>

namespace merchants {

struct Addresses {
    std::uint32_t initLeveledItems;
    std::uint32_t calculateCurrentFormList;
    std::uint32_t dataHandler;
    std::uint32_t getCurrentLocation;
};

// Steam 1.7.104 only. Address Library V5 stores a flat, ID-indexed table
// of 32-bit RVAs. Never guess an address if the matching file is missing.
inline Addresses readAddresses(std::istream& input) {
    struct Header {
        std::uint32_t format;
        std::array<std::uint32_t, 4> version;
        char executable[64];
        std::uint32_t pointerSize, encoding, count;
    } header{};
    static_assert(sizeof(Header) == 96);
    const std::array<std::uint32_t, 4> target{1, 7, 104, 0};
    if (!input.read(reinterpret_cast<char*>(&header), sizeof(header)) ||
        header.format != 5 || header.version != target || header.pointerSize != 8 ||
        header.encoding != 0 || header.count <= 400269 ||
        input.seekg(0, std::ios::end).tellg() != std::streamoff(96 + 4LL * header.count))
        throw std::runtime_error("Expected Address Library V5 for Steam Skyrim 1.7.104");

    auto offset = [&](std::uint32_t id) {
        std::uint32_t rva = 0;
        input.seekg(sizeof(header) + 4 * id);
        if (!input.read(reinterpret_cast<char*>(&rva), sizeof(rva)) || !rva)
            throw std::runtime_error("Missing merchant dependency in Address Library");
        return rva;
    };
    return {offset(16129), offset(14751), offset(400269), offset(19812)};
}
}  // namespace merchants
