find_program(NODE_EXECUTABLE node REQUIRED)
set(model "${CMAKE_CURRENT_BINARY_DIR}/FactionEconomies.json")
add_custom_command(OUTPUT "${model}"
    COMMAND "${NODE_EXECUTABLE}" scripts/export-skse.mjs "${model}"
    WORKING_DIRECTORY "${PROJECT_SOURCE_DIR}"
    DEPENDS ../scripts/export-skse.mjs ../scripts/skyrim-model.mjs
            ../src/data/skyrim.ts ../src/data/corridors.ts ../src/data/calendar.ts
    VERBATIM)
add_custom_target(skyrim_model ALL DEPENDS "${model}")

add_library(skyrim_session STATIC session.cpp)
target_link_libraries(skyrim_session PUBLIC faction_economies nlohmann_json::nlohmann_json)
target_include_directories(skyrim_session PUBLIC "${CMAKE_CURRENT_SOURCE_DIR}")
add_dependencies(skyrim_session skyrim_model)

if(BUILD_TESTING)
    add_executable(skyrim_test ../tests/skyrim.cpp)
    target_link_libraries(skyrim_test PRIVATE skyrim_session)
    add_test(NAME skyrim_session COMMAND skyrim_test "${model}")
endif()

if(WIN32)
    if(NOT CMAKE_SIZEOF_VOID_P EQUAL 8)
        message(FATAL_ERROR "The SKSE plugin requires a 64-bit target")
    endif()
    # Only use the public interface and version headers. No SKSE runtime is bundled.
    FetchContent_Declare(skse64
        URL https://codeload.github.com/ianpatt/skse64/tar.gz/7ff865f4a27d6dc936ab5fd0533ff2d706c8f857
        URL_HASH SHA256=53978721fc37be92d2b77788c8534aa3ec7dd98e8fca3d02cdc0585e54ea6778
        SOURCE_SUBDIR headers_only)
    FetchContent_MakeAvailable(skse64)
    add_library(FactionEconomies MODULE plugin.cpp)
    target_include_directories(FactionEconomies PRIVATE "${skse64_SOURCE_DIR}")
    target_link_libraries(FactionEconomies PRIVATE skyrim_session user32 shell32)
    set_target_properties(FactionEconomies PROPERTIES PREFIX "")
    if(MINGW)
        target_link_options(FactionEconomies PRIVATE -static)
    endif()
    install(TARGETS FactionEconomies DESTINATION Data/SKSE/Plugins)
    install(FILES "${model}" DESTINATION Data/SKSE/Plugins)
    add_subdirectory(mcm)
    install(FILES fomod/ModuleConfig.xml fomod/info.xml DESTINATION fomod)
    install(FILES README.md "${PROJECT_SOURCE_DIR}/LICENSE" DESTINATION .)
    install(FILES "${json_SOURCE_DIR}/LICENSE.MIT" DESTINATION . RENAME nlohmann-json-LICENSE.txt)
else()
    message(STATUS "Building the portable Skyrim adapters. Use a Windows x64 target for the DLLs.")
endif()

add_subdirectory(merchants)
