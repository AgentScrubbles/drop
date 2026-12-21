import { defineClientEventHandler } from "~/server/internal/clients/event-handler";
import userLibraryManager from "~/server/internal/userlibrary";
import { getGameVisibilityFilter } from "~/server/internal/utils/ageRestrictions";

export default defineClientEventHandler(async (h3, { fetchUser }) => {
  const user = await fetchUser();

  const gameFilter = await getGameVisibilityFilter(user.id, user.admin);
  const collection = await userLibraryManager.fetchLibrary(user.id, gameFilter);

  return collection;
});
