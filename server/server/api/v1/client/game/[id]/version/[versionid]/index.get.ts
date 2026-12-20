import { defineClientEventHandler } from "~/server/internal/clients/event-handler";
import prisma from "~/server/internal/db/database";
import { assertGameVisible } from "~/server/internal/utils/ageRestrictions";

export default defineClientEventHandler(async (h3, { fetchUser }) => {
  const id = getRouterParam(h3, "id");
  const version = getRouterParam(h3, "versionid");
  if (!id || !version)
    throw createError({
      statusCode: 400,
      statusMessage: "Missing id or version in route params",
    });

  const user = await fetchUser();
  await assertGameVisible(user.id, user.admin, id);

  const gameVersion = await prisma.gameVersion.findUnique({
    where: {
      versionId: version,
    },
    include: {
      launches: {
        include: {
          emulator: {
            include: {
              gameVersion: {
                select: {
                  game: {
                    select: {
                      id: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
      setups: true,
    },
  });

  if (!gameVersion)
    throw createError({
      statusCode: 404,
      statusMessage: "Game version not found",
    });

  const gameVersionMapped = {
    ...gameVersion,
    launches: gameVersion.launches.map((launch) => ({
      ...launch,
      emulator: launch.emulator
        ? {
            ...launch.emulator,
            gameVersion: undefined,
            gameId: launch.emulator.gameVersion.game.id,
          }
        : undefined,
    })),
  };

  return gameVersionMapped;
});
