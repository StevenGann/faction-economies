#include "session.hpp"
#include "stock.hpp"
#include "world_json.hpp"

#include <fstream>
#include <limits>
#include <stdexcept>

namespace {
using skyrim::mcm::Global;
Global globals[2][4]{};

const Global* lookup(std::uint32_t id) {
    for (auto& plugin : globals)
        for (auto& global : plugin)
            if (global.id == id) return &global;
    return nullptr;
}

void check(bool ok, const char* message) {
    if (!ok) throw std::runtime_error(message);
}
}  // namespace

int main(int argc, char** argv) {
    check(argc == 2, "Expected Skyrim model");
    skyrim::CoreMenu core;
    merchants::MerchantMenu merchantsMenu;
    merchants::Options defaults;
    defaults.scaleGold = false;  // JSON patch
    check(skyrim::CoreSettings::fromMenu(core).seasonScale == 1 &&
          !defaults.withMenu(merchantsMenu).scaleGold, "missing menus preserve defaults");

    skyrim::File sim{{}, "FactionEconomiesCoreMCM.esp", {}, 0xFE, 0, 10};
    skyrim::File shops{{}, "FactionEconomiesMerchantsMCM.esp", {}, 0xFE, 0, 55};
    const skyrim::File* files[]{&shops, &sim};
    const skyrim::Array<skyrim::File> loaded{files, 2, 0, 2};
    for (unsigned i = 0; i < 4; ++i) {
        globals[0][i].id = 0xFE00A801 + i;
        globals[1][i].id = 0xFE037801 + i;
        globals[0][i].type = globals[1][i].type = 9;
        globals[0][i].value = i == 3 ? 1 : 100;
        globals[1][i].value = i == 3 ? 1 : 0;
    }
    check(core.bind(loaded, sim.name, lookup) && merchantsMenu.bind(loaded, shops.name, lookup),
          "resolve each light plugin independently");
    check(!defaults.withMenu(merchantsMenu).scaleGold, "Config respects JSON overrides");
    globals[1][0].value = 1;
    globals[1][1].value = 2;
    globals[1][2].value = 2;
    globals[1][3].value = 0;
    auto options = defaults.withMenu(merchantsMenu);
    check(options.scaleGold && !options.levelStock && !options.autoDetect && !options.logRestocks,
          "per-save merchant overrides");
    check(skyrim::CoreSettings::fromMenu(core).writeReport, "merchant settings isolated");

    globals[0][0].value = 50;
    globals[0][1].value = 150;
    globals[0][2].value = 0;
    globals[0][3].value = 0;
    const auto settings = skyrim::CoreSettings::fromMenu(core);
    check(settings.seasonScale == 0.5 && settings.relaxScale == 1.5 && settings.noiseScale == 0 &&
          !settings.writeReport, "live simulation settings");
    std::ifstream file(argv[1]);
    const auto model = nlohmann::json::parse(file);
    skyrim::Session session(model);
    session.start(true);
    session.observe({201, 7, 17});
    session.observe({201, 7, 19}, settings);
    economies::Simulation reference(economies::readWorld(model), model.at("seed"));
    economies::Inputs input;
    input.seasonScale = 0.5;
    input.relaxScale = 1.5;
    input.noise = 0;
    reference.tick(input);
    reference.tick(input);
    check(nlohmann::json::parse(session.save().value())["values"] == nlohmann::json(reference.snapshot().values),
          "menu tuning applies to every crossed day, even with CSV off");

    globals[0][0].value = std::numeric_limits<float>::quiet_NaN();
    globals[0][1].value = 201;
    globals[1][0].value = 1.5f;
    const auto fallback = skyrim::CoreSettings::fromMenu(core);
    check(fallback.seasonScale == 1 && fallback.relaxScale == 1 && !defaults.withMenu(merchantsMenu).scaleGold,
          "invalid globals fall back to defaults");
    globals[1][3].type = 28;
    check(!merchantsMenu.bind(loaded, shops.name, lookup) && !merchantsMenu.available() &&
          defaults.withMenu(merchantsMenu).levelStock, "partial or wrong records rejected");
    check(!core.bind({}, sim.name, lookup) && skyrim::CoreSettings::fromMenu(core).writeReport,
          "omitted plugin clears bindings");
}
