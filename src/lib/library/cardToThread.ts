import type { LibraryThread } from "./api";
import type { UserCard } from "../../types/home";

// Adapts a UserCard (prompt/moment payload) into the LibraryThread
// shape StoryRow renders. Shared between Interactions and Bookmarks so
// the two surfaces stay in lockstep — previously Bookmarks only surfaced
// the author in the avatar stack because it hadn't been updated when
// Interactions added the author + shareWith dedup logic.
//
// Callers pin `isBookmarked` where they need to override the card-level
// value (e.g. the Bookmarks tab, where every row is by definition a
// bookmark regardless of what the payload says).
export function cardToThread(card: UserCard): LibraryThread {
  // Participants = author + everyone the card was shared with, deduped
  // by _id so the author doesn't double up when they're also in the
  // shareWith list (common on Sent prompts).
  const people: LibraryThread["people"] = [];
  const seen = new Set<string>();
  if (card.author?._id) {
    people.push({
      _id: card.author._id,
      firstName: card.author.firstName,
      lastName: card.author.lastName,
      profilePicture: card.author.profilePicture,
    });
    seen.add(card.author._id);
  }
  for (const p of card.shareWith ?? []) {
    if (!p || !p._id || seen.has(p._id)) continue;
    people.push({
      _id: p._id,
      firstName: p.firstName,
      lastName: p.lastName,
      profilePicture: p.profilePicture,
    });
    seen.add(p._id);
  }
  return {
    _id: card._id,
    promptCard: {
      _id: card._id,
      title: card.title,
      content: card.content,
      imageUrl: card.imageUrl,
    },
    latestStory: null,
    people,
    totalPeople: people.length,
    isBookmarked: !!card.isBookmarked,
    displayDate: card.createdAt,
    latestActivity: card.updatedAt ?? card.createdAt,
  };
}
