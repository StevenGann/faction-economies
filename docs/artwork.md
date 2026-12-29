# World Map image credits

The [World Map](../src/atlas.ts) uses a satellite view of Skyrim and screenshots
from *The Elder Scrolls V: Skyrim*. All ten images ship locally in
[`public/art/`](../public/art/). The project's MIT licence covers the code.
Game imagery remains © Bethesda Softworks. This is an unofficial fan project.

## Terrain

[`terrain.webp`](../public/art/terrain.webp) is a cropped, resized copy of the
[Skyrim Satellite Map](https://srmap.uesp.net/) by the Unofficial Elder Scrolls
Pages (UESP), sourced from [Modmapper](https://modmapper.com/).
The [UESP map team](https://en.uesp.net/wiki/UESPWiki:Skyrim_Map_Design) documented
how they captured the terrain. See [Skyrim Maps](https://en.uesp.net/wiki/Skyrim:Maps),
its [contributors](https://en.uesp.net/w/index.php?title=Skyrim:Maps&action=history) and the
[UESP copyright policy](https://en.uesp.net/wiki/UESPWiki:Copyright_and_Ownership).
The map composition and this adaptation are shared under
[CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/).
Bethesda retains the rights to the underlying game visuals.

The source tiles are `https://tiles.modmapper.com/4/{x}/{y}.jpg`, columns 0–14
and rows 1–11, numbered from the northwest. The crop starts at (128, 272) in
the full zoom-4 grid and measures 3520 × 2576 pixels. It was resized to
2304 × 1686 and encoded as WebP. The UI darkens the map and draws the routes,
markers and labels separately.

The capital and village markers use [Skyrim map coordinates](https://itemaps.com/maps/skyrim)
and [Modmapper's grid](https://github.com/thallada/modmapper-web).
For game coordinates (x, y), the corresponding point in the crop before resizing
is (1696 + x / 128, 1360 − y / 128) in pixels from the top left.
The atlas stores positions as percentages. Nearby businesses and factions are
spread out so they can be selected individually.

## Hold capitals

The detail panel shows the capital of the selected location's region. Each
source link goes to the file page on The Elder Scrolls Wiki, including its rights
notice. The local copies are WebP images up to 640 pixels wide. The panel crops
them to fit the screen.

| Local image | Screenshot and source | Wiki uploader |
| --- | --- | --- |
| [dawnstar.webp](../public/art/dawnstar.webp) | [The Sea Squall in port](https://elderscrolls.fandom.com/wiki/File:Dawnstar_-_Harbor_(Skyrim).jpg) | Nehpys |
| [falkreath.webp](../public/art/falkreath.webp) | [Town seen from the northwest](https://elderscrolls.fandom.com/wiki/File:Falkreath.jpg) | Nehpys |
| [markarth.webp](../public/art/markarth.webp) | [Stone towers and waterfalls](https://elderscrolls.fandom.com/wiki/File:Markarth.jpg) | Timeoin |
| [morthal.webp](../public/art/morthal.webp) | [The docks](https://elderscrolls.fandom.com/wiki/File:MorthalDocks.jpg) | AgentOfMara |
| [riften.webp](../public/art/riften.webp) | [The marketplace from above](https://elderscrolls.fandom.com/wiki/File:Riften_City_View.jpg) | Xenowiki824 |
| [solitude.webp](../public/art/solitude.webp) | [The arch over the waterfront](https://elderscrolls.fandom.com/wiki/File:Solitude_-_Water_Arch_(Skyrim).png) | Nehpys |
| [whiterun.webp](../public/art/whiterun.webp) | [Dragonsreach above the city](https://elderscrolls.fandom.com/wiki/File:Whiterun_Skyrim.png) | Ghost Anubis |
| [windhelm.webp](../public/art/windhelm.webp) | [The bridge to the city gates](https://elderscrolls.fandom.com/wiki/File:Bridge_Leading_To_Windhelm_Skyrim.png) | Ghost Anubis |
| [winterhold.webp](../public/art/winterhold.webp) | [The town and the College](https://elderscrolls.fandom.com/wiki/File:Winterholdcity.png) | Zimakaru |

The file pages identify Bethesda Softworks as the rights holder and describe
the wiki's use as fair use or fair dealing. The [wiki's copyright policy](https://elderscrolls.fandom.com/wiki/The_Elder_Scrolls_Wiki:Copyrights)
treats image rights separately from article text. These notices do not grant
a general licence to reuse the screenshots. Assess any further use in its own
context.
