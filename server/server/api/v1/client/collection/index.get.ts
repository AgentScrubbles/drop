import { defineClientEventHandler } from "~/server/internal/clients/event-handler";
import userLibraryManager from "~/server/internal/userlibrary";
import { getGameVisibilityFilter } from "~/server/internal/utils/ageRestrictions";

export default defineClientEventHandler(async (h3, { fetchUser }) => {
  const user = await fetchUser();

  const gameFilter = await getGameVisibilityFilter(user.id, user.admin);
  const collections = await userLibraryManager.fetchCollections(
    user.id,
    gameFilter,
  );
  return collections;
});
