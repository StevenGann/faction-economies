#pragma once

#include "simulation.hpp"
#include <nlohmann/json.hpp>
#include <stdexcept>

namespace economies {

inline World readWorld(const nlohmann::json& bundle) {
    if (bundle.at("formatVersion") != 1) throw std::runtime_error("Unknown world format");
    const auto& input = bundle.at("world");
    World world;
    input.at("noise").get_to(world.noise);
    input.at("relax").get_to(world.relax);
    if (input.contains("relaxByKind")) input.at("relaxByKind").get_to(world.relaxByKind);
    for (const auto& n : input.at("nodes")) {
        const auto& profile = bundle.at("profiles").at(n.at("profile").get<std::string>());
        world.nodes.push_back({n.at("id"), n.at("kind"), n.at("prosperity"), n.at("resting"),
                               n.value("pinned", false), profile.at("offsets")});
    }
    for (const auto& e : input.at("edges")) {
        const double strength = e.at("strength");
        world.edges.push_back({e.at("a"), e.at("b"), e.at("sign"), strength,
                               e.value("reverseStrength", strength)});
    }
    return world;
}

}  // namespace economies
