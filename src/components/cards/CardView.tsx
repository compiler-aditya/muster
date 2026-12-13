"use client";

import type { Card } from "@/lib/types";
import { CardShell } from "./CardShell";
import { PollBody, WheelBody, WhenBody } from "./decide";
import { BringBody, CountdownBody, ItineraryBody, RsvpBody, SplitBody, TodosBody } from "./plan";
import { CheckinBody, NoteBody, PhotosBody, QuestionBody } from "./touch";

function Body({ card }: { card: Card }) {
  switch (card.kind) {
    case "poll":
      return <PollBody card={card} />;
    case "when":
      return <WhenBody card={card} />;
    case "wheel":
      return <WheelBody card={card} />;
    case "rsvp":
      return <RsvpBody card={card} />;
    case "countdown":
      return <CountdownBody card={card} />;
    case "bring":
      return <BringBody card={card} />;
    case "todos":
      return <TodosBody card={card} />;
    case "itinerary":
      return <ItineraryBody card={card} />;
    case "split":
      return <SplitBody card={card} />;
    case "note":
      return <NoteBody card={card} />;
    case "question":
      return <QuestionBody card={card} />;
    case "checkin":
      return <CheckinBody card={card} />;
    case "photos":
      return <PhotosBody card={card} />;
  }
}

/** Draws any card. `bare` drops the pin and the "needs you" flag. */
export function CardView({
  card,
  onOpen,
  bare,
}: {
  card: Card;
  onOpen?: () => void;
  bare?: boolean;
}) {
  return (
    <CardShell card={card} onOpen={onOpen} bare={bare}>
      <Body card={card} />
    </CardShell>
  );
}
