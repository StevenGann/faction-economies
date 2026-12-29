"""Check the staged installer before GitHub archives its contents."""
from pathlib import Path
import json
import sys
import xml.etree.ElementTree as ET

root = Path(sys.argv[1])
info = ET.parse(root / "fomod/info.xml").getroot()
config = ET.parse(root / "fomod/ModuleConfig.xml").getroot()
if info.tag != "fomod" or not info.findtext("Name") or not info.findtext("Version"):
    sys.exit("Missing FOMOD name or version")
if config.tag != "config" or not config.findtext("moduleName"):
    sys.exit("Missing FOMOD module name")


def files(section):
    """Resolve FOMOD paths relative to the game's Data directory."""
    installed = set()
    for folder in section:
        if folder.tag != "folder" or folder.get("alwaysInstall", "false") != "false":
            sys.exit("Unexpected installation rule")
        source = root / folder.attrib["source"].replace("\\", "/")
        destination = Path(folder.attrib["destination"].replace("\\", "/"))
        for file in source.rglob("*"):
            if not file.is_file():
                continue
            path = (destination / file.relative_to(source)).as_posix()
            if not file.stat().st_size or path in installed:
                sys.exit(f"Empty or duplicate file: {path}")
            installed.add(path)
    return installed


def menu_files(module, controls, defaults):
    name = f"FactionEconomies{module}MCM"
    directory = root / "Menus" / name
    menu = f"MCM/Config/{name}/config.json"
    config = json.loads((directory / menu).read_text())
    if config["modName"] != name or config["displayName"] != f"Faction Economies {module}":
        sys.exit(f"Incorrect menu identity for {name}")
    fields = [entry for entry in config["content"] if "valueOptions" in entry]
    if [entry["id"] for entry in fields] != controls:
        sys.exit(f"Unexpected menu controls for {name}")
    types = ["slider" if module == "Core" else "enum"] * 3 + ["toggle"]
    for i, entry in enumerate(fields):
        value = entry["valueOptions"]
        if (entry["type"] != types[i] or value["sourceType"] != "GlobalValue"
                or value["sourceForm"] != f"{name}.esp|{0x801+i:X}"
                or value["defaultValue"] != defaults[i]):
            sys.exit(f"Incorrect global for {name} {entry['id']}")
        if entry["type"] == "enum" and value["options"] != ["Config", "Enabled", "Disabled"]:
            sys.exit("Merchant option values must match the DLL")
    if (directory / "SEQ" / f"{name}.seq").read_bytes() != (0x01000800).to_bytes(4, "little"):
        sys.exit(f"Missing start quest for {name}")
    return {menu, f"SEQ/{name}.seq", f"{name}.esp"}


core = {"SKSE/Plugins/FactionEconomies.dll", "SKSE/Plugins/FactionEconomies.json"}
merchants = {"SKSE/Plugins/FactionEconomiesMerchants.dll", "SKSE/Plugins/FactionEconomiesMerchants.json"}
core_menu = menu_files("Core", ["SeasonScale", "RelaxScale", "NoiseScale", "Report"], [100, 100, 100, 1])
shop_menu = menu_files("Merchants", ["ScaleGold", "LevelStock", "AutoDetect", "LogRestocks"], [0, 0, 0, 1])
choices = config.findall("installSteps/installStep/optionalFileGroups/group[@type='SelectAny']/plugins/plugin")
options = {item.get("name"): item for item in choices}
shop, mcm = "Faction Economies Merchants", "Mod Configuration Menus"
if set(options) != {shop, mcm} or any(p.find("typeDescriptor/type[@name='Optional']") is None for p in choices):
    sys.exit("Merchants and menus must be independent optional choices")


def install(selected):
    installed = files(config.find("requiredInstallFiles"))
    flags = {}

    def add(section):
        paths = files(section)
        if installed & paths:
            sys.exit(f"Overwritten files: {installed & paths}")
        installed.update(paths)

    for name in selected:
        option = options[name]
        add(option.find("files"))
        for flag in option.findall("conditionFlags/flag"):
            flags[flag.get("name")] = flag.text
    for pattern in config.findall("conditionalFileInstalls/patterns/pattern"):
        conditions = pattern.find("dependencies")
        if conditions.get("operator") != "And" or any(c.tag != "flagDependency" for c in conditions):
            sys.exit("Unsupported FOMOD condition")
        if all(flags.get(c.get("flag")) == c.get("value") for c in conditions):
            add(pattern.find("files"))
    return installed


for selected, expected in [
    ([], core), ([shop], core | merchants), ([mcm], core | core_menu),
    ([shop, mcm], core | merchants | core_menu | shop_menu)
]:
    installed = install(selected)
    if installed != expected:
        sys.exit(f"Installation mismatch for {selected}: {sorted(installed ^ expected)}")
    print(f"Core with {selected} installs {len(installed)} files")
