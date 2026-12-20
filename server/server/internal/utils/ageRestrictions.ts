import type { Prisma } from "~/prisma/client/client";
import prisma from "~/server/internal/db/database";
import { getLibraryVisibilityFilter } from "./libraryRestrictions";

export async function getAgeRestrictionFilter(
  userId: string,
  isAdmin: boolean,
): Promise<Prisma.GameWhereInput | undefined> {
  if (isAdmin) return undefined;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      groups: {
        select: {
          bannedAgeRatings: {
            select: {
              organization: true,
              rating: true,
            },
          },
        },
      },
    },
  });

  if (!user) return undefined;

  const allBanned = user.groups.flatMap((g) => g.bannedAgeRatings);
  if (allBanned.length === 0) return undefined;

  // Deduplicate across groups
  const seen = new Set<string>();
  const bannedPairs = allBanned.filter((bp) => {
    const key = `${bp.organization}:${bp.rating}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    AND: [
      { ageRatings: { some: {} } },
      {
        NOT: {
          ageRatings: {
            some: {
              OR: bannedPairs.map((bp) => ({
                organization: bp.organization,
                rating: bp.rating,
              })),
            },
          },
        },
      },
    ],
  };
}

/**
 * Leaves out games carrying any tag the user chose to hide. Applies to admins
 * too: it's the user's own preference, not a restriction placed on them.
 */
export async function getHiddenTagFilter(
  userId: string,
): Promise<Prisma.GameWhereInput | undefined> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { hiddenTags: { select: { id: true } } },
  });
  const ids = user?.hiddenTags.map((t) => t.id) ?? [];
  if (ids.length === 0) return undefined;
  return { tags: { none: { id: { in: ids } } } };
}

/**
 * Everything that decides whether a game shows up in a user's game lists:
 * their groups' banned age ratings, their own hidden tags, and whether they're
 * allowed into the game's library. Wrapped in AND so it can be spread next to
 * other filters without overwriting their keys.
 */
export async function getGameVisibilityFilter(
  userId: string,
  isAdmin: boolean,
): Promise<Prisma.GameWhereInput | undefined> {
  const filters = [
    await getAgeRestrictionFilter(userId, isAdmin),
    await getHiddenTagFilter(userId),
    await getLibraryVisibilityFilter(userId, isAdmin),
  ].filter((f) => f !== undefined);
  if (filters.length === 0) return undefined;
  return { AND: filters };
}

/**
 * Guards a single game by id: throws 404 (not 403, to keep restricted games
 * completely unknown) when the user can't see it. Admins always pass. Use on
 * every endpoint that takes a gameId directly, not just list queries.
 */
export async function assertGameVisible(
  userId: string,
  isAdmin: boolean,
  gameId: string,
): Promise<void> {
  const filter = await getGameVisibilityFilter(userId, isAdmin);
  if (!filter) return;
  const allowed = await prisma.game.count({
    where: { id: gameId, ...filter },
  });
  if (allowed === 0)
    throw createError({ statusCode: 404, statusMessage: "Game not found" });
}

/**
 * Same guard, but resolves the owning game from a version id first. Used by the
 * manifest/version download endpoints that only receive a versionId.
 */
export async function assertVersionVisible(
  userId: string,
  isAdmin: boolean,
  versionId: string,
): Promise<void> {
  const version = await prisma.gameVersion.findUnique({
    where: { versionId },
    select: { gameId: true },
  });
  if (!version)
    throw createError({
      statusCode: 404,
      statusMessage: "Game version not found",
    });
  await assertGameVisible(userId, isAdmin, version.gameId);
}
