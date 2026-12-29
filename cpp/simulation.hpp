#pragma once

#include <cstddef>
#include <cstdint>
#include <optional>
#include <string>
#include <unordered_map>
#include <vector>

namespace economies {

struct Node {
    std::string id, kind;
    double prosperity = 0, resting = 0;
    bool pinned = false;
    std::vector<double> offsets{};  // Repeating cycle starting at day zero.
};

struct Edge {
    std::string a, b;
    int sign = 1;
    double strength = 0;
    std::optional<double> reverseStrength{};
};

struct World {
    std::vector<Node> nodes;
    std::vector<Edge> edges;
    double noise = 0, relax = 0;
    std::unordered_map<std::string, double> relaxByKind;
};

struct Event {
    std::string node;
    double delta = 0;
};

enum class Mode { cap, floor };

struct Pressure {
    std::string node;
    Mode mode = Mode::cap;
    double resting = 0, rate = 0;
    std::vector<std::string> kinds{};  // Narrative selector in place of a single node.
};

struct Narrative {
    std::string id;
    std::vector<Pressure> effects;
    double noisePerDay = 0;
};

struct Inputs {
    std::vector<Event> events;
    std::vector<Pressure> pressures;
    std::vector<Narrative> narratives;  // Active today, in definition order.
    std::optional<double> noise, relax;
    double relaxScale = 1, seasonScale = 1;
};

// A save contains IDs, never internal indexes. The host owns pending inputs and settings.
struct State {
    std::uint32_t day = 0, rngState = 0;
    std::unordered_map<std::string, double> values;
    std::unordered_map<std::string, std::uint32_t> narrativeDays;
};

struct Tier {
    const char* key;
    double max;
};

inline constexpr Tier tiers[] = {
    {"destitute", 24}, {"struggling", 39}, {"steady", 49}, {"prospering", 64}, {"thriving", 100}
};

const Tier& tierOf(double score);
double nextDraw(std::uint32_t& state);
double restingTarget(const Node& node, std::uint32_t day, double scale = 1);

class Simulation {
public:
    Simulation(World world, std::uint32_t seed);
    void reset(std::uint32_t seed);
    void tick(const Inputs& inputs = {});

    std::uint32_t day() const { return day_; }
    double value(const std::string& id) const { return scores_.at(index_.at(id)); }
    State snapshot() const;
    void restore(const State& state);

private:
    struct Link {
        std::size_t a, b;
        int sign;
        double forward, reverse;
    };

    void apply(const Pressure& pressure, std::size_t i);

    std::vector<Node> nodes_;
    std::unordered_map<std::string, std::size_t> index_;
    std::vector<Link> links_;
    double noise_;
    std::vector<double> anchors_, scores_, deltas_;
    std::uint32_t day_, rng_;
    std::unordered_map<std::string, std::uint32_t> narrativeDays_;
};

}  // namespace economies
