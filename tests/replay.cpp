// Read the format-1 export independently of the browser bindings.
#include "world_json.hpp"

#include <algorithm>
#include <cmath>
#include <fstream>
#include <iostream>
#include <stdexcept>

using namespace economies;
using nlohmann::json;

std::vector<Narrative> readStories(const json& bundle) {
    std::vector<Narrative> stories;
    for (const auto& n : bundle.at("narratives")) {
        Narrative story{n.at("id"), {}, n.value("noisePerDay", 0.0)};
        for (const auto& p : n.at("effects")) {
            const auto mode = p.at("mode");
            if (mode != "cap" && mode != "floor") throw std::runtime_error("Invalid mode");
            story.effects.push_back({p.value("node", ""), mode == "cap" ? Mode::cap : Mode::floor,
                                     p.at("resting"), p.at("rate"), p.value("kinds", std::vector<std::string>{})});
        }
        stories.push_back(story);
    }
    return stories;
}

Inputs scheduled(const json& scenario, const std::vector<Narrative>& stories, std::uint32_t day) {
    Inputs inputs;
    for (const auto& event : scenario.at("events")) {
        if (event.at("day") == day) inputs.events.push_back({event.at("node"), event.at("delta")});
    }
    const auto& windows = scenario.at("windows");
    for (const auto& story : stories) {
        if (std::any_of(windows.begin(), windows.end(), [&](const auto& w) {
            return w.at("id") == story.id && w.at("from") <= day && day <= w.at("through");
        })) inputs.narratives.push_back(story);
    }
    return inputs;
}

void compare(const std::string& name, const State& actual, const State& expected) {
    const auto where = name + " day " + std::to_string(expected.day);
    if (actual.day != expected.day || actual.rngState != expected.rngState ||
        actual.narrativeDays != expected.narrativeDays || actual.values.size() != expected.values.size())
        throw std::runtime_error(where + " state mismatch");
    for (const auto& [id, value] : expected.values) {
        if (!(std::abs(actual.values.at(id) - value) <= 1e-9))
            throw std::runtime_error(where + " score mismatch at " + id);
    }
}

int main(int argc, char** argv) try {
    if (argc != 2) throw std::runtime_error("Expected a reference JSON path");
    std::ifstream file(argv[1]);
    const auto bundle = json::parse(file);
    const auto world = readWorld(bundle);
    const auto stories = readStories(bundle);
    for (const auto& scenario : bundle.at("scenarios")) {
        const std::string name = scenario.at("id");
        Simulation run(world, bundle.at("seed")), resumed(world, bundle.at("seed"));
        for (const auto& checkpoint : scenario.at("checkpoints")) {
            const auto& state = checkpoint.at("state");
            State expected{state.at("day"), checkpoint.at("rngState"), state.at("values"), state.at("narrativeDays")};
            while (run.day() < expected.day) {
                const auto inputs = scheduled(scenario, stories, run.day() + 1);
                run.tick(inputs);
                resumed.tick(inputs);
            }
            compare(name, run.snapshot(), expected);
            compare(name + " resumed", resumed.snapshot(), expected);
            resumed.restore(expected);
        }
        std::cout << name << " matched through day " << run.day() << " including checkpoint restores\n";
    }
} catch (const std::exception& e) {
    std::cerr << e.what() << '\n';
    return 1;
}
