#include "session.hpp"
#include "world_json.hpp"

#include <cmath>
#include <fstream>
#include <sstream>
#include <stdexcept>

using nlohmann::json;
using skyrim::Session;

void check(bool ok, const char* message) {
    if (!ok) throw std::runtime_error(message);
}

int main(int argc, char** argv) {
    check(argc == 2, "Expected generated Skyrim model");
    std::ifstream file(argv[1]);
    const auto model = json::parse(file);
    Session session(model);
    constexpr skyrim::Date start{201, 7, 17}, winter{201, 10, 1}, nextYear{202, 7, 17};
    check(!session.observe(start), "main menu");
    session.start(true);
    check(session.observe(start) && !session.observe(start), "new game and repeated date");
    check(session.observe({201, 7, 18}), "day one");
    const auto dayOne = json::parse(session.save().value());
    check(std::abs(dayOne["values"]["markarth"].get<double>() - 48.178035305458174) < 1e-9,
          "browser day one");
    check(session.observe({201, 9, 31}), "skip to day 75");
    const auto autumn = session.save().value();
    check(session.observe(winter) && session.observe(nextYear), "winter and new year");
    const auto year = session.save().value();
    check(json::parse(year)["day"] == 365 && json::parse(year)["rngState"] == 4178388347u,
          "one tick per crossed day");
    session.revert();
    session.stage(autumn);
    check(!session.observe(winter) && !session.save(), "staged record is dormant");
    session.start(true);
    check(!session.observe(start) && session.observe(nextYear) && session.save() == year, "load and replay");
    session.revert();
    session.stage(year);
    session.start(false);
    check(!session.observe(nextYear) && !session.save(), "failed load discarded");
    session.start(true);
    session.observe({201, 9, 31});
    session.observe(winter);
    auto reference = economies::Simulation(economies::readWorld(model), model.at("seed"));
    auto fresh = reference.snapshot();
    fresh.day = 75;
    reference.restore(fresh);
    reference.tick();
    const auto midGame = json::parse(session.save().value());
    check(midGame["day"] == 1 && midGame["values"] == json(reference.snapshot().values),
          "mid-game install starts fresh at the correct seasonal phase");
    std::ostringstream report;
    session.report(report);
    check(report.str().find(",1,markarth,") != std::string::npos, "diagnostics");
    session.revert();
    auto corrupt = dayOne;
    corrupt["values"]["markarth"] = -1;
    try {
        session.stage(corrupt.dump());
        throw std::runtime_error("Corrupt score accepted");
    } catch (const std::invalid_argument&) {}
    session.stage(autumn);
    session.start(true);
    check(session.save() == autumn, "invalid record never replaces a valid save");
    check(session.observe({205, 9, 31}) && json::parse(session.save().value())["day"] == 440,
          "limit large jumps to one year per observation");
}
