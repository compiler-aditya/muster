import type { Action } from "./reducer";
import { pollLeaders, waitingOn, whenBest } from "./selectors";
import type { Group } from "./types";

const CANNED_ANSWERS = [
  "Honestly? The garlic naan from last Friday",
  "That mango sticky rice, still thinking about it",
  "Leftover pizza at midnight counts, right?",
];

/**
 * Demo only: after a nudge, one of the nudged people "replies", so you can
 * watch a nudge turn into an answer. Real groups get real replies instead.
 */
export function simulatedReplies(group: Group, nudgedCardIds: string[], now: number): Action[] {
  const actions: Action[] = [];
  nudgedCardIds.forEach((cardId, i) => {
    const card = group.cards.find((c) => c.id === cardId);
    if (!card) return;
    const replier = waitingOn(card, group.members).find((m) => m.id !== group.youId);
    if (!replier) return;
    const meta = { actor: replier.id, at: now };

    if (card.kind === "poll") {
      const optionId = pollLeaders(card)[0]?.id ?? card.options[0]?.id;
      if (optionId) actions.push({ ...meta, type: "poll.vote", cardId, optionId });
    } else if (card.kind === "when") {
      const slotId = whenBest(card)?.id ?? card.slots[0]?.id;
      if (slotId) actions.push({ ...meta, type: "when.toggle", cardId, slotId });
    } else if (card.kind === "rsvp") {
      actions.push({ ...meta, type: "rsvp.set", cardId, value: "in" });
    } else if (card.kind === "question") {
      actions.push({
        ...meta,
        type: "question.answer",
        cardId,
        text: CANNED_ANSWERS[i % CANNED_ANSWERS.length],
      });
    }
  });
  return actions;
}
