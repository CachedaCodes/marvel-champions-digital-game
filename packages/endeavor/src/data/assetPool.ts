/**
 * Endeavor's Asset Pool: the rulebook's printed catalogue, bucket by bucket.
 *
 * Transcribed on 2026-12-08 from Endeavor rulebook v2.2, printed page 14 (PDF page 16 of the 17-page file, which has
 * no text layer, so it was read from 600-DPI renders). One line per printed entry, in the order the page prints them
 * (mostly alphabetical, with a handful of the page's own inversions left where they fall), with the name exactly as the
 * page spells it (`Government Liason` and `Jacosta` keep their typos, four titles keep the quotation marks the page sets
 * around them) and the card id it resolves to in `@mc/content`. Where a title has many printings the lowest card id —
 * the earliest pack — is the pool's printing, the way `CATALOG_REPRINTS` treats reprints elsewhere, so the pool does not
 * depend on which packs a player owns.
 *
 * ## One bucket per card
 *
 * The page buckets by Aspect and Card Tier and allows "no more than 3 of any card in the asset pool". The bucketing is
 * `(aspect, cardTier, cardId)`: `Spider-Man Peter P.` prints in Basic A *and* Justice A, and those are two genuinely
 * different printings (`27049` Basic, `04045` Justice), not one card in two buckets.
 *
 * ## The headers do not all add up, and the lines win
 *
 * Each bucket's header prints a total ("S-Tier (23)") and the ticket's plan expected the transcription to close on it.
 * Re-read at 600 DPI during implementation, four buckets do not: `basic A` prints 35 over 34 listed copies, `basic B`
 * 43 over 42, `protection S` 36 over 34 and `protection A` 42 over 41. Every quantity on those four pages is legible
 * and none exceeds the page's own three-copy rule, and their entry lists are alphabetically complete, so the shortfall
 * is arithmetic in the header, not a misread line. The conforming buckets (`basic S` 23, `basic C` 44, `protection B`
 * 46, all six of Leadership/Aggression/Justice) prove the headers are meant to be copy sums, which makes these four
 * isolated misprints. A pool is the cards a player physically takes, so the lines are the pool: 640 copies. The page's
 * own grand total (645 = the sum of its headers) is kept beside it in `POOL_PRINTED_COPIES` so the discrepancy stays
 * visible instead of being quietly rounded away.
 *
 * **How sure is "misprint"?** The other twelve headers are a checksum the data test can hold, because the lines have to
 * reach them. For these four the circle is closed by one human re-read of the page: there is no second copy of the
 * page in this repository, so a data test cannot independently prove the digits. What it does prove is that the pool
 * still holds exactly what this transcription says — a later edit that changes a quantity here has to say so in the
 * test's table, and the four buckets are the ones to re-read first if a player reports a mismatch with their cards.
 *
 * ## The cards that start at zero
 *
 * Eighteen entries print a quantity of `0`: they are the Clearance Level deck's cards, set aside rather than pooled.
 * They stay in the catalogue so the bucket totals match the page and a later milestone can turn them on.
 *
 * Not modelled here, deliberately: which packs a player owns, and any card the page does not name. This is the whole
 * economy of the mode; see `docs/adr/0001-asset-pool-is-the-printed-page.md`.
 */
import { cardId, type CardId } from "@mc/content";

/** C, B, A or S: the rarity band an Asset sits in, which fixes its shop price and its bucket. */
export type CardTier = "C" | "B" | "A" | "S";

/** The four Card Tiers, cheapest first (the order the fallback chain walks down). */
export const CARD_TIERS: readonly CardTier[] = ["C", "B", "A", "S"];

/** The Aspects the pool is bucketed by, as page 14 prints them. Basic is an Aspect for the pool's purposes. */
export type PoolAspect = "basic" | "protection" | "leadership" | "aggression" | "justice";

/** The five pool Aspects in the order the Aspect Roll can name them (1 Basic, 2 Protection, 3 Leadership, 4 Aggression, 5 Justice). */
export const POOL_ASPECTS: readonly PoolAspect[] = ["basic", "protection", "leadership", "aggression", "justice"];

/** The identity of one printed header on page 14: an Aspect and a Card Tier together. */
export type PrintedBucketKey = `${PoolAspect}:${CardTier}`;

/**
 * The identity of one bucket in the pool: an Aspect, a Card Tier **and** the card. The page gives every card its own
 * bucket, so this — not the printed header — is what holds a supply: it is what tells two printings of one title apart
 * (`Spider-Man` in Basic A and in Justice A) and what lets a purchase take exactly one card's copy.
 */
export type BucketKey = `${PoolAspect}:${CardTier}:${CardId}`;

/** One line of page 14: a card, the Aspect and Card Tier it is bucketed at, and how many copies the pool starts with. */
export interface PoolEntry {
  readonly aspect: PoolAspect;
  readonly cardTier: CardTier;
  readonly cardId: CardId;
  /** Copies the pool starts with. `0` for a card the mode sets aside (the Clearance Level deck). */
  readonly quantity: number;
  /** The name the page prints, verbatim (typos included), so a resolution can be audited line by line. */
  readonly printedName: string;
}

const entry = (
  aspect: PoolAspect,
  cardTier: CardTier,
  printedName: string,
  quantity: number,
  id: string,
): PoolEntry => ({ aspect, cardTier, cardId: cardId(id), quantity, printedName });

/** The 330 printed entries, in the page's own order. */
export const ASSET_POOL_ENTRIES: readonly PoolEntry[] = [
  // basic · S-Tier: 24 entries, 23 copies (prints 23, lines sum to 23).
  entry("basic", "S", "Agent 13", 0, "27046"),
  entry("basic", "S", "Avengers Mansion", 2, "01091"),
  entry("basic", "S", "Blade", 1, "21019"),
  entry("basic", "S", "Dum Dum Dugan", 0, "27047"),
  entry("basic", "S", "Endurance", 2, "05023"),
  entry("basic", "S", "Energy", 2, "01088"),
  entry("basic", "S", "Cosmo", 1, "17020"),
  entry("basic", "S", "Down Time", 2, "05033"),
  entry("basic", "S", "Genius", 2, "01089"),
  entry("basic", "S", "Government Liason", 0, "27054"),
  entry("basic", "S", "Heimdall", 1, "06020"),
  entry("basic", "S", "Helicarrier", 0, "01092"),
  entry("basic", "S", "Ironheart", 1, "13018"),
  entry("basic", "S", "Lockjaw", 1, "05018"),
  entry("basic", "S", "Machine Man", 1, "26022"),
  entry("basic", "S", "Mockingbird", 0, "01083"),
  entry("basic", "S", "Nick Fury", 0, "01084"),
  entry("basic", "S", "Sky Destroyer", 0, "27055"),
  entry("basic", "S", "Spider-Man Miles M.", 1, "13019"),
  entry("basic", "S", "Strength", 2, "01090"),
  entry("basic", "S", "Symbiote Suit", 2, "27191"),
  entry("basic", "S", "The Sorcerer Supreme", 1, "09026"),
  entry("basic", "S", "Venom", 1, "27190"),
  entry("basic", "S", "War Machine", 0, "04020"),
  // basic · A-Tier: 21 entries, 34 copies (prints 35, lines sum to 34 — see the header note above).
  entry("basic", "A", "Assess The Situation", 3, "12033"),
  entry("basic", "A", "Avengers Tower", 1, "03024"),
  entry("basic", "A", "C.I.T.T", 1, "17021"),
  entry("basic", "A", "Deft Focus", 2, "16024"),
  entry("basic", "A", "Drax", 1, "18019"),
  entry("basic", "A", "Gamora", 1, "19020"),
  entry("basic", "A", "Ghost Spider", 1, "27048"),
  entry("basic", "A", "Groot", 1, "16047"),
  entry("basic", "A", "Knowhere", 1, "17022"),
  entry("basic", "A", "Martinex", 1, "21065"),
  entry("basic", "A", "Meditation", 3, "26036"),
  entry("basic", "A", "Quincarrier", 1, "08023"),
  entry("basic", "A", "Ready To Rumble", 3, "21022"),
  entry("basic", "A", "Rocket Raccoon", 1, "16019"),
  entry("basic", "A", "Side Holster", 2, "20021"),
  entry("basic", "A", "Sidearm", 3, "23035"),
  entry("basic", "A", "Spider-Man Hobie B.", 1, "27017"),
  entry("basic", "A", "Spider-Man Peter P.", 1, "27049"),
  entry("basic", "A", "Star-Lord", 1, "20016"),
  entry("basic", "A", "Target Acquired", 3, "08024"),
  entry("basic", "A", "The Power in All of Us", 2, "13024"),
  // basic · B-Tier: 16 entries, 42 copies (prints 43, lines sum to 42 — see the header note above).
  entry("basic", "B", "Across The Spider-Verse", 1, "27018"),
  entry("basic", "B", "Adrenaline Rush", 3, "14022"),
  entry("basic", "B", "Crew Quarters", 2, "20029"),
  entry("basic", "B", "Cosmic Alliance", 3, "25036"),
  entry("basic", "B", "Earth's Mightiest Heroes", 3, "04022"),
  entry("basic", "B", "Enhanced Awareness", 3, "03034"),
  entry("basic", "B", "Enhanced Physique", 3, "06034"),
  entry("basic", "B", "Enhanced Reflexes", 3, "05024"),
  entry("basic", "B", "First Aid", 2, "01086"),
  entry("basic", "B", "Godlike Stamina", 3, "25024"),
  entry("basic", "B", "Honorary Avenger", 3, "03025"),
  entry("basic", "B", "Honorary Guardian", 3, "22035"),
  entry("basic", "B", "Pulse Grenade", 3, "17023"),
  entry("basic", "B", "Recuperation", 3, "15031"),
  entry("basic", "B", "Team-Building Exercise", 3, "12024"),
  entry("basic", "B", "The Bifrost", 1, "25023"),
  // basic · C-Tier: 23 entries, 44 copies (prints 44, lines sum to 44).
  entry("basic", "C", "Athletic Conditioning", 1, "13034"),
  entry("basic", "C", "Beat 'Em Up", 1, "14032"),
  entry("basic", "C", "Booster Boots", 3, "16052"),
  entry("basic", "C", "Civic Duty", 1, "14023"),
  entry("basic", "C", "Daughters of Thanos", 2, "22022"),
  entry("basic", "C", "Emergency", 1, "01085"),
  entry("basic", "C", "Espionage", 3, "08033"),
  entry("basic", "C", "Flora and Fauna", 2, "16020"),
  entry("basic", "C", "Haymaker", 2, "01087"),
  entry("basic", "C", "Hit and Run", 3, "18020"),
  entry("basic", "C", "Invulnerability", 1, "06021"),
  entry("basic", "C", "Order and Chaos", 2, "14018"),
  entry("basic", "C", "Plan B", 2, "27024"),
  entry("basic", "C", "Plasma Pistol", 3, "20022"),
  entry("basic", "C", "Reboot", 3, "26024"),
  entry("basic", "C", "Resourceful", 1, "10032"),
  entry("basic", "C", "Spiritual Meditation", 3, "15019"),
  entry("basic", "C", "Swarm Tactics", 2, "12020"),
  entry("basic", "C", "Tenacity", 3, "01093"),
  entry("basic", "C", "To the Rescue!", 1, "10019"),
  entry("basic", "C", "Two Against The World", 2, "23024"),
  entry("basic", "C", "Warning", 1, "09021"),
  entry("basic", "C", "Web Of Life And Destiny", 1, "27023"),
  // protection · S-Tier: 22 entries, 34 copies (prints 36, lines sum to 34 — see the header note above).
  entry("protection", "S", "Brother Voodoo", 0, "09012"),
  entry("protection", "S", "Black Widow", 0, "01075"),
  entry("protection", "S", "Clea", 1, "09013"),
  entry("protection", "S", "Defiance", 3, "26018"),
  entry("protection", "S", "Energy Barrier", 3, "05017"),
  entry("protection", "S", "Hard to Ignore", 2, "16017"),
  entry("protection", "S", "Indomitable", 2, "01082"),
  entry("protection", "S", "Iron Fist", 1, "09014"),
  entry("protection", "S", "Jacosta", 1, "26013"),
  entry("protection", "S", "Med Team", 2, "01080"),
  entry("protection", "S", "Nerves of Steel", 2, "14017"),
  entry("protection", "S", "Preemptive Strike", 3, "05014"),
  entry("protection", "S", "Preservation", 1, "21064"),
  entry("protection", "S", "Silk", 1, "27010"),
  entry("protection", "S", "Starhawk", 1, "16012"),
  entry("protection", "S", "Tackle", 2, "05015"),
  entry("protection", "S", "The Night Nurse", 1, "09019"),
  entry("protection", "S", "The Gardener", 1, "21060"),
  entry("protection", "S", "The Power of Protection", 2, "01079"),
  entry("protection", "S", "Unflappable", 2, "09020"),
  entry("protection", "S", "Victor Mancha", 1, "26015"),
  entry("protection", "S", "What Doesn't Kill Me", 2, "27016"),
  // protection · A-Tier: 22 entries, 41 copies (prints 42, lines sum to 41 — see the header note above).
  entry("protection", "A", "Anticipation", 3, "25035"),
  entry("protection", "A", "Armored Vest", 1, "01081"),
  entry("protection", "A", "Charlie-27", 1, "21059"),
  entry("protection", "A", "Counter-Punch", 2, "01077"),
  entry("protection", "A", "Deflection", 3, "19015"),
  entry("protection", "A", "Desperate Defense", 3, "09015"),
  entry("protection", "A", "Electrostatic Armor", 2, "10031"),
  entry("protection", "A", "Fighting Fit", 3, "16014"),
  entry("protection", "A", "First Hit", 3, "18015"),
  entry("protection", "A", "Get Behind Me!", 2, "01078"),
  entry("protection", "A", "Jump Flip", 2, "27014"),
  entry("protection", "A", "Martyr", 1, "19012"),
  entry("protection", "A", "Momentum Shift", 2, "09016"),
  entry("protection", "A", "Moondragon", 1, "19013"),
  entry("protection", "A", "Never Back Down", 3, "14014"),
  entry("protection", "A", "Nova", 1, "05012"),
  entry("protection", "A", "Protector", 1, "26014"),
  entry("protection", "A", "Shield Spell", 1, "21061"),
  entry("protection", "A", "Spider-Man Miles M.", 1, "27011"),
  entry("protection", "A", "Spider-UK", 1, "27012"),
  entry("protection", "A", "Subdue", 3, "19018"),
  entry("protection", "A", "Warlock", 1, "14013"),
  // protection · B-Tier: 18 entries, 46 copies (prints 46, lines sum to 46).
  entry("protection", "B", "Bait and Switch", 2, "15030"),
  entry("protection", "B", "Dauntless", 3, "16016"),
  entry("protection", "B", "Defensive Stance", 1, "08032"),
  entry("protection", "B", "Defensive Training", 2, "22034"),
  entry("protection", "B", "Ever Vigilant", 3, "17030"),
  entry("protection", "B", "Expert Defense", 2, "03033"),
  entry("protection", "B", "Flow Like Water", 2, "26016"),
  entry("protection", "B", "Hard Knocks", 3, "19016"),
  entry("protection", "B", "Leading Blow", 3, "19017"),
  entry("protection", "B", "Multiple Man", 3, "14012"),
  entry("protection", "B", "Muster Courage", 3, "12032"),
  entry("protection", "B", "Perseverance", 3, "13033"),
  entry("protection", "B", "Return The Favor", 3, "27015"),
  entry("protection", "B", "Second Wind", 2, "06033"),
  entry("protection", "B", "Shake It Off", 3, "20028"),
  entry("protection", "B", "Side Step", 2, "14015"),
  entry("protection", "B", "Stand Together", 3, "23034"),
  entry("protection", "B", "True Grit", 3, "18031"),
  // leadership · S-Tier: 23 entries, 38 copies (prints 38, lines sum to 38).
  entry("leadership", "S", "Ant-Man", 1, "12011"),
  entry("leadership", "S", "Band Together", 3, "21018"),
  entry("leadership", "S", "Black Knight", 1, "04012"),
  entry("leadership", "S", "Command Team", 2, "23016"),
  entry("leadership", "S", "Eternity", 1, "21054"),
  entry("leadership", "S", "Get Ready", 2, "01069"),
  entry("leadership", "S", "Hawkeye Clint B.", 1, "01066"),
  entry("leadership", "S", "Hawkeye Kate B.", 1, "04011"),
  entry("leadership", "S", "Innovation", 2, "21058"),
  entry("leadership", "S", "Inspired", 3, "01074"),
  entry("leadership", "S", "Iron Man", 1, "09039"),
  entry("leadership", "S", "Kaluu", 1, "21014"),
  entry("leadership", "S", "Make the Call", 3, "01071"),
  entry("leadership", "S", "Maria Hill", 0, "01067"),
  entry("leadership", "S", "Rapid Response", 2, "08031"),
  entry("leadership", "S", "Ready for Action", 3, "04017"),
  entry("leadership", "S", "Regroup", 3, "19032"),
  entry("leadership", "S", "Strength In Numbers", 3, "03017"),
  entry("leadership", "S", "Stinger", 1, "12014"),
  entry("leadership", "S", "Squirrel Girl", 1, "03013"),
  entry("leadership", "S", "The Power of Leadership", 2, "01072"),
  entry("leadership", "S", "The Triskelion", 0, "01073"),
  entry("leadership", "S", "White Tiger", 1, "21013"),
  // leadership · A-Tier: 28 entries, 48 copies (prints 48, lines sum to 48).
  entry("leadership", "A", "Adam Warlock", 1, "17011"),
  entry("leadership", "A", "Avengers Assemble", 3, "03015"),
  entry("leadership", "A", "Black Panther", 1, "23012"),
  entry("leadership", "A", "Beta Ray Bill", 1, "17012"),
  entry("leadership", "A", "Call for Aid", 3, "12015"),
  entry("leadership", "A", "Captain America", 0, "21011"),
  entry("leadership", "A", "Captain Marvel", 1, "23013"),
  entry("leadership", "A", "Falcon", 1, "03011"),
  entry("leadership", "A", "Giant-Man", 1, "12012"),
  entry("leadership", "A", "Go Down Swinging", 3, "23019"),
  entry("leadership", "A", "Goliath", 1, "04013"),
  entry("leadership", "A", "Guardians Of The Galaxy", 2, "22033"),
  entry("leadership", "A", "Lead From The Front", 3, "01070"),
  entry("leadership", "A", "Major Victory", 1, "21053"),
  entry("leadership", "A", "Mass Attack", 3, "21016"),
  entry("leadership", "A", "Mighty Avengers", 2, "21015"),
  entry("leadership", "A", "Morale Boost", 3, "05032"),
  entry("leadership", "A", "Power Man", 1, "21012"),
  entry("leadership", "A", "Reinforced Suit", 3, "12018"),
  entry("leadership", "A", "Ronin", 1, "12013"),
  entry("leadership", "A", "Sneak Attack", 3, "23017"),
  entry("leadership", "A", "Summoning Spell", 1, "21055"),
  entry("leadership", "A", "Team Training", 2, "04016"),
  entry("leadership", "A", "U.S. Agent", 1, "04014"),
  entry("leadership", "A", "Vision", 1, "01068"),
  entry("leadership", "A", "Welcome Aboard", 3, "20027"),
  entry("leadership", "A", "Wonder Man", 1, "03014"),
  entry("leadership", "A", "Yondu", 1, "17013"),
  // leadership · B-Tier: 17 entries, 50 copies (prints 50, lines sum to 50).
  entry("leadership", "B", "Air Supremacy", 3, "17014"),
  entry("leadership", "B", "All for One", 3, "13032"),
  entry("leadership", "B", "Blaze Of Glory", 3, "17015"),
  entry("leadership", "B", "Comms Implant", 3, "18030"),
  entry("leadership", "B", "Inspiring Presence", 3, "10030"),
  entry("leadership", "B", "Joining Forces", 3, "26035"),
  entry("leadership", "B", "Laser Blaster", 3, "17019"),
  entry("leadership", "B", "Last Stand", 3, "15029"),
  entry("leadership", "B", "Leadership Training", 2, "25034"),
  entry("leadership", "B", "Moxie", 3, "12016"),
  entry("leadership", "B", "Power Gloves", 3, "12017"),
  entry("leadership", "B", "Quinjet", 3, "03019"),
  entry("leadership", "B", "Save The Day", 3, "23018"),
  entry("leadership", "B", "Sky Cycle", 3, "04015"),
  entry("leadership", "B", "Target Practice", 3, "17017"),
  entry("leadership", "B", "Teamwork", 3, "06032"),
  entry("leadership", "B", "United We Stand", 3, "14031"),
  // aggression · S-Tier: 22 entries, 35 copies (prints 35, lines sum to 35).
  entry("aggression", "S", "Angela", 1, "18011"),
  entry("aggression", "S", "Audacity", 2, "21046"),
  entry("aggression", "S", "Bug", 1, "16040"),
  entry("aggression", "S", "Chase Them Down", 2, "01052"),
  entry("aggression", "S", "Combat Training", 2, "01057"),
  entry("aggression", "S", "Drop Kick", 3, "10014"),
  entry("aggression", "S", "Godslayer", 1, "18018"),
  entry("aggression", "S", "Hall of Heroes", 1, "06017"),
  entry("aggression", "S", "Hand Cannon", 3, "16046"),
  entry("aggression", "S", "Hulk", 1, "01050"),
  entry("aggression", "S", "In-Betweeneer", 1, "21042"),
  entry("aggression", "S", "Into the Fray", 2, "13013"),
  entry("aggression", "S", "Jarnbjorn", 1, "06019"),
  entry("aggression", "S", "Looking for Trouble", 3, "16043"),
  entry("aggression", "S", "Marvel Boy", 1, "21041"),
  entry("aggression", "S", "Sentry", 1, "10012"),
  entry("aggression", "S", "Smash The Problem", 3, "25019"),
  entry("aggression", "S", "Spider-Girl", 1, "04040"),
  entry("aggression", "S", "The Power of Aggression", 2, "01055"),
  entry("aggression", "S", "Thor Odinson", 1, "25013"),
  entry("aggression", "S", "Throg", 1, "25014"),
  entry("aggression", "S", "Wasp", 1, "13012"),
  // aggression · A-Tier: 19 entries, 38 copies (prints 38, lines sum to 38).
  entry("aggression", "A", "Brawn", 0, "10011"),
  entry("aggression", "A", '"Bring It!"', 3, "19030"),
  entry("aggression", "A", "Clobber", 2, "18012"),
  entry("aggression", "A", "Counterattack", 2, "08030"),
  entry("aggression", "A", "Hercules", 1, "06011"),
  entry("aggression", "A", "Magic Attack", 1, "21043"),
  entry("aggression", "A", "Martial Prowess", 2, "10018"),
  entry("aggression", "A", "Mean Swing", 3, "06015"),
  entry("aggression", "A", "Moment of Triumph", 3, "12030"),
  entry("aggression", "A", "Plan of Attack", 3, "18013"),
  entry("aggression", "A", "Quickstrike", 3, "25018"),
  entry("aggression", "A", "Press the Advantage", 2, "04043"),
  entry("aggression", "A", "Relentless Assault", 2, "01053"),
  entry("aggression", "A", "She-Hulk", 1, "10013"),
  entry("aggression", "A", "Skilled Strike", 2, "09037"),
  entry("aggression", "A", "The Best Defense", 3, "25020"),
  entry("aggression", "A", "Thor Jane F.", 1, "13011"),
  entry("aggression", "A", "Toe to Toe", 3, "10015"),
  entry("aggression", "A", "Valkyrie", 1, "06012"),
  // aggression · B-Tier: 19 entries, 46 copies (prints 46, lines sum to 46).
  entry("aggression", "B", '"As One!"', 3, "23032"),
  entry("aggression", "B", "Assault Training", 2, "26033"),
  entry("aggression", "B", "Battle Fury", 2, "06018"),
  entry("aggression", "B", "Boot Camp", 2, "13016"),
  entry("aggression", "B", "Browbeat", 3, "15028"),
  entry("aggression", "B", "Brute Force", 2, "14029"),
  entry("aggression", "B", "Dive Bomb", 3, "17028"),
  entry("aggression", "B", "Energy Spear", 3, "22032"),
  entry("aggression", "B", "Enraged", 3, "03031"),
  entry("aggression", "B", "Follow Through", 3, "16045"),
  entry("aggression", "B", "Fusillade", 3, "20026"),
  entry("aggression", "B", "Get Over Here!", 3, "06014"),
  entry("aggression", "B", "Lie in Wait", 1, "13017"),
  entry("aggression", "B", "Melee", 2, "05030"),
  entry("aggression", "B", "Piercing Strike", 2, "04044"),
  entry("aggression", "B", "Surprise Attack", 2, "13014"),
  entry("aggression", "B", "Tac Team", 2, "01056"),
  entry("aggression", "B", "Uppercut", 2, "01054"),
  entry("aggression", "B", '"You\'ll Pay for That!"', 3, "10016"),
  // justice · S-Tier: 21 entries, 35 copies (prints 35, lines sum to 35).
  entry("justice", "S", "Agent Coulson", 0, "08011"),
  entry("justice", "S", "Chance Encounter", 3, "26034"),
  entry("justice", "S", "Clear the Area", 3, "04049"),
  entry("justice", "S", "Concussive Blow", 3, "05031"),
  entry("justice", "S", "Daredevil", 1, "01058"),
  entry("justice", "S", "Determination", 2, "21052"),
  entry("justice", "S", "Eros", 1, "22011"),
  entry("justice", "S", "Global Logistics", 2, "27043"),
  entry("justice", "S", "Heroic Intuition", 2, "01065"),
  entry("justice", "S", "Homeland Intervention", 2, "27042"),
  entry("justice", "S", "Impede", 3, "18016"),
  entry("justice", "S", "Jessica Jones", 1, "01059"),
  entry("justice", "S", "Living Tribunal", 1, "21048"),
  entry("justice", "S", "Monica Chang", 0, "27040"),
  entry("justice", "S", "Sense of Justice", 2, "14030"),
  entry("justice", "S", "Skilled Investigator", 2, "04047"),
  entry("justice", "S", "Spider-Woman", 0, "27041"),
  entry("justice", "S", "The Power of Justice", 2, "01062"),
  entry("justice", "S", "Turn the Tide", 3, "15015"),
  entry("justice", "S", "Wiccan", 1, "15011"),
  entry("justice", "S", "Wraith", 1, "22012"),
  // justice · A-Tier: 19 entries, 40 copies (prints 40, lines sum to 40).
  entry("justice", "A", "Beat Cop", 3, "10029"),
  entry("justice", "A", "Field Agent", 2, "27044"),
  entry("justice", "A", "Foiled!", 3, "09038"),
  entry("justice", "A", "Followed", 3, "03032"),
  entry("justice", "A", "For Justice!", 3, "01060"),
  entry("justice", "A", "Jack Flag", 1, "20011"),
  entry("justice", "A", "Under Surveillance", 3, "06031"),
  entry("justice", "A", "Lay Down the Law", 3, "12031"),
  entry("justice", "A", "Making an Entrance", 3, "20013"),
  entry("justice", "A", "One Way Of Another", 3, "22015"),
  entry("justice", "A", "Quake", 0, "08012"),
  entry("justice", "A", "Sonic Rifle", 3, "20015"),
  entry("justice", "A", "Speed", 1, "15010"),
  entry("justice", "A", "Spider-Man Peter P.", 1, "04045"),
  entry("justice", "A", "Surveillance Team", 2, "01064"),
  entry("justice", "A", '"Think Fast!"', 3, "19031"),
  entry("justice", "A", "Venom Flash T.", 1, "22013"),
  entry("justice", "A", "Quasar", 1, "21047"),
  entry("justice", "A", "Zone Of Silence", 1, "21050"),
  // justice · B-Tier: 16 entries, 46 copies (prints 46, lines sum to 46).
  entry("justice", "B", "Agile Flight", 3, "17029"),
  entry("justice", "B", "Brains Over Brawn", 3, "22018"),
  entry("justice", "B", "Counterintelligence", 3, "08017"),
  entry("justice", "B", "Crisis Averted", 3, "15012"),
  entry("justice", "B", "Great Responsibility", 3, "01061"),
  entry("justice", "B", "Interrogation Room", 2, "01063"),
  entry("justice", "B", "Justice Served", 3, "22014"),
  entry("justice", "B", "Multitasking", 3, "15013"),
  entry("justice", "B", "Pivotal Moment", 3, "18029"),
  entry("justice", "B", "Problem Solvers", 3, "25033"),
  entry("justice", "B", "Running Interference", 3, "13031"),
  entry("justice", "B", "Scare Tactic", 3, "20012"),
  entry("justice", "B", "Spycraft", 3, "08018"),
  entry("justice", "B", "Stealth Strike", 3, "08013"),
  entry("justice", "B", "Swift Retribution", 3, "15014"),
  entry("justice", "B", "Vigilante Training", 2, "23033"),
];

/** The 16 header totals page 14 prints above its buckets, by `PrintedBucketKey`. Four overstate their own lines. */
export const POOL_PRINTED_TOTALS: Readonly<Partial<Record<PrintedBucketKey, number>>> = {
  "basic:S": 23,
  "basic:A": 35,
  "basic:B": 43,
  "basic:C": 44,
  "protection:S": 36,
  "protection:A": 42,
  "protection:B": 46,
  "leadership:S": 38,
  "leadership:A": 48,
  "leadership:B": 50,
  "aggression:S": 35,
  "aggression:A": 38,
  "aggression:B": 46,
  "justice:S": 35,
  "justice:A": 40,
  "justice:B": 46,
};

/** The page's own grand total: the sum of its sixteen headers. */
export const POOL_PRINTED_COPIES = 645;

/** The copies the printed lines actually list: the pool a run starts with. */
export const POOL_LISTED_COPIES = 640;
