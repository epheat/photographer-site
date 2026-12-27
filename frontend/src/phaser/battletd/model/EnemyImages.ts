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
}
