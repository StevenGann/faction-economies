#:package Mutagen.Bethesda.Skyrim@0.54.4
using System.Text.Json;
using Mutagen.Bethesda;
using Mutagen.Bethesda.Plugins;
using Mutagen.Bethesda.Skyrim;

// One ESL-flagged plugin per menu. MCM Helper locates config.json by the
// owning quest's plugin name. Both scripts are provided by the prerequisites.
if (args.Length < 2) throw new ArgumentException("Expected output directory and menu definitions");
foreach (var path in args.Skip(1)) Build(path, args[0]);

static void Build(string path, string destination)
{
    using var config = JsonDocument.Parse(File.ReadAllText(path));
    var root = config.RootElement;
    var name = root.GetProperty("modName").GetString()!;
    var file = new ModKey(name, ModType.Plugin);
    const SkyrimRelease release = SkyrimRelease.SkyrimSE;
    var mod = new SkyrimMod(file, release);
    mod.ModHeader.Flags |= SkyrimModHeader.HeaderFlag.Small;
    mod.ModHeader.Author = "Steven Gann";

    var quest = new Quest(new FormKey(file, 0x800), release) {
        EditorID = name + "Quest",
        Flags = Quest.Flag.StartGameEnabled | Quest.Flag.RunOnce,
        Priority = 50, QuestFormVersion = 65, NextAliasID = 1,
        VirtualMachineAdapter = new QuestAdapter {
            Version = 5, ObjectFormat = 2, ExtraBindDataVersion = 2,
            Scripts = { new ScriptEntry { Name = "MCM_ConfigBase" } }
        }
    };
    var player = new QuestAlias {
        ID = 0, Name = "PlayerAlias", Type = QuestAlias.TypeEnum.Reference,
        Flags = QuestAlias.Flag.AllowReserved
    };
    player.ForcedReference.SetTo(new FormKey(ModKey.FromFileName("Skyrim.esm"), 0x14));
    quest.Aliases.Add(player);
    var alias = new QuestFragmentAlias {
        Version = 5, ObjectFormat = 2,
        Property = new ScriptObjectProperty { Alias = 0 },
        Scripts = { new ScriptEntry { Name = "SKI_PlayerLoadGameAlias" } }
    };
    alias.Property.Object.SetTo(quest.FormKey);
    quest.VirtualMachineAdapter.Aliases.Add(alias);
    mod.Quests.Add(quest);

    foreach (var control in root.GetProperty("content").EnumerateArray()) {
        if (!control.TryGetProperty("valueOptions", out var value)) continue;
        var source = value.GetProperty("sourceForm").GetString()!.Split('|');
        var id = Convert.ToUInt32(source[1], 16);
        if (source[0] != file.FileName.String || value.GetProperty("sourceType").GetString() != "GlobalValue" ||
            id != 0x801 + mod.Globals.Count || id > 0xFFF)
            throw new InvalidDataException("Invalid menu global");
        mod.Globals.Add(new GlobalFloat(new FormKey(file, id), release) {
            EditorID = name + control.GetProperty("id").GetString(),
            Data = value.GetProperty("defaultValue").GetSingle()
        });
    }
    mod.ModHeader.Stats.NextFormID = mod.Globals.Max(g => g.FormKey.ID) + 1;
    var folder = Path.Combine(destination, name);
    Directory.CreateDirectory(Path.Combine(folder, "SEQ"));
    var output = Path.Combine(folder, file.FileName.String);
    mod.WriteToBinary(output);
    var saved = SkyrimMod.CreateFromBinary(output, release);
    var savedQuest = saved.Quests.Single();
    var vm = savedQuest.VirtualMachineAdapter!;
    if (!saved.IsSmallMaster || saved.ModHeader.MasterReferences.Single().Master.FileName.String != "Skyrim.esm" ||
        savedQuest.FormKey != quest.FormKey || !savedQuest.Flags.HasFlag(Quest.Flag.StartGameEnabled) ||
        vm.Scripts.Single().Name != "MCM_ConfigBase" ||
        vm.Aliases.Single().Scripts.Single().Name != "SKI_PlayerLoadGameAlias" ||
        vm.Aliases.Single().Property.Object.FormKey != quest.FormKey ||
        savedQuest.Aliases.Single().ForcedReference.FormKey != player.ForcedReference.FormKey ||
        !Globals(saved).SequenceEqual(Globals(mod)))
        throw new InvalidDataException("Invalid MCM plugin: " + name);
    // The only master is Skyrim.esm. SEQ uses the quest's file-local FormID.
    File.WriteAllBytes(Path.Combine(folder, "SEQ", name + ".seq"), BitConverter.GetBytes(0x01000800u));
}

static IEnumerable<(uint, float?)> Globals(SkyrimMod mod) =>
    mod.Globals.Select(g => (g.FormKey.ID, ((GlobalFloat)g).Data)).OrderBy(g => g.ID);
