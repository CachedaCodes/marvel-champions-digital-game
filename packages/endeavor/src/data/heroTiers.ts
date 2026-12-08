/**
 * Endeavor's Hero Tiers: which tier each hero identity is recruited at and plays Drop Zones of.
 *
 * The tier belongs to the *identity*, not the hero's name: the game holds one record per printing, and the rulebook's
 * "Spider-Man (Peter)" and "Spider-Man (Miles)" are two identities printed under one name. Keying by identity is
 * therefore the only key that cannot be ambiguous.
 *
 * The rulebook (app_rough_reqs.md, "Hero Tiers") tiers 31 heroes; every entry below reproduces it exactly. Later
 * heroes are added here as reviewed extensions (`source: "extension"`) rather than inferred at run time, so a running
 * campaign never changes tier because an update shipped.
 */
import { PLAYABLE_CARDS, cardId, type CardId, type HeroIdentityCard } from "@mc/content";
import type { CardPool } from "@mc/engine";

export type HeroTier = "C" | "B" | "A" | "S";

/** Where an entry's tier comes from: the rulebook's own list, or a curated extension of it. */
export type HeroTierSource = "rulebook" | "extension";

export interface HeroTierEntry {
  readonly identityCardId: CardId;
  readonly tier: HeroTier;
  readonly source: HeroTierSource;
}

const rulebook = (identityCardId: string, tier: HeroTier): HeroTierEntry => ({
  identityCardId: cardId(identityCardId),
  tier,
  source: "rulebook",
});

export const HERO_TIERS: readonly HeroTierEntry[] = [
  // Tier C (the rulebook's eight, in its order: this is the Suit-Up roster).
  rulebook("08001a", "C"), // Black Widow
  rulebook("16001a", "C"), // Groot
  rulebook("04001a", "C"), // Hawkeye
  rulebook("10001a", "C"), // Hulk
  rulebook("16029a", "C"), // Rocket Raccoon
  rulebook("01019a", "C"), // She-Hulk
  rulebook("06001a", "C"), // Thor
  rulebook("25001a", "C"), // Valkyrie
  // Tier B
  rulebook("21031a", "B"), // Adam Warlock
  rulebook("01040a", "B"), // Black Panther (Core Set identity)
  rulebook("19001a", "B"), // Drax
  rulebook("05001a", "B"), // Ms. Marvel
  rulebook("22001a", "B"), // Nebula
  rulebook("01001a", "B"), // Spider-Man (Peter)
  rulebook("23001a", "B"), // War Machine
  rulebook("13001a", "B"), // Wasp
  // Tier A
  rulebook("18001a", "A"), // Gamora
  rulebook("01029a", "A"), // Iron Man
  rulebook("14001a", "A"), // Quicksilver
  rulebook("21001a", "A"), // Spectrum
  rulebook("27030a", "A"), // Spider-Man (Miles)
  rulebook("04031a", "A"), // Spider-Woman
  rulebook("17001a", "A"), // Star-Lord
  rulebook("26001a", "A"), // Vision
  // Tier S
  rulebook("12001a", "S"), // Ant-Man
  rulebook("03001a", "S"), // Captain America
  rulebook("01010a", "S"), // Captain Marvel
  rulebook("09001a", "S"), // Doctor Strange
  rulebook("27001a", "S"), // Ghost-Spider
  rulebook("15001a", "S"), // Scarlet Witch
  rulebook("20001a", "S"), // Venom
];

const TIER_BY_IDENTITY: ReadonlyMap<string, HeroTierEntry> = new Map(
  HERO_TIERS.map((entry) => [String(entry.identityCardId), entry]),
);

/** The tier of one identity, or `undefined` for a hero the table does not tier (yet). */
export function heroTierOf(identityCardId: CardId): HeroTier | undefined {
  return TIER_BY_IDENTITY.get(String(identityCardId))?.tier;
}

/** The identity records of every Tier-C hero, in the table's order: Suit-Up's roster. */
export function tierCHeroesOf(pool: CardPool = PLAYABLE_CARDS): readonly HeroIdentityCard[] {
  const identities = new Map<string, HeroIdentityCard>();
  for (const card of Array.isArray(pool) ? pool : Object.values(pool)) {
    if (card.type === "hero_identity") identities.set(String(card.id), card);
  }
  return HERO_TIERS.filter((entry) => entry.tier === "C").flatMap((entry) => {
    const identity = identities.get(String(entry.identityCardId));
    return identity ? [identity] : [];
  });
}
