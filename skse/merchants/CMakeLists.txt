add_library(merchant_stock STATIC stock.cpp bindings.cpp)
target_compile_features(merchant_stock PUBLIC cxx_std_17)
target_include_directories(merchant_stock PUBLIC "${CMAKE_CURRENT_SOURCE_DIR}" "${CMAKE_CURRENT_SOURCE_DIR}/..")
target_link_libraries(merchant_stock PRIVATE nlohmann_json::nlohmann_json)

if(BUILD_TESTING)
    add_executable(merchants_test ../../tests/merchants.cpp)
    target_link_libraries(merchants_test PRIVATE merchant_stock skyrim_session)
    add_test(NAME merchant_restock COMMAND merchants_test "${model}"
        "${CMAKE_CURRENT_SOURCE_DIR}/FactionEconomiesMerchants.json")
    add_executable(mcm_test ../../tests/mcm.cpp)
    target_link_libraries(mcm_test PRIVATE merchant_stock skyrim_session)
    add_test(NAME mcm_settings COMMAND mcm_test "${model}")
endif()

if(WIN32)
    enable_language(C)
    FetchContent_Declare(minhook
        URL https://codeload.github.com/TsudaKageyu/minhook/tar.gz/refs/tags/v1.3.4
        URL_HASH SHA256=1aebeae4ca898330c507860acc2fca2eb335fe446a3a2b8444c3bf8b2660a14e
        SOURCE_SUBDIR no_install)
    FetchContent_MakeAvailable(minhook)
    add_subdirectory("${minhook_SOURCE_DIR}" "${minhook_BINARY_DIR}" EXCLUDE_FROM_ALL)
    add_library(FactionEconomiesMerchants MODULE plugin.cpp)
    target_include_directories(FactionEconomiesMerchants PRIVATE "${skse64_SOURCE_DIR}")
    target_link_libraries(FactionEconomiesMerchants PRIVATE merchant_stock minhook shell32)
    set_target_properties(FactionEconomiesMerchants PROPERTIES PREFIX "")
    if(MINGW)
        target_link_options(FactionEconomiesMerchants PRIVATE -static)
    endif()
    install(TARGETS FactionEconomiesMerchants DESTINATION Merchants/SKSE/Plugins)
    install(FILES FactionEconomiesMerchants.json DESTINATION Merchants/SKSE/Plugins)
    install(FILES "${minhook_SOURCE_DIR}/LICENSE.txt" DESTINATION . RENAME MinHook-LICENSE.txt)
endif()
