// The JS boundary owns no simulation rules. Copy world data once, then only
// exchange today's inputs and plain snapshots that the UI can keep for history.
#include "simulation.hpp"

#include <emscripten/bind.h>
#include <stdexcept>
#include <utility>

namespace {
using namespace economies;
using emscripten::val;

template<class T>
T read(const val& value, T fallback) {
    return value.isUndefined() ? fallback : value.as<T>();
}

Node nodeFrom(const val& n) {
    Node node{n["id"].as<std::string>(), n["kind"].as<std::string>(),
              n["prosperity"].as<double>(), n["resting"].as<double>(), read(n["pinned"], false)};
    if (!n["seasonality"].isUndefined())
        node.offsets = emscripten::convertJSArrayToNumberVector<double>(n["seasonality"]["offsets"]);
    return node;
}

World worldFrom(const val& obj) {
    World world;
    world.noise = obj["noise"].as<double>();
    world.relax = obj["relax"].as<double>();
    for (auto n : obj["nodes"]) world.nodes.push_back(nodeFrom(n));
    if (!obj["relaxByKind"].isUndefined()) {
        const auto rates = obj["relaxByKind"];
        for (const auto& node : world.nodes) {
            if (!rates[node.kind].isUndefined()) world.relaxByKind[node.kind] = rates[node.kind].as<double>();
        }
    }
    for (auto e : obj["edges"]) {
        Edge edge{e["a"].as<std::string>(), e["b"].as<std::string>(), e["sign"].as<int>(),
                  e["strength"].as<double>()};
        if (!e["reverseStrength"].isUndefined()) edge.reverseStrength = e["reverseStrength"].as<double>();
        world.edges.push_back(std::move(edge));
    }
    return world;
}

std::vector<Pressure> pressuresFrom(const val& list) {
    std::vector<Pressure> result;
    if (list.isUndefined()) return result;
    for (auto p : list) {
        const auto mode = p["mode"].as<std::string>();
        if (mode != "cap" && mode != "floor") throw std::invalid_argument("Unknown pressure mode");
        Pressure pressure{read(p["node"], std::string{}), mode == "cap" ? Mode::cap : Mode::floor,
                          p["resting"].as<double>(), p["rate"].as<double>()};
        if (!p["kinds"].isUndefined()) pressure.kinds = emscripten::vecFromJSArray<std::string>(p["kinds"]);
        result.push_back(std::move(pressure));
    }
    return result;
}

Inputs inputsFrom(const val& obj) {
    Inputs inputs;
    if (!obj["noise"].isUndefined()) inputs.noise = obj["noise"].as<double>();
    if (!obj["relax"].isUndefined()) inputs.relax = obj["relax"].as<double>();
    inputs.relaxScale = read(obj["relaxScale"], 1.0);
    inputs.seasonScale = read(obj["seasonScale"], 1.0);
    if (!obj["events"].isUndefined()) {
        for (auto e : obj["events"])
            inputs.events.push_back({e["node"].as<std::string>(), e["delta"].as<double>()});
    }
    inputs.pressures = pressuresFrom(obj["pressures"]);
    if (!obj["narratives"].isUndefined()) {
        for (auto n : obj["narratives"])
            inputs.narratives.push_back({n["id"].as<std::string>(), pressuresFrom(n["effects"]),
                                         read(n["noisePerDay"], 0.0)});
    }
    return inputs;
}

template<class T>
void copyRecord(const val& obj, std::unordered_map<std::string, T>& dest) {
    for (auto key : val::global("Object").call<val>("keys", obj))
        dest.emplace(key.as<std::string>(), obj[key].as<T>());
}

class Session {
    Simulation sim;
public:
    Session(val world, std::uint32_t seed) : sim(worldFrom(world), seed) {}

    val snapshot() const {
        const auto state = sim.snapshot();
        auto obj = val::object();
        auto values = val::object(), days = val::object();
        for (const auto& [id, score] : state.values) values.set(id, score);
        for (const auto& [id, count] : state.narrativeDays) days.set(id, count);
        obj.set("day", state.day);
        obj.set("rngState", state.rngState);
        obj.set("values", values);
        obj.set("narrativeDays", days);
        return obj;
    }

    void restore(val obj) {
        State state{obj["day"].as<std::uint32_t>(), obj["rngState"].as<std::uint32_t>(), {}, {}};
        copyRecord(obj["values"], state.values);
        copyRecord(obj["narrativeDays"], state.narrativeDays);
        sim.restore(state);
    }

    val tick(val options) {
        sim.tick(inputsFrom(options));
        return snapshot();
    }

    val reset(std::uint32_t seed) {
        sim.reset(seed);
        return snapshot();
    }
};

val tierList() {
    auto list = val::array();
    for (const auto& tier : tiers) {
        auto entry = val::object();
        entry.set("key", std::string(tier.key));
        entry.set("label", std::string(tier.key));
        entry.set("max", tier.max);
        list.call<void>("push", entry);
    }
    return list;
}

}  // namespace

EMSCRIPTEN_BINDINGS(economies) {
    emscripten::class_<Session>("Simulation")
        .constructor<val, std::uint32_t>()
        .function("snapshot", &Session::snapshot)
        .function("restore", &Session::restore)
        .function("tick", &Session::tick)
        .function("reset", &Session::reset);
    emscripten::function("tiers", &tierList);
    emscripten::function("tierIndex", +[](double value) { return int(&tierOf(value) - tiers); });
    emscripten::function("restingTarget", +[](val node, std::uint32_t day, double scale) {
        return restingTarget(nodeFrom(node), day, scale);
    });
}
