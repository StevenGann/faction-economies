find_program(DOTNET_EXECUTABLE dotnet REQUIRED)
set(menus "${CMAKE_CURRENT_SOURCE_DIR}/config.json"
          "${CMAKE_CURRENT_SOURCE_DIR}/../merchants/config.json")
set(output "${CMAKE_CURRENT_BINARY_DIR}/plugins")
foreach(menu IN LISTS menus)
    set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${menu}")
    file(READ "${menu}" definition)
    string(JSON name GET "${definition}" modName)
    set(plugin "${output}/${name}/${name}.esp")
    set(seq "${output}/${name}/SEQ/${name}.seq")
    list(APPEND generated "${plugin}" "${seq}")
    install(FILES "${plugin}" DESTINATION "Menus/${name}")
    install(FILES "${seq}" DESTINATION "Menus/${name}/SEQ")
    install(FILES "${menu}" DESTINATION "Menus/${name}/MCM/Config/${name}")
endforeach()
add_custom_command(OUTPUT ${generated}
    COMMAND "${DOTNET_EXECUTABLE}" run --file "${CMAKE_CURRENT_SOURCE_DIR}/BuildMenu.cs"
            -- "${output}" ${menus}
    DEPENDS BuildMenu.cs ${menus}
    VERBATIM)
add_custom_target(skyrim_menus ALL DEPENDS ${generated})
