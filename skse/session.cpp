#include "session.hpp"
#include "world_json.hpp"

#include <algorithm>
#include <iomanip>
#include <numeric>
#include <stdexcept>

namespace skyrim {
using nlohmann::json;
namespace {
constexpr unsigned yearLength = 365;
constexpr unsigned maxDate = 10000 * yearLength;

std::uint32_t number(const json& field) {
    if (!field.is_number_unsigned() || field > UINT32_MAX)
        throw std::invalid_argument("Invalid unsigned integer");
    return field.get<std::uint32_t>();
}
}  // namespace

Session::Session(const json& model)
    : world_(economies::readWorld(model)), seed_(number(model.at("seed"))),
      revision_(number(model.at("modelRevision"))) {
    const auto& calendar = model.at("calendar");
    const auto& start = calendar.at("start");
    unsigned firstMonth = 12;
    for (const auto& month : calendar.at("months")) {
        if (month.at("name") == start.at("month")) firstMonth = static_cast<unsigned>(months_.size());
        auto days = number(month.at("days"));
        if (days < 28 || days > 31) throw std::invalid_argument("Invalid month");
        months_.push_back(days);
    }
    if (months_.size() != 12 || std::accumulate(months_.begin(), months_.end(), 0u) != yearLength)
        throw std::invalid_argument("Invalid Skyrim calendar");
    opening_ = serial({number(start.at("year")), firstMonth, number(start.at("date"))});
    for (const auto& node : world_.nodes)
        if (node.offsets.size() != yearLength) throw std::invalid_argument("Invalid profile for " + node.id);
    // Validate graph and tuning before registering any SKSE callbacks.
    create(opening_);
}

unsigned Session::serial(Date date) const {
    if (date.year >= 10000 || date.month >= months_.size() || !date.day || date.day > months_[date.month])
        throw std::invalid_argument("Invalid Skyrim date");
    return date.year * yearLength + std::accumulate(months_.begin(), months_.begin() + date.month, 0u)
           + date.day - 1;
}

economies::Simulation Session::create(unsigned origin) const {
    // Install mid-playthrough at day zero but keep the actual seasonal phase.
    auto world = world_;
    const auto phase = (origin + yearLength - opening_ % yearLength) % yearLength;
    for (auto& n : world.nodes)
        std::rotate(n.offsets.begin(), n.offsets.begin() + phase, n.offsets.end());
    return economies::Simulation(std::move(world), seed_);
}

void Session::revert() {
    active_ = false;
    simulation_.reset();
}

void Session::stage(const std::string& record) {
    if (active_ || simulation_) throw std::logic_error("Unexpected save record");
    const auto saved = json::parse(record);
    if (number(saved.at("modelRevision")) != revision_) throw std::invalid_argument("Model revision mismatch");
    const auto origin = number(saved.at("origin"));
    const auto day = number(saved.at("day"));
    if (origin >= maxDate || day >= maxDate - origin) throw std::invalid_argument("Invalid saved date");
    auto candidate = create(origin);
    economies::State state{day, number(saved.at("rngState")), saved.at("values"), {}};
    if (!saved.at("narrativeDays").is_object()) throw std::invalid_argument("Invalid narrative counters");
    for (const auto& [id, count] : saved.at("narrativeDays").items())
        state.narrativeDays.emplace(id, number(count));
    candidate.restore(state);
    origin_ = origin;
    simulation_ = std::move(candidate);
}

void Session::start(bool success) {
    if (!success) revert();
    active_ = success;
}

CoreSettings CoreSettings::fromMenu(const CoreMenu& menu) {
    const auto scale = [&](std::uint32_t id) { return menu.read(id, 200, 100) / 100.0; };
    return {scale(0x801), scale(0x802), scale(0x803), menu.read(0x804, 1, 1) != 0};
}

bool Session::observe(Date date, const CoreSettings& settings) {
    if (!active_) return false;
    const auto today = serial(date);
    if (!simulation_) {
        origin_ = today;
        simulation_ = create(origin_);
        return true;
    }
    const auto last = origin_ + simulation_->day();
    if (today <= last) return false;
    // Bound work per game-thread observation. The next sample drains any backlog.
    const auto days = std::min(today - last, yearLength);
    economies::Inputs inputs;
    inputs.seasonScale = settings.seasonScale;
    inputs.relaxScale = settings.relaxScale;
    inputs.noise = settings.noiseScale * world_.noise;
    for (unsigned i = 0; i < days; ++i) simulation_->tick(inputs);
    return true;
}

std::optional<double> Session::prosperity(const std::string& role) const {
    if (!active_ || !simulation_) return std::nullopt;
    if (std::none_of(world_.nodes.begin(), world_.nodes.end(),
                     [&](const auto& node) { return node.id == role; })) return std::nullopt;
    return simulation_->value(role);
}

std::optional<std::string> Session::save() const {
    if (!active_ || !simulation_) return std::nullopt;
    const auto state = simulation_->snapshot();
    return json{{"modelRevision", revision_}, {"origin", origin_}, {"day", state.day},
                {"rngState", state.rngState}, {"values", state.values},
                {"narrativeDays", state.narrativeDays}}.dump();
}

void Session::report(std::ostream& out) const {
    if (!active_ || !simulation_) return;
    out << "calendarDay,simulationDay,id,score,tier\n" << std::setprecision(17);
    for (const auto& n : world_.nodes) {
        const double score = simulation_->value(n.id);
        out << origin_ + simulation_->day() << ',' << simulation_->day() << ',' << n.id << ','
            << score << ',' << economies::tierOf(score).key << '\n';
    }
}

}  // namespace skyrim
