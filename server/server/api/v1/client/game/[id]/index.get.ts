import { defineClientEventHandler } from "~/server/internal/clients/event-handler";
import prisma from "~/server/internal/db/database";
import { assertGameVisible } from "~/server/internal/utils/ageRestrictions";

export default defineClientEventHandler(async (h3, { fetchUser }) => {
  const id = getRouterParam(h3, "id");
  if (!id)
    throw createError({ statusCode: 400, statusMessage: "No ID in route" });

  const user = await fetchUser();
  await assertGameVisible(user.id, user.admin, id);

  const game = await prisma.game.findUnique({
    where: {
      id,
    },
  });
  if (!game)
    throw createError({ statusCode: 404, statusMessage: "Game not found" });

  return game;
});
