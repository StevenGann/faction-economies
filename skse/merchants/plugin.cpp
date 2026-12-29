#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shlobj.h>
#include <MinHook.h>

#include "addresses.hpp"
#include "stock.hpp"

#include <filesystem>
#include <fstream>
#include <mutex>

using UInt32 = std::uint32_t;
using UInt64 = std::uint64_t;
#include <skse64/PluginAPI.h>
#include <skse64_common/skse_version.h>

namespace {
namespace fs = std::filesystem;
using Messaging = SKSEMessagingInterface;
using namespace merchants;
constexpr UInt32 runtime = RUNTIME_VERSION_1_7_104;

std::ofstream logFile;
std::mutex logLock;
Messaging* bus = nullptr;
PluginHandle handle = kPluginHandle_Invalid;
faction_economies::ReadProsperity readProsperity = nullptr;
Bindings bindings;
MerchantMenu menu;
game::Init vanillaInit = nullptr;
game::Roll vanillaRoll = nullptr;

void initChest(game::Changes* changes) {
    const auto* owner = changes ? changes->owner : nullptr;
    const auto id = owner ? owner->form.id : 0;
    const auto options = bindings.withMenu(menu);
    const auto result = game::initialize(changes, vanillaInit, bindings, readProsperity, options);
    if (!options.logRestocks || (!options.levelStock && !options.scaleGold)) return;
    if (!result.node && !bindings.vendors.count(id)) return;
    std::lock_guard<std::mutex> guard(logLock);
    logFile << "Vendor " << std::hex << id << std::dec;
    if (!result.node) logFile << " unmapped";
    else if (result.node->empty()) logFile << " excluded";
    else if (!result.stock) logFile << " unavailable node=" << *result.node;
    else {
        logFile << " node=" << *result.node << " level=";
        if (options.levelStock) logFile << result.stock->level;
        else logFile << "vanilla";
        logFile << " rolls=" << result.rolls << " gold=" << result.generated << "->" << result.adjusted;
    }
    logFile << std::endl;
}

void rollStock(void* list, std::uint16_t level, std::int16_t count, game::Results* output,
               std::uint32_t flags, bool usePlayerLevel) {
    game::roll(list, level, count, output, flags, usePlayerLevel, vanillaRoll);
}

void* gameAddress(UInt32 offset, bool code = true) {
    const auto module = GetModuleHandleW(nullptr);
    auto* address = reinterpret_cast<void*>(reinterpret_cast<std::uintptr_t>(module) + offset);
    MEMORY_BASIC_INFORMATION page{};
    if (!module || !VirtualQuery(address, &page, sizeof(page)) || page.AllocationBase != module ||
        page.State != MEM_COMMIT || (page.Protect & (PAGE_GUARD | PAGE_NOACCESS)) ||
        (code && !(page.Protect & (PAGE_EXECUTE_READ | PAGE_EXECUTE_READWRITE | PAGE_EXECUTE_WRITECOPY))))
        throw std::runtime_error("Invalid Skyrim address");
    return address;
}

void install() {
    if (!readProsperity) throw std::runtime_error("Missing Faction Economies Core API v1");
    wchar_t path[32768];
    const auto length = GetModuleFileNameW(nullptr, path, 32768);
    if (!length || length >= 32768) throw std::runtime_error("No game path");
    const auto plugins = fs::path(path).parent_path() / L"Data/SKSE/Plugins";
    std::ifstream library(plugins / L"versionlib-1-7-104-0.bin", std::ios::binary);
    const auto addresses = readAddresses(library);
    const auto* data = *static_cast<game::DataHandler**>(gameAddress(addresses.dataHandler, false));
    if (!data) throw std::runtime_error("Missing Skyrim data handler");
    auto location = reinterpret_cast<game::GetLocation>(gameAddress(addresses.getCurrentLocation));
    bindings = loadBindings(plugins, *data, location, logFile);
    auto lookup = reinterpret_cast<skyrim::mcm::Lookup>(gameAddress(skyrim::mcm::lookupFormOffset));
    if (menu.bind(data->lightFiles, "FactionEconomiesMerchantsMCM.esp", lookup))
        logFile << "Merchants MCM ready" << std::endl;
    if (!menu.available() && !bindings.levelStock && !bindings.scaleGold) {
        logFile << "Both merchant effects disabled" << std::endl;
        return;
    }
    auto* init = gameAddress(addresses.initLeveledItems);
    auto* roll = gameAddress(addresses.calculateCurrentFormList);

    if (MH_Initialize() != MH_OK) throw std::runtime_error("Cannot initialize merchant hooks");
    // Enable the roll handler first. Without a scoped inventory initialization
    // it forwards every call untouched, including calls from unrelated mods.
    if (MH_CreateHook(roll, reinterpret_cast<void*>(rollStock), reinterpret_cast<void**>(&vanillaRoll)) != MH_OK ||
        MH_CreateHook(init, reinterpret_cast<void*>(initChest), reinterpret_cast<void**>(&vanillaInit)) != MH_OK ||
        MH_EnableHook(roll) != MH_OK || MH_EnableHook(init) != MH_OK) {
        MH_Uninitialize();
        throw std::runtime_error("Cannot install merchant hooks");
    }
    std::lock_guard<std::mutex> guard(logLock);
    logFile << "Enabled merchant restocks" << std::endl;
}

void receiveCore(Messaging::Message* msg) {
    if (msg->type == faction_economies::apiMessageV1 && msg->data &&
        msg->dataLen == sizeof(faction_economies::ApiV1))
        readProsperity = static_cast<const faction_economies::ApiV1*>(msg->data)->readProsperity;
}

void message(Messaging::Message* msg) noexcept try {
    if (msg->type == Messaging::kMessage_PostLoad) {
        if (!bus->RegisterListener(handle, "FactionEconomies", receiveCore))
            logFile << "Core is unavailable" << std::endl;
    } else if (msg->type == Messaging::kMessage_DataLoaded) {
        static std::once_flag setup;
        std::call_once(setup, install);
    }
} catch (const std::exception& error) {
    logFile << "Merchants disabled: " << error.what() << std::endl;
} catch (...) {
    logFile << "Merchants disabled: unexpected initialization error" << std::endl;
}
}  // namespace

extern "C" {
__declspec(dllexport) SKSEPluginVersionData SKSEPlugin_Version = {
    SKSEPluginVersionData::kVersion, 1, "FactionEconomiesMerchants", "Steven Gann", "",
    SKSEPluginVersionData::kVersionIndependentEx_AddressLibraryV5, 0, {runtime, 0}, PACKED_SKSE_VERSION
};

__declspec(dllexport) bool SKSEPlugin_Load(const SKSEInterface* skse) noexcept try {
    if (!skse || skse->isEditor || skse->runtimeVersion != runtime || skse->skseVersion < PACKED_SKSE_VERSION)
        return false;
    wchar_t documents[MAX_PATH];
    if (FAILED(SHGetFolderPathW(nullptr, CSIDL_PERSONAL, nullptr, SHGFP_TYPE_CURRENT, documents))) return false;
    const auto directory = fs::path(documents) / L"My Games/Skyrim Special Edition/SKSE";
    fs::create_directories(directory);
    logFile.open(directory / L"FactionEconomiesMerchants.log");

    handle = skse->GetPluginHandle();
    bus = static_cast<Messaging*>(skse->QueryInterface(kInterface_Messaging));
    return handle != kPluginHandle_Invalid && bus && bus->interfaceVersion >= Messaging::kInterfaceVersion &&
           bus->RegisterListener(handle, "SKSE", message);
} catch (...) {
    return false;
}
}  // extern "C"
