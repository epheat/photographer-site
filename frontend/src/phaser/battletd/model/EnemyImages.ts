import orc1 from "@/phaser/battletd/assets/tiles/miniworld/enemies/orc1.png";
import orc2 from "@/phaser/battletd/assets/tiles/miniworld/enemies/orc2.png";
import orc3 from "@/phaser/battletd/assets/tiles/miniworld/enemies/orc3.png";
import orc4 from "@/phaser/battletd/assets/tiles/miniworld/enemies/orc4.png";
import demon1 from "@/phaser/battletd/assets/tiles/miniworld/enemies/demon1.png";
import demon2 from "@/phaser/battletd/assets/tiles/miniworld/enemies/demon2.png";
import demon3 from "@/phaser/battletd/assets/tiles/miniworld/enemies/demon3.png";
import elk from "@/phaser/battletd/assets/tiles/miniworld/enemies/elk.png";
import minotaur from "@/phaser/battletd/assets/tiles/miniworld/enemies/minotaur.png";
import skeleton from "@/phaser/battletd/assets/tiles/miniworld/enemies/skeleton.png";
import woolly from "@/phaser/battletd/assets/tiles/miniworld/enemies/woolly.png";
import dragonBlack from "@/phaser/battletd/assets/tiles/miniworld/enemies/dragon_black.png";
import dragonBlue from "@/phaser/battletd/assets/tiles/miniworld/enemies/dragon_blue.png";
import dragonGreen from "@/phaser/battletd/assets/tiles/miniworld/enemies/dragon_green.png";
import dragonPurple from "@/phaser/battletd/assets/tiles/miniworld/enemies/dragon_purple.png";
import dragonRed from "@/phaser/battletd/assets/tiles/miniworld/enemies/dragon_red.png";
import yeti from "@/phaser/battletd/assets/tiles/miniworld/enemies/yeti.png";
import boar from "@/phaser/battletd/assets/tiles/miniworld/enemies/boar.png";
import slimeletGreen from "@/phaser/battletd/assets/tiles/miniworld/enemies/slimelet_green.png";
import slimeGreen from "@/phaser/battletd/assets/tiles/miniworld/enemies/slime_green.png";
import slimeKingGreen from "@/phaser/battletd/assets/tiles/miniworld/enemies/slime_king_green.png";
import slimeletBlue from "@/phaser/battletd/assets/tiles/miniworld/enemies/slimelet_blue.png";
import slimeBlue from "@/phaser/battletd/assets/tiles/miniworld/enemies/slime_blue.png";
import slimeKingBlue from "@/phaser/battletd/assets/tiles/miniworld/enemies/slime_king_blue.png";
import viking from "@/phaser/battletd/assets/tiles/miniworld/enemies/viking.png";
import nomad from "@/phaser/battletd/assets/tiles/miniworld/enemies/nomad.png";
import skeletonSoldier from "@/phaser/battletd/assets/tiles/miniworld/enemies/skeleton_soldier.png";
import mercenary from "@/phaser/battletd/assets/tiles/miniworld/enemies/mercenary.png";
import necromancer from "@/phaser/battletd/assets/tiles/miniworld/enemies/necromancer.png";
import fish from "@/phaser/battletd/assets/tiles/miniworld/enemies/fish.png";
import pirate from "@/phaser/battletd/assets/tiles/miniworld/enemies/pirate.png";
import turtle from "@/phaser/battletd/assets/tiles/miniworld/enemies/turtle.png";
import pirateGunner from "@/phaser/battletd/assets/tiles/miniworld/enemies/pirate_gunner.png";
import crab from "@/phaser/battletd/assets/tiles/miniworld/enemies/crab.png";
import pirateCaptain from "@/phaser/battletd/assets/tiles/miniworld/enemies/pirate_captain.png";
import ninja from "@/phaser/battletd/assets/tiles/miniworld/enemies/ninja.png";
import ronin from "@/phaser/battletd/assets/tiles/miniworld/enemies/ronin.png";
import goblinBlade from "@/phaser/battletd/assets/tiles/miniworld/enemies/goblin_blade.png";
import samurai from "@/phaser/battletd/assets/tiles/miniworld/enemies/samurai.png";
import goblinChief from "@/phaser/battletd/assets/tiles/miniworld/enemies/goblin_chief.png";
import dragonTan from "@/phaser/battletd/assets/tiles/miniworld/enemies/dragon_tan.png";
import dragonBronze from "@/phaser/battletd/assets/tiles/miniworld/enemies/dragon_bronze.png";
import dragonWhite from "@/phaser/battletd/assets/tiles/miniworld/enemies/dragon_white.png";
import orcShaman from "@/phaser/battletd/assets/tiles/miniworld/enemies/orc_shaman.png";
import bat from "@/phaser/battletd/assets/tiles/miniworld/enemies/bat.png";
import frostBat from "@/phaser/battletd/assets/tiles/miniworld/enemies/frost_bat.png";
import bee from "@/phaser/battletd/assets/tiles/miniworld/enemies/bee.png";
import wingedSerpent from "@/phaser/battletd/assets/tiles/miniworld/enemies/winged_serpent.png";
import shieldBearer from "@/phaser/battletd/assets/tiles/miniworld/enemies/shield_bearer.png";
import hornBlower from "@/phaser/battletd/assets/tiles/miniworld/enemies/horn_blower.png";
import cleric from "@/phaser/battletd/assets/tiles/miniworld/enemies/cleric.png";
import frostMage from "@/phaser/battletd/assets/tiles/miniworld/enemies/frost_mage.png";
import warder from "@/phaser/battletd/assets/tiles/miniworld/enemies/warder.png";
import { EnemyType } from "@/phaser/battletd/model/Enemies";

/** Spritesheets, laid out as described by getEnemySheet(). */
export const enemyImages: { [key in EnemyType]: string } = {
    [EnemyType.Orc1]: orc1,
    [EnemyType.Orc2]: orc2,
    [EnemyType.Orc3]: orc3,
    [EnemyType.Orc4]: orc4,
    [EnemyType.Demon1]: demon1,
    [EnemyType.Demon2]: demon2,
    [EnemyType.Demon3]: demon3,
    [EnemyType.Elk]: elk,
    [EnemyType.Minotaur]: minotaur,
    [EnemyType.Skeleton]: skeleton,
    [EnemyType.Woolly]: woolly,
    [EnemyType.Yeti]: yeti,
    [EnemyType.GreenDragon]: dragonGreen,
    [EnemyType.BlueDragon]: dragonBlue,
    [EnemyType.RedDragon]: dragonRed,
    [EnemyType.PurpleDragon]: dragonPurple,
    [EnemyType.BlackDragon]: dragonBlack,
    [EnemyType.Boar]: boar,
    [EnemyType.GreenSlimelet]: slimeletGreen,
    [EnemyType.GreenSlime]: slimeGreen,
    [EnemyType.GreenSlimeKing]: slimeKingGreen,
    [EnemyType.BlueSlimelet]: slimeletBlue,
    [EnemyType.BlueSlime]: slimeBlue,
    [EnemyType.BlueSlimeKing]: slimeKingBlue,
    [EnemyType.Viking]: viking,
    [EnemyType.Nomad]: nomad,
    [EnemyType.SkeletonGuard]: skeletonSoldier,
    [EnemyType.Mercenary]: mercenary,
    [EnemyType.Necromancer]: necromancer,
    [EnemyType.Fish]: fish,
    [EnemyType.Pirate]: pirate,
    [EnemyType.Turtle]: turtle,
    [EnemyType.PirateGunner]: pirateGunner,
    [EnemyType.Crab]: crab,
    [EnemyType.PirateCaptain]: pirateCaptain,
    [EnemyType.Ninja]: ninja,
    [EnemyType.Ronin]: ronin,
    [EnemyType.GoblinBlade]: goblinBlade,
    [EnemyType.Samurai]: samurai,
    [EnemyType.GoblinChief]: goblinChief,
    [EnemyType.TanDragon]: dragonTan,
    [EnemyType.BronzeDragon]: dragonBronze,
    [EnemyType.WhiteDragon]: dragonWhite,
    [EnemyType.KingCrab]: crab,
    [EnemyType.Bat]: bat,
    [EnemyType.FrostBat]: frostBat,
    [EnemyType.Bee]: bee,
    [EnemyType.WingedSerpent]: wingedSerpent,
    [EnemyType.ShieldBearer]: shieldBearer,
    [EnemyType.HornBlower]: hornBlower,
    [EnemyType.Cleric]: cleric,
    [EnemyType.FrostMage]: frostMage,
    [EnemyType.Warder]: warder,
    [EnemyType.LichKing]: necromancer,
    [EnemyType.Shogun]: samurai,
    [EnemyType.OrcShaman]: orcShaman,
    [EnemyType.DemonLord]: demon3,
    [EnemyType.MinotaurLord]: minotaur,
    [EnemyType.YetiKing]: yeti,
    [EnemyType.DreadPirate]: pirateCaptain,
}
