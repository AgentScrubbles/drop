import type { Prisma } from "~/prisma/client/client";
import prisma from "~/server/internal/db/database";

/**
 * Hides games that live in a library the user isn't allowed into. A library
 * with no allowed groups is public (visible to everyone); otherwise a user
 * must belong to one of the library's allowed groups. Admins bypass entirely.
 */
export async function getLibraryVisibilityFilter(
  userId: string,
  isAdmin: boolean,
): Promise<Prisma.GameWhereInput | undefined> {
  if (isAdmin) return undefined;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { groups: { select: { id: true } } },
  });
  if (!user) return undefined;

  const userGroupIds = user.groups.map((g) => g.id);

  return {
    library: {
      OR: [
        { allowedGroups: { none: {} } },
        { allowedGroups: { some: { id: { in: userGroupIds } } } },
      ],
    },
  };
}
