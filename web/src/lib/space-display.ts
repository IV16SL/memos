const UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const LONG_CUSTOM_UID_LENGTH = 18;

export const extractSpaceUidFromName = (name: string): string => name.split("/").at(-1) ?? "";

// Sorts spaces by a saved order of space names. Spaces listed in the order
// come first, in that sequence; spaces missing from the order keep their
// relative (server) order after the listed ones. Names in the order that no
// longer match a space are ignored.
export const sortSpacesByOrder = <T extends { name: string }>(spaces: readonly T[], order: readonly string[]): T[] => {
  const rank = new Map(order.map((name, index) => [name, index]));
  return [...spaces].sort((a, b) => {
    const aRank = rank.get(a.name);
    const bRank = rank.get(b.name);
    if (aRank !== undefined && bRank !== undefined) {
      return aRank - bRank;
    }
    if (aRank !== undefined) {
      return -1;
    }
    if (bRank !== undefined) {
      return 1;
    }
    return 0;
  });
};

export const getDuplicateSpaceTitles = (spaces: readonly { title: string }[]): ReadonlySet<string> => {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const space of spaces) {
    if (seen.has(space.title)) {
      duplicates.add(space.title);
    } else {
      seen.add(space.title);
    }
  }

  return duplicates;
};

export const formatSpaceUidForDisplay = (name: string): string => {
  const uid = extractSpaceUidFromName(name);
  if (UUID_PATTERN.test(uid)) {
    return `${uid.slice(0, 8)}…`;
  }
  if (uid.length > LONG_CUSTOM_UID_LENGTH) {
    return `${uid.slice(0, 8)}…${uid.slice(-6)}`;
  }
  return uid;
};
