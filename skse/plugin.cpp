// Windows / SKSE boundary for Faction Economies Core.
#if !defined(_M_X64) && !defined(__x86_64__)
#error "The Skyrim runtime requires x86-64"
#endif
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shlobj.h>

#include "session.hpp"
#include "core_api.hpp"
#include <nlohmann/json.hpp>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <mutex>

using UInt32 = std::uint32_t;
using UInt64 = std::uint64_t;
#include <skse64/PluginAPI.h>
#include <skse64_common/skse_version.h>

// SKSE's gamethreads.h pulls in the entire game SDK. Keep its two-slot
// TaskDelegate interface here so that we only need the public plugin headers.
class TaskDelegate {
public:
    virtual void Run() = 0;
    virtual void Dispose() = 0;
};

namespace {
namespace fs = std::filesystem;
using Messaging = SKSEMessagingInterface;
using Serialization = SKSESerializationInterface;
constexpr UInt32 runtime = RUNTIME_VERSION_1_7_104;
constexpr UInt32 pluginId = 0x4645434F;  // FECO
constexpr UInt32 stateRecord = 0x53494D53;  // SIMS
constexpr UInt32 schema = 1;
constexpr UInt32 maxBytes = 256 * 1024;
static_assert(sizeof(void*) == 8 && sizeof(SKSEPluginVersionData) == 848);

std::optional<skyrim::Session> session;
std::mutex lock;
bool invalidRecord = false;
skyrim::CoreMenu menu;
bool reportEnabled = false;
SKSETaskInterface* tasks = nullptr;
Messaging* bus = nullptr;
PluginHandle handle = kPluginHandle_Invalid;
fs::path directory;
std::ofstream logFile;

void log(const char* message) {
    logFile << message << std::endl;
}

// Steam 1.7.104 relocations from SKSE 2.3.1 GameForms.cpp and GameData.cpp.
const skyrim::mcm::Global* lookupForm(UInt32 id) {
    static auto lookup = reinterpret_cast<skyrim::mcm::Lookup>(
        reinterpret_cast<std::uintptr_t>(GetModuleHandleW(nullptr)) + skyrim::mcm::lookupFormOffset);
    return lookup(id);
}

unsigned readGlobal(UInt32 id) {
    const auto* form = lookupForm(id);
    if (!form || form->type != 9 || form->id != id)
        throw std::runtime_error("Calendar form missing or not a global");
    const auto value = form->value;
    if (!std::isfinite(value) || value < 0 || value >= 10000 || value != std::floor(value))
        throw std::runtime_error("Invalid calendar global");
    return static_cast<unsigned>(value);
}

void observe(bool refresh = false) {
    if (!session->active()) return;
    // Skyrim.esm GameYear, GameMonth and GameDay. No assumptions about
    // elapsed real time, timescale, waits or fast travel.
    const auto settings = skyrim::CoreSettings::fromMenu(menu);
    const bool changed = session->observe({readGlobal(0x35), readGlobal(0x36), readGlobal(0x37)}, settings);
    if (settings.writeReport && (changed || refresh || !reportEnabled)) {
        std::ofstream report(directory / L"FactionEconomies.csv");
        session->report(report);
        if (!report) log("Could not write the prosperity report");
    }
    reportEnabled = settings.writeReport;
}

// SKSE callbacks must never unwind into the game.
template<class Action>
void guarded(Action action) noexcept {
    std::lock_guard<std::mutex> guard(lock);
    try {
        action();
    } catch (const std::exception& e) {
        log(e.what());
    } catch (...) {
        log("Unexpected error in SKSE callback");
    }
}

void CALLBACK onTimer(HWND, UINT, UINT_PTR, DWORD) noexcept {
    guarded([] { observe(); });
}

// Install a message timer on the game thread. No worker thread reads game
// objects and no task re-enqueues itself while SKSE drains its task queue.
class StartClock final : public TaskDelegate {
public:
    void Run() override {
        guarded([] {
            static const auto timer = SetTimer(nullptr, 0, 2000, onTimer);
            if (!timer) log("Failed to start the calendar timer");
            observe(true);  // A same-day load can still switch characters.
        });
    }
    void Dispose() override { delete this; }
};

void revert(Serialization*) {
    guarded([] {
        session->revert();
        invalidRecord = false;
    });
}

void save(Serialization* api) {
    guarded([&] {
        const auto record = session->save();
        if (record && (record->size() > maxBytes ||
            !api->WriteRecord(stateRecord, schema, record->data(), static_cast<UInt32>(record->size()))))
            log("Failed to write simulation record");
    });
}

void load(Serialization* api) {
    guarded([&] {
        UInt32 type, version, size;
        while (api->GetNextRecordInfo(&type, &version, &size)) {
            if (type != stateRecord) continue;
            invalidRecord = true;
            if (version != schema || size == 0 || size > maxBytes)
                throw std::runtime_error("Unsupported simulation record");
            std::string record(size, '\0');
            if (api->ReadRecordData(record.data(), size) != size)
                throw std::runtime_error("Truncated simulation record");
            session->stage(record);
            invalidRecord = false;
        }
    });
}

bool readProsperity(const char* role, double* score) noexcept try {
    if (!role || !score) return false;
    std::unique_lock<std::mutex> guard(lock, std::try_to_lock);
    if (!guard || !session) return false;
    const auto current = session->prosperity(role);
    if (!current) return false;
    *score = *current;
    return true;
} catch (...) {
    return false;
}

void message(Messaging::Message* msg) {
    // Dispatch outside the session lock. Consumers can query immediately.
    if (msg->type == Messaging::kMessage_PostPostLoad) {
        faction_economies::ApiV1 api{readProsperity};
        bus->Dispatch(handle, faction_economies::apiMessageV1, &api, sizeof(api), nullptr);
        return;
    }
    guarded([&] {
        switch (msg->type) {
        case Messaging::kMessage_DataLoaded: {
            const auto base = reinterpret_cast<std::uintptr_t>(GetModuleHandleW(nullptr));
            const auto* data = *reinterpret_cast<skyrim::DataHandler<>**>(base + 0x0219DED8);
            if (data && menu.bind(data->lightFiles, "FactionEconomiesCoreMCM.esp", lookupForm))
                log("Core MCM ready");
            break;
        }
        case Messaging::kMessage_PreLoadGame:
            session->revert();
            invalidRecord = false;
            break;
        case Messaging::kMessage_NewGame:
            session->revert();
            invalidRecord = false;
            session->start(true);
            tasks->AddTask(new StartClock);
            break;
        case Messaging::kMessage_PostLoadGame:
            // SKSE Hooks_SaveLoad.cpp passes the result itself as a pointer-sized value.
            session->start(msg->data != nullptr && !invalidRecord);
            if (session->active()) tasks->AddTask(new StartClock);
            else log("Load or record validation failed, simulation inactive");
            break;
        }
    });
}
}  // namespace

extern "C" {
__declspec(dllexport) SKSEPluginVersionData SKSEPlugin_Version = {
    SKSEPluginVersionData::kVersion, 1, "FactionEconomies", "Steven Gann", "",
    0, 0, {runtime, 0}, PACKED_SKSE_VERSION
};

__declspec(dllexport) bool SKSEPlugin_Load(const SKSEInterface* skse) noexcept try {
    if (!skse || skse->isEditor || skse->runtimeVersion != runtime || skse->skseVersion < PACKED_SKSE_VERSION)
        return false;
    wchar_t documents[MAX_PATH];
    if (FAILED(SHGetFolderPathW(nullptr, CSIDL_PERSONAL, nullptr, SHGFP_TYPE_CURRENT, documents))) return false;
    directory = fs::path(documents) / L"My Games/Skyrim Special Edition/SKSE";
    fs::create_directories(directory);
    logFile.open(directory / L"FactionEconomies.log");
    log("Loading FactionEconomies");
    wchar_t path[32768];
    const auto length = GetModuleFileNameW(nullptr, path, 32768);
    if (!length || length >= 32768) return false;
    std::ifstream model(fs::path(path).parent_path() / L"Data/SKSE/Plugins/FactionEconomies.json");
    if (!model) throw std::runtime_error("Missing FactionEconomies.json");
    session.emplace(nlohmann::json::parse(model));

    handle = skse->GetPluginHandle();
    bus = static_cast<Messaging*>(skse->QueryInterface(kInterface_Messaging));
    auto* records = static_cast<Serialization*>(skse->QueryInterface(kInterface_Serialization));
    tasks = static_cast<SKSETaskInterface*>(skse->QueryInterface(kInterface_Task));
    if (handle == kPluginHandle_Invalid || !bus || bus->interfaceVersion < Messaging::kInterfaceVersion ||
        !records || records->version < Serialization::kVersion ||
        !tasks || tasks->interfaceVersion < SKSETaskInterface::kInterfaceVersion ||
        !bus->RegisterListener(handle, "SKSE", message)) {
        log("Missing required SKSE interfaces or listener registration failed");
        return false;
    }
    records->SetUniqueID(handle, pluginId);
    records->SetRevertCallback(handle, revert);
    records->SetSaveCallback(handle, save);
    records->SetLoadCallback(handle, load);
    log("Ready for a new game or save load");
    return true;
} catch (const std::exception& e) {
    log(e.what());
    return false;
} catch (...) {
    return false;
}
}  // extern "C"
