#pragma once

#include "simulation.hpp"
#include "mcm.hpp"
#include <nlohmann/json_fwd.hpp>
#include <iosfwd>

namespace skyrim {

using CoreMenu = mcm::Menu<4>;

struct CoreSettings {
    double seasonScale = 1, relaxScale = 1, noiseScale = 1;
    bool writeReport = true;

    static CoreSettings fromMenu(const CoreMenu& menu);
};

struct Date {
    unsigned year, month, day;  // GameMonth is zero-based, GameDay is one-based.
};

// Called serially by the host. Loaded records stay dormant until PostLoadGame succeeds.
class Session {
public:
    explicit Session(const nlohmann::json& model);
    void revert();
    void stage(const std::string& record);
    void start(bool success);
    bool active() const { return active_; }
    bool observe(Date date, const CoreSettings& settings = {});  // True when there is a new snapshot to report.
    std::optional<double> prosperity(const std::string& role) const;
    std::optional<std::string> save() const;
    void report(std::ostream& out) const;

private:
    unsigned serial(Date date) const;
    economies::Simulation create(unsigned origin) const;

    economies::World world_;
    std::uint32_t seed_, revision_;
    std::vector<unsigned> months_;
    unsigned opening_ = 0, origin_ = 0;
    bool active_ = false;
    std::optional<economies::Simulation> simulation_;
};

}  // namespace skyrim
