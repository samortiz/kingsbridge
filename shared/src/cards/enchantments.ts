import type { ResourceType } from "../types.ts";
import { ability, attack, blast, cost, FREE } from "./build.ts";
import type { EnchantmentCard } from "./types.ts";

function enchantment(id: string, name: string, more: Partial<EnchantmentCard>): EnchantmentCard {
  return { kind: "enchantment", id, name, cost: FREE, traits: {}, ...more };
}

function guard(id: string, name: string, type: ResourceType): EnchantmentCard {
  return enchantment(id, name, { traits: { defence: [{ type, amount: 2 }, { type: "any", amount: 1 }] } });
}

function skin(id: string, name: string, pips: string): EnchantmentCard {
  return enchantment(id, name, { cost: cost(pips), traits: { maxHp: 3 } });
}

export const ENCHANTMENTS: readonly EnchantmentCard[] = [
  guard("dry", "Dry", "water"),
  guard("wet", "Wet", "fire"),
  guard("fizz-blizz", "Fizz Blizz", "food"),
  guard("block", "Block", "electric"),
  skin("obsidian-skin", "Obsidian Skin", "FF"),
  skin("liquid-skin", "Liquid Skin", "WW"),
  skin("bark-skin", "Bark Skin", "GG"),
  skin("resistance-skin", "Resistance Skin", "EE"),
  skin("rock-skin", "Rock Skin", "**"),
  enchantment("sprint", "Sprint", { cost: cost("**"), traits: { moves: 2 } }),
  // The paper card says 5 damage; lowered for balance.
  enchantment("drip", "Drip", { ability: attack("Drip", "W*", "3W") }),
  enchantment("shock", "Shock", {
    traits: { attackBonus: { cost: cost("E"), damage: { type: "electric", amount: 2 } } },
  }),
  enchantment("heal", "Heal", {
    ability: ability("Heal", "GW", {
      target: { who: "friend", range: 1, self: true },
      effects: [{ op: "heal", amount: 6 }],
    }),
  }),
  enchantment("napalm", "Napalm", {
    ability: attack("Napalm", "FF", "2F", { effects: [{ op: "burn", damage: { type: "fire", amount: 3 } }] }),
  }),
  enchantment("fire-cloak", "Fire Cloak", { cost: cost("F"), traits: { thorns: 2 } }),
  enchantment("ice-armor", "Ice Armor", { cost: cost("WW"), traits: { defence: [{ type: "any", amount: 2 }] } }),
  enchantment("moss", "Moss", { cost: cost("G"), traits: { regrow: 2 } }),
  enchantment("vine-whip", "Vine Whip", {
    cost: cost("G"),
    ability: attack("Vine Whip", "G", "3G", { target: { who: "enemy", range: 2, king: true } }),
  }),
  enchantment("turbo", "Turbo", { cost: cost("E"), traits: { moves: 3 } }),
  enchantment("banner", "Banner", { cost: cost("**"), traits: { aura: { damage: 1 } } }),
  enchantment("booby-trap", "Booby Trap", { traits: { lastWish: [blast("2U", 1)] } }),
];
