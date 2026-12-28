import Phaser from "phaser";
import { DragonTower } from "@/phaser/battletd/gameobjects/abilities/DragonTower";
import { GoldenCurseTower } from "@/phaser/battletd/gameobjects/abilities/GoldenCurseTower";
import { MineTower } from "@/phaser/battletd/gameobjects/abilities/MineTower";
import { StormTower } from "@/phaser/battletd/gameobjects/abilities/StormTower";
import { TreantTower } from "@/phaser/battletd/gameobjects/abilities/TreantTower";
import { TowerProps } from "@/phaser/battletd/gameobjects/PlacedTower";
import { Tower } from "@/phaser/battletd/gameobjects/Tower";
import { AbilityId, AttackTowerDefinition } from "@/phaser/battletd/model/Towers";

const abilityTowers = {
  [AbilityId.Storm]: StormTower,
  [AbilityId.Mines]: MineTower,
  [AbilityId.Treants]: TreantTower,
  [AbilityId.Dragon]: DragonTower,
  [AbilityId.GoldenCurse]: GoldenCurseTower,
};

export function createAttackTower(scene: Phaser.Scene, x: number, y: number, props: TowerProps, definition: AttackTowerDefinition): Tower {
  const TowerClass = definition.ability ? abilityTowers[definition.ability] : Tower;
  return new TowerClass(scene, x, y, props, definition);
}
