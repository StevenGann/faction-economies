#include "simulation.hpp"

#include <iostream>
#include <stdexcept>
#include <utility>

using namespace economies;

void check(bool condition, const char* message) {
    if (!condition) throw std::runtime_error(message);
}

template<class Action>
void rejects(Action action) {
    try {
        action();
    } catch (const std::invalid_argument&) {
        return;
    }
    throw std::runtime_error("Expected invalid input to be rejected");
}

int main() {
    std::uint32_t seed = 20261228;
    for (auto word : {2689133266u, 1737380206u, 631434864u, 1699680184u, 1949613911u})
        check(nextDraw(seed) * 4294967296.0 == word, "Mulberry32 word");

    // An unrelated two-day cycle and arbitrary role names exercise the library alone.
    World world;
    world.nodes = {{"a", "port", 80, 80, false, {0, -10}}, {"b", "ship", 30, 30},
                   {"c", "source", 60, 60, true}};
    world.edges = {{"a", "b", 1, 0.2, 0.05}, {"b", "c", -1, 0.1}};
    world.relaxByKind["port"] = 0.5;
    Simulation sim(world, 7);
    sim.tick();
    check(sim.value("a") == 72.75 && sim.value("b") == 36 && sim.value("c") == 60,
          "destination day, asymmetric trade, shared snapshot, pinned predation");
    auto saved = sim.snapshot();
    check(saved.rngState == 7u + 2u * 0x6d2b79f5u, "draw count at zero noise");
    sim.reset(7);
    Inputs inputs;
    inputs.events = {{"a", -100}, {"c", -20}};
    inputs.pressures = {{"a", Mode::floor, 40, 0.5}};
    inputs.narratives = {{"story", {{"", Mode::cap, 0, 0.5, {"port", "source"}}}, 1}};
    inputs.relax = 0;
    inputs.relaxScale = 2;
    sim.tick(inputs);
    check(sim.value("a") == 6.25 && sim.value("c") == 60,
          "event, floor, kind cap, explicit zero anchor");
    sim.tick();
    auto paused = sim.snapshot();
    check(paused.narrativeDays.at("story") == 1, "inactive story clock");
    sim.tick(inputs);
    Simulation resumed(world, 0);
    resumed.restore(paused);
    resumed.tick(inputs);
    check(resumed.snapshot().values == sim.snapshot().values &&
          resumed.snapshot().narrativeDays.at("story") == 2, "resume noise ramp");
    std::swap(world.nodes[0], world.nodes[1]);
    Simulation reordered(world, 0);
    reordered.restore(saved);
    check(reordered.value("b") == 36, "restore by ID");
    saved.values["b"] = 101;
    rejects([&] { reordered.restore(saved); });
    check(reordered.value("b") == 36, "failed restore leaves state intact");
    world.edges.front().a = "missing";
    rejects([&] { Simulation invalid(world, 0); });
    world.nodes.push_back(world.nodes.front());
    world.edges.clear();
    rejects([&] { Simulation invalid(world, 0); });
    std::cout << "Native simulation checks passed\n";
}
