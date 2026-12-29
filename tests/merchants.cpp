#include "addresses.hpp"
#include "session.hpp"
#include "stock.hpp"

#include <nlohmann/json.hpp>
#include <fstream>
#include <limits>
#include <sstream>
#include <stdexcept>
#include <vector>

namespace {
using namespace merchants;
using namespace merchants::game;
constexpr std::uint32_t belethor = 0x09CAF8;
Bindings bindings;
skyrim::Session* core = nullptr;

void check(bool ok, const char* message) {
    if (!ok) throw std::runtime_error(message);
}

bool lookup(const char* node, double* score) noexcept {
    const auto current = core->prosperity(node);
    if (!current) return false;
    *score = *current;
    return true;
}

void checkPolicy() {
    static double score;
    const auto policy = [](double value) {
        score = value;
        return stockFor("belethors", [](const char*, double* result) noexcept {
            *result = score;
            return true;
        });
    };
    check(policy(0)->level == 1 && policy(0)->gold(1000) == 100 && policy(1)->gold(1000) == 100,
          "minimum prosperity gives one tenth of normal gold");
    check(policy(25.5)->level == 26 && policy(25.5)->gold(1000) == 316, "round level only");
    check(policy(50)->gold(750) == 750 && policy(100)->gold(750) == 7500, "baseline and maximum");
    check(policy(25)->gold(1000) == 309 && policy(75)->gold(1000) == 3162, "exponential gold curve");
    for (int i = 2; i <= 100; ++i)
        check(policy(i)->goldFactor > policy(i - 1)->goldFactor, "gold increases with prosperity");
    check(policy(1)->gold(0) == 0 && policy(1)->gold(1) == 1 &&
          policy(100)->gold(40000) == 65535, "coin stack bounds");
    check(!policy(-1) && !policy(101) && !policy(std::numeric_limits<double>::quiet_NaN()),
          "invalid scores");
    for (auto data : {R"({"containers":[{"form":"09CAFG","node":"belethors"}]})",
                      R"({"containers":[{"form":"000001","node":"a"},{"form":"000001","node":"b"}]})"}) {
        std::istringstream bad(data);
        try {
            std::ostringstream log;
            Bindings{}.apply(bad, {{"skyrim.esm", 0}}, log);
            throw std::runtime_error("Accepted invalid chest configuration");
        } catch (const std::invalid_argument&) {}
    }
}

// Model the engine's two callbacks, including a nested list and an inventory
// initialized while another chest is still being filled.
void checkRoll(std::uint16_t expectedLevel, std::uint16_t expectedCoins, bool usePlayer) {
    Form gold{}, weapon{};
    gold.id = 0xF;
    Result items[3]{{&gold, 17, {}}};
    Results output{nullptr, items, 3, 0, 1};
    struct List {
        std::uint16_t expected;
        bool usePlayer;
        Form* gold;
        Form* weapon;
    } list{expectedLevel, usePlayer, &gold, &weapon};
    roll(&list, 9, 2, &output, 42, true,
         [](void* ptr, std::uint16_t level, std::int16_t count, Results* out, std::uint32_t flags, bool player) {
        const auto& current = *static_cast<List*>(ptr);
        check(level == current.expected && player == current.usePlayer, "effective level");
        check(count == 2 && flags == 42, "preserve list arguments");
        roll(ptr, 9, 1, out, flags, true,
             [](void* child, std::uint16_t lvl, std::int16_t, Results* results, std::uint32_t, bool pc) {
            const auto& nested = *static_cast<List*>(child);
            check(lvl == nested.expected && pc == nested.usePlayer, "nested level");
            results->items[results->size++] = {nested.gold, 1000, {}};
        });
        out->items[out->size++] = {current.weapon, 3, {}};
    });
    check(output.size == 3 && items[0].count == 17 && items[1].count == expectedCoins &&
          items[2].count == 3, "only newly generated gold scaled once");
}

void vanilla(Changes*) {
    checkRoll(9, 1000, true);
}

void checkInventory() {
    Form base{};
    base.id = belethor;
    Reference chest{};
    chest.base = &base;
    Changes changes{nullptr, &chest};
    initialize(&changes, vanilla, bindings, lookup);  // Non-container form
    base.type = 28;
    initialize(&changes, vanilla, bindings, nullptr);
    const auto summary = initialize(&changes, [](Changes*) {
        checkRoll(48, 910, false);
        Form other{};
        other.type = 28;
        Reference reference{};
        reference.base = &other;
        Changes nested{nullptr, &reference};
        initialize(&nested, vanilla, bindings, lookup);
        other.id = 0x09CAFD;
        initialize(&nested, [](Changes*) { checkRoll(55, 1259, false); }, bindings, lookup);
        checkRoll(48, 910, false);
    }, bindings, lookup);
    check(summary.rolls == 2 && summary.generated == 2000 && summary.adjusted == 1820,
          "report only outer inventory");
    auto options = bindings;
    std::ostringstream log;
    std::istringstream goldOnly(R"({"levelStock":false})");
    options.apply(goldOnly, {}, log);
    initialize(&changes, [](Changes*) { checkRoll(9, 910, true); }, options, lookup);
    std::istringstream stockOnly(R"({"levelStock":true,"scaleGold":false})");
    options.apply(stockOnly, {}, log);
    initialize(&changes, [](Changes*) { checkRoll(48, 1000, false); }, options, lookup);
    checkRoll(9, 1000, true);
}

void checkBindings(const std::filesystem::path& defaults) {
    namespace fs = std::filesystem;
    File skyrim{{}, "Skyrim.esm", {}, 0, 0, 0};
    File mod{{}, "MoreShops.esp", {}, 8, 0, 0};
    File light{{}, "TradingPost.esl", {}, 0xFE, 0, 0x12};
    const File* regular[]{&skyrim, &mod};
    const File* small[]{&light};

    Form base{};
    base.type = 28;
    base.id = 0x08001001;
    Reference shop{};
    shop.form.id = 0x08001002;
    shop.base = &base;
    Reference ordinary = shop;
    ordinary.form.id = 0x08001003;
    Faction vendor{}, other{};
    vendor.form.id = 0x08001004;
    vendor.flags = 1 << 14;
    vendor.merchantContainer = &shop;
    other.merchantContainer = &ordinary;
    const Faction* factions[]{&vendor, &other};
    DataHandler data{};
    data.files = {regular, 2, 0, 2};
    data.lightFiles = {small, 1, 0, 1};
    data.factions = {factions, 2, 0, 2};

    static Location interior{}, whiterun{};
    whiterun.form.id = 0x018A56;
    interior.form.id = 0xFE012ABC;
    interior.parent = &whiterun;
    const auto locate = [](const Reference*) -> const Location* { return &interior; };
    std::ostringstream log;
    const auto folder = fs::current_path() / "merchant-test-data";
    const auto patches = folder / "FactionEconomiesMerchants";
    fs::create_directories(folder);
    fs::copy_file(defaults, folder / defaults.filename(), fs::copy_options::overwrite_existing);
    bindings = loadBindings(folder, data, locate, log);
    check(bindings.vendors.size() == 1 && !bindings.resolve(ordinary), "never infer ordinary storage");
    check(*bindings.resolve(shop) == "whiterun", "new vendor inherits parent settlement");
    interior.parent = &interior;
    check(!bindings.resolve(shop), "cyclic location hierarchy");
    interior.parent = &whiterun;

    fs::create_directories(patches);
    std::ofstream(patches / "20-shop.json") << R"({
        "references": [{"plugin":"MoreShops.esp","form":"001002","node":"warmaidens"}],
        "containers": [{"plugin":"Absent.esm","form":"09CAF8","node":"college"}]
    })";
    std::ofstream(patches / "10-region.json") << R"({
        "locations": [{"plugin":"TradingPost.esl","form":"ABC","node":"whiterun_market"}],
        "factions": [{"plugin":"moreshops.ESP","form":"1004","node":"college"}],
        "references": [{"plugin":"MoreShops.esp","form":"1002","node":"belethors"}]
    })";
    std::ofstream(patches / "30-broken.json") << R"({
        "autoDetect": false,
        "containers": [{"plugin":"TradingPost.esl","form":"1ABC","node":"college"}]
    })";
    auto patched = loadBindings(folder, data, locate, log);
    check(*patched.resolve(shop) == "warmaidens" && patched.containers.at(belethor) == "belethors",
          "reference wins, last patch wins, missing plugin skipped");
    check(patched.autoDetect && log.str().find("Skipping 30-broken.json") != std::string::npos,
          "bad light ID rejects only its own file");
    mod.index = 9;
    light.lightIndex = 0x456;
    const auto reordered = loadBindings(folder, data, locate, log);
    check(reordered.references.at(0x09001002) == "warmaidens" &&
          reordered.locations.at(0xFE456ABC) == "whiterun_market" &&
          !reordered.references.count(0x08001002), "load order changes between launches");
    fs::remove(patches / "20-shop.json");
    fs::remove(patches / "10-region.json");
    fs::remove(patches / "30-broken.json");
    fs::remove(folder / defaults.filename());
    fs::remove(patches);
    fs::remove(folder);

    patched.references.clear();
    patched.indexVendors(data.factions);
    check(*patched.resolve(shop) == "college", "vendor faction can bind a custom chest");
    patched.references.clear();
    check(*patched.resolve(shop) == "whiterun_market", "nearest light plugin location wins");
    patched.autoDetect = false;
    check(!patched.resolve(shop), "configurable automatic matching");
    patched.autoDetect = true;
    std::istringstream exclude(R"({"references":[{"plugin":"MoreShops.esp","form":"1002","node":null}]})");
    patched.apply(exclude, {{"moreshops.esp", 0x08000000}}, log);
    check(patched.resolve(shop)->empty() && !stockFor(*patched.resolve(shop), lookup),
          "explicit exclusion prevents fallback");
}

void checkLibrary() {
    std::vector<std::uint32_t> words(24 + 400270);
    words[0] = 5;
    words[1] = 1;
    words[2] = 7;
    words[3] = 104;
    words[21] = 8;
    words[23] = 400270;
    words[24 + 19812] = 123;
    words[24 + 400269] = 321;
    words[24 + 16129] = 4321;
    words[24 + 14751] = 1234;
    const auto read = [&] {
        std::istringstream input(std::string(reinterpret_cast<const char*>(words.data()), words.size() * 4));
        return readAddresses(input);
    };
    const auto addresses = read();
    check(addresses.initLeveledItems == 4321 && addresses.calculateCurrentFormList == 1234 &&
          addresses.dataHandler == 321 && addresses.getCurrentLocation == 123, "V5 IDs");
    const auto rejected = [&] {
        try { read(); } catch (const std::runtime_error&) { return true; }
        return false;
    };
    words[3] = 103;
    check(rejected(), "wrong runtime");
    words[3] = 104;
    words[24 + 14751] = 0;
    check(rejected(), "missing function");
    words[24 + 14751] = 1234;
    words.pop_back();
    check(rejected(), "truncated address library");
}
}  // namespace

int main(int argc, char** argv) {
    check(argc == 3, "Expected model and merchant config");
    std::ifstream model(argv[1]);
    checkBindings(argv[2]);
    check(bindings.containers.size() >= 116 && bindings.containers.at(belethor) == "belethors" &&
          bindings.containers.at(0x09CD45) == "whiterun" && bindings.containers.at(0x07434B) == "khajiit_caravans",
          "business, settlement and faction mappings");
    checkPolicy();
    checkLibrary();

    skyrim::Session session(nlohmann::json::parse(model));
    core = &session;
    const auto stock = [] { return stockFor("belethors", lookup); };
    session.start(true);
    check(!stock(), "no calendar observation");
    session.observe({201, 7, 17});
    check(!session.prosperity("missing"), "unknown role");
    for (const auto* table : {&bindings.containers, &bindings.locations})
        for (const auto& entry : *table)
            check(stockFor(entry.second, lookup).has_value(), entry.second.c_str());
    checkInventory();
    const auto initial = stock().value();
    session.observe({201, 8, 17});
    const auto saved = session.save().value();
    const auto later = stock().value();
    check(later.goldFactor != initial.goldFactor, "new restock reads updated prosperity");
    session.revert();
    check(!stock(), "reverted game");
    session.stage(saved);
    check(!stock(), "staged record");
    session.start(false);
    check(!stock(), "failed load");
    session.stage(saved);
    session.start(true);
    check(stock()->goldFactor == later.goldFactor, "restored score");
}
