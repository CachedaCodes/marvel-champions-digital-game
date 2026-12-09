/**
 * Endeavor's Hero Tiers: which tier each hero identity is recruited at and plays Drop Zones of.
 *
 * The tier belongs to the *identity*, not the hero's name: the game holds one record per printing, and the rulebook's
 * "Spider-Man (Peter)" and "Spider-Man (Miles)" are two identities printed under one name. Keying by identity is
 * therefore the only key that cannot be ambiguous.
 *
 * The rulebook (app_rough_reqs.md, "Hero Tiers") tiers 31 heroes; every one of those entries below reproduces it exactly
 * and a test pins the 31. The rest of the game's hero decks are added here as reviewed extensions (`source:
 * "extension"`), never inferred at run time, so a running campaign never changes tier because an update shipped. The
 * owner's list (2026-12-09) grades them S→S, A→A, B→B and C/D/F→C; the six heroes it does not name default to Tier B
 * and carry a note to be reviewed.
 *
 * The table has one entry per **hero deck**, not per identity record. Ironheart prints three progressing identities
 * (`29001a`/`29002a`/`29003a`) that are one deck, so she is tiered once, at `29001a`, and the other two resolve to it.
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
  /** An extension's list grade, printed or "unranked default" for the six the owner's list does not name. */
  readonly note?: string;
}

const rulebook = (identityCardId: string, tier: HeroTier): HeroTierEntry => ({
  identityCardId: cardId(identityCardId),
  tier,
  source: "rulebook",
});

const extension = (identityCardId: string, tier: HeroTier, note: string): HeroTierEntry => ({
  identityCardId: cardId(identityCardId),
  tier,
  source: "extension",
  note,
});

export const HERO_TIERS: readonly HeroTierEntry[] = [
  // Tier C (the rulebook's eight, in its order: the first eight of Suit-Up's roster).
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
  // The owner's extensions, in the list's order (2026-12-09). The rulebook's 31 above are unchanged even where the
  // list grades one differently (Ghost-Spider C, Adam Warlock C, Spectrum C, Quicksilver C, …).
  extension("29001a", "S", "S"), // Ironheart (base identity; 29002a/29003a are its versions)
  extension("30001a", "S", "S"), // Spider-Ham
  extension("33001a", "S", "S"), // Cyclops
  extension("36001a", "S", "S"), // Storm
  extension("40001a", "S", "S"), // Cable
  extension("43001a", "S", "S"), // X-23
  extension("45001a", "S", "S"), // Bishop
  extension("50001a", "S", "S"), // Maria Hill
  extension("49001a", "A", "A"), // Magneto
  extension("41001a", "A", "A"), // Psylocke
  extension("35001a", "A", "A"), // Wolverine
  extension("56029a", "A", "A"), // Hulkling
  extension("45030a", "A", "A"), // Magik
  extension("56001a", "A", "A"), // Tigra
  extension("51001a", "A", "A"), // Black Panther (Shuri)
  extension("42001a", "A", "A"), // Angel
  extension("34001a", "A", "A"), // Phoenix
  extension("44001a", "B", "B"), // Deadpool
  extension("40037a", "B", "B"), // Domino
  extension("54001a", "B", "B"), // Winter Soldier
  extension("58001a", "B", "B"), // Wonder Man
  extension("50034a", "B", "B"), // Nick Fury
  extension("31001a", "B", "B"), // SP//dr Suit
  extension("52001a", "B", "B"), // Silk
  extension("28001a", "B", "B"), // Nova
  extension("32001a", "B", "B"), // Colossus
  extension("32030a", "B", "B"), // Shadowcat
  extension("59001a", "B", "B"), // Hercules
  extension("37001a", "C", "C"), // Gambit
  extension("48001a", "C", "C"), // Nightcrawler
  extension("46001a", "C", "C"), // Iceman
  extension("38001a", "C", "C"), // Rogue
  extension("47001a", "C", "D→C"), // Jubilee
  extension("53001a", "C", "D→C"), // Falcon
  // The owner's list does not name these six (the Fear No Evil / street-level wave); they default to Tier B pending
  // review, which is why each says so.
  extension("60001a", "B", "unranked default"), // Daredevil
  extension("60037a", "B", "unranked default"), // Echo
  extension("61001a", "B", "unranked default"), // Jessica Jones
  extension("62001a", "B", "unranked default"), // Luke Cage
  extension("63001a", "B", "unranked default"), // Elektra
  extension("64001a", "B", "unranked default"), // Iron Fist
];

const TIER_BY_IDENTITY: ReadonlyMap<string, HeroTierEntry> = new Map(
  HERO_TIERS.map((entry) => [String(entry.identityCardId), entry]),
);

/**
 * The other identities of a progressing deck (`29002a`, `29003a`) resolve to the deck's first version, so a later
 * ticket that seats a recruited hero can ask about any printing without a second table entry.
 */
const VERSION_ALIASES: ReadonlyMap<string, CardId> = new Map(
  (Array.isArray(PLAYABLE_CARDS) ? PLAYABLE_CARDS : Object.values(PLAYABLE_CARDS))
    .filter((card): card is HeroIdentityCard => card.type === "hero_identity" && card.progressingIdentity !== undefined)
    .flatMap((card) =>
      card
        .progressingIdentity!.versions.filter(
          (version) => String(version) !== String(card.progressingIdentity!.versions[0]),
        )
        .map((version) => [String(version), card.progressingIdentity!.versions[0]!] as const),
    ),
);

/** The tier of one identity, or `undefined` for a hero the table does not tier (yet). */
export function heroTierOf(identityCardId: CardId): HeroTier | undefined {
  const direct = TIER_BY_IDENTITY.get(String(identityCardId))?.tier;
  if (direct !== undefined) return direct;
  const alias = VERSION_ALIASES.get(String(identityCardId));
  return alias === undefined ? undefined : TIER_BY_IDENTITY.get(String(alias))?.tier;
}

/** The identity records of every Tier-C hero, in the table's order: Suit-Up's roster (14 since ticket 08). */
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

/** Every hero deck's identity, one per deck, per tier, in the table's order: the influence decks' initial contents. */
export function heroDecksByTier(): Readonly<Record<HeroTier, readonly CardId[]>> {
  const byTier: Record<HeroTier, CardId[]> = { C: [], B: [], A: [], S: [] };
  for (const entry of HERO_TIERS) byTier[entry.tier].push(entry.identityCardId);
  return byTier;
}
