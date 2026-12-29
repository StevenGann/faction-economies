"""Check the staged installer before GitHub archives its contents."""
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

root = Path(sys.argv[1])
info = ET.parse(root / "fomod/info.xml").getroot()
config = ET.parse(root / "fomod/ModuleConfig.xml").getroot()
if info.tag != "fomod" or not info.findtext("Name") or not info.findtext("Version"):
    sys.exit("Missing FOMOD name or version")
if config.tag != "config" or not config.findtext("moduleName"):
    sys.exit("Missing FOMOD module name")

# A mod manager resolves destinations relative to the game's Data directory.
installed = set()
for folder in config.findall("requiredInstallFiles/folder"):
    source = root / folder.attrib["source"].replace("\\", "/")
    destination = Path(folder.attrib["destination"].replace("\\", "/"))
    for file in source.rglob("*"):
        if file.is_file() and file.stat().st_size:
            installed.add((destination / file.relative_to(source)).as_posix())

if installed != {"SKSE/Plugins/FactionEconomies.dll", "SKSE/Plugins/FactionEconomies.json"}:
    sys.exit(f"Unexpected FOMOD install paths: {sorted(installed)}")
print("FOMOD installs the DLL and model into Data/SKSE/Plugins")
