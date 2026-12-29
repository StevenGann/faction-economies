#include "simulation.hpp"

#include <algorithm>
#include <cmath>
#include <iterator>
#include <limits>
#include <stdexcept>
#include <utility>

namespace economies {
namespace {

void require(bool valid, const std::string& message) {
    if (!valid) throw std::invalid_argument(message);
}

bool rate(double x) { return x >= 0 && x <= 1; }
bool magnitude(double x) { return std::isfinite(x) && x >= 0; }
double clamp(double x) { return std::clamp(x, 0.0, 100.0); }

void validate(const Pressure& p) {
    require(rate(p.rate) && std::isfinite(p.resting), "Invalid pressure");
}

}  // namespace

const Tier& tierOf(double score) {
    for (const auto& tier : tiers) {
        if (score <= tier.max) return tier;
    }
    return tiers[std::size(tiers) - 1];
}

// Mulberry32. Only the addition advances the saved unsigned state.
double nextDraw(std::uint32_t& state) {
    state += 0x6d2b79f5u;
    std::uint32_t t = state;
    t = (t ^ (t >> 15)) * (t | 1u);
    t ^= t + (t ^ (t >> 7)) * (t | 61u);
    return static_cast<double>(t ^ (t >> 14)) / 4294967296.0;
}

double restingTarget(const Node& node, std::uint32_t day, double scale) {
    if (node.pinned) return node.prosperity;
    if (node.offsets.empty()) return node.resting;
    return clamp(node.resting + node.offsets[day % node.offsets.size()] * scale);
}

Simulation::Simulation(World world, std::uint32_t seed)
    : nodes_(std::move(world.nodes)), noise_(world.noise),
      scores_(nodes_.size()), deltas_(nodes_.size()) {
    require(magnitude(noise_) && rate(world.relax), "Invalid world defaults");
    for (const auto& [kind, anchor] : world.relaxByKind)
        require(rate(anchor), "Invalid anchor for " + kind);

    for (std::size_t i = 0; i < nodes_.size(); ++i) {
        const auto& n = nodes_[i];
        require(!n.id.empty() && index_.emplace(n.id, i).second, "Empty or duplicate ID " + n.id);
        require(std::isfinite(n.prosperity) && std::isfinite(n.resting), "Invalid score for " + n.id);
        require(std::all_of(n.offsets.begin(), n.offsets.end(), [](double x) { return std::isfinite(x); }),
                "Invalid seasonal offset for " + n.id);
        const auto anchor = world.relaxByKind.find(n.kind);
        anchors_.push_back(anchor == world.relaxByKind.end() ? world.relax : anchor->second);
    }
    for (const auto& e : world.edges) {
        const auto reverse = e.reverseStrength.value_or(e.strength);
        require(index_.count(e.a) && index_.count(e.b), "Unknown endpoint " + e.a + " or " + e.b);
        require((e.sign == 1 || e.sign == -1) && rate(e.strength) && rate(reverse), "Invalid edge");
        links_.push_back({index_.at(e.a), index_.at(e.b), e.sign, e.strength, reverse});
    }
    reset(seed);
}

void Simulation::reset(std::uint32_t seed) {
    day_ = 0;
    rng_ = seed;
    narrativeDays_.clear();
    for (std::size_t i = 0; i < nodes_.size(); ++i) scores_[i] = clamp(nodes_[i].prosperity);
}

State Simulation::snapshot() const {
    State state{day_, rng_, {}, narrativeDays_};
    for (std::size_t i = 0; i < nodes_.size(); ++i) state.values.emplace(nodes_[i].id, scores_[i]);
    return state;
}

void Simulation::restore(const State& state) {
    require(state.values.size() == nodes_.size(), "Mismatched save size");
    std::vector<double> scores;
    for (const auto& n : nodes_) {
        const double x = state.values.at(n.id);
        require(x >= 0 && x <= 100 && (!n.pinned || x == clamp(n.prosperity)), "Invalid saved score for " + n.id);
        scores.push_back(x);
    }
    for (const auto& [id, count] : state.narrativeDays)
        require(count <= state.day, "Invalid narrative counter for " + id);

    narrativeDays_ = state.narrativeDays;
    scores_ = std::move(scores);
    day_ = state.day;
    rng_ = state.rngState;
}

void Simulation::apply(const Pressure& p, std::size_t i) {
    if (nodes_[i].pinned) return;
    auto& score = scores_[i];
    if ((p.mode == Mode::cap && score > p.resting) || (p.mode == Mode::floor && score < p.resting))
        score = p.resting + (score - p.resting) * (1 - p.rate);
}

void Simulation::tick(const Inputs& inputs) {
    require(day_ < std::numeric_limits<std::uint32_t>::max(), "Day overflow");
    require(magnitude(inputs.noise.value_or(noise_)) && rate(inputs.relax.value_or(0)) &&
            magnitude(inputs.relaxScale) && magnitude(inputs.seasonScale), "Invalid settings");
    for (const auto& event : inputs.events) require(std::isfinite(event.delta), "Invalid event delta");
    for (const auto& p : inputs.pressures) validate(p);
    for (auto it = inputs.narratives.begin(); it != inputs.narratives.end(); ++it) {
        require(!it->id.empty() && magnitude(it->noisePerDay), "Invalid narrative");
        require(std::none_of(inputs.narratives.begin(), it, [&](const auto& other) {
            return other.id == it->id;
        }), "Duplicate narrative");
        for (const auto& p : it->effects) validate(p);
    }

    // Inactive clocks pause. The first active day contributes no extra noise.
    double ramp = 0;
    for (const auto& story : inputs.narratives) {
        auto& count = narrativeDays_[story.id];
        ramp += story.noisePerDay * count;
        ++count;
    }
    const double noise = inputs.noise.value_or(noise_) + ramp;

    for (const auto& event : inputs.events) {
        const auto it = index_.find(event.node);
        if (it != index_.end() && !nodes_[it->second].pinned) scores_[it->second] += event.delta;
    }
    const auto direct = [&](const Pressure& p) {
        const auto it = index_.find(p.node);
        if (it != index_.end()) apply(p, it->second);
    };
    for (const auto& p : inputs.pressures) direct(p);
    for (const auto& story : inputs.narratives) {
        for (const auto& p : story.effects) {
            if (p.kinds.empty()) {
                direct(p);
            } else {
                for (std::size_t i = 0; i < nodes_.size(); ++i) {
                    if (std::find(p.kinds.begin(), p.kinds.end(), nodes_[i].kind) != p.kinds.end())
                        apply(p, i);
                }
            }
        }
    }

    ++day_;
    for (std::size_t i = 0; i < nodes_.size(); ++i) {
        const auto& node = nodes_[i];
        if (node.pinned) continue;
        // Draw even with noise disabled so settings do not shift later draws.
        scores_[i] += (nextDraw(rng_) * 2 - 1) * noise;
        const auto anchor = inputs.relax.value_or(anchors_[i] * inputs.relaxScale);
        scores_[i] += (restingTarget(node, day_, inputs.seasonScale) - scores_[i]) * anchor;
    }

    // All links observe the same post-anchor scores. Preserve authored summation order.
    std::fill(deltas_.begin(), deltas_.end(), 0);
    for (const auto& link : links_) {
        const auto gap = link.sign * (scores_[link.a] - scores_[link.b]);
        if (!nodes_[link.a].pinned) deltas_[link.a] -= link.reverse * gap;
        if (!nodes_[link.b].pinned) deltas_[link.b] += link.forward * gap;
    }
    for (std::size_t i = 0; i < nodes_.size(); ++i) scores_[i] = clamp(scores_[i] + deltas_[i]);
}

}  // namespace economies
