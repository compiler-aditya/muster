"use client";

import { Copy, MessageCircle, Send, Share2 } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { telegramUrl, whatsappUrl, withLink, type ChatMessage } from "@/lib/share";
import { useGroup } from "@/lib/store";

export interface ShareChoice {
  id: string;
  /** Shown on the switch when there is more than one thing to send. */
  label: string;
  message: ChatMessage;
  /** Where the link goes, starting at "/". */
  path: string;
}

const TARGET =
  "flex min-h-12 items-center justify-center gap-2 rounded-xl border-[1.5px] border-ink bg-white px-3 text-sm font-bold shadow-hard-sm transition-colors duration-150 hover:bg-highlight active:translate-x-px active:translate-y-px active:shadow-none";

/**
 * Send something to the group chat: the message as it will read, then where
 * to send it. WhatsApp and Telegram open with the message ready and let you
 * pick the chat. "More" is the phone's own share menu, for everything else.
 */
export function ShareSheet({
  title,
  choices,
  onClose,
}: {
  title: string;
  choices: ShareChoice[];
  onClose: () => void;
}) {
  const { group, toast } = useGroup();
  const [chosen, setChosen] = useState(choices[0].id);
  const choice = choices.find((c) => c.id === chosen) ?? choices[0];
  const url = `${window.location.origin}${choice.path}`;
  const text = withLink(choice.message, url);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Copied. Paste it in the chat.");
    } catch {
      toast("Couldn't copy. Select the message and copy it by hand.");
    }
  };

  const more = async () => {
    try {
      await navigator.share({ text });
    } catch {
      // Closed without sharing. Nothing to do.
    }
  };

  return (
    <Sheet title={title} onClose={onClose}>
      {choices.length > 1 && (
        <div className="mb-3 flex rounded-xl border-[1.5px] border-ink bg-white p-1" role="tablist" aria-label="What to send">
          {choices.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={c.id === choice.id}
              onClick={() => setChosen(c.id)}
              className={`min-h-10 flex-1 rounded-lg px-2 text-sm font-semibold transition-colors duration-150 ${
                c.id === choice.id ? "bg-ink text-white" : "hover:bg-ink/[0.06]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted">The message</p>
      <p className="select-all whitespace-pre-wrap break-words rounded-xl border-[1.5px] border-ink bg-white px-3 py-2.5 text-sm">
        {text}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <a href={whatsappUrl(choice.message, url)} target="_blank" rel="noopener noreferrer" className={TARGET}>
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          WhatsApp
        </a>
        <a href={telegramUrl(choice.message, url)} target="_blank" rel="noopener noreferrer" className={TARGET}>
          <Send className="h-4 w-4" aria-hidden="true" />
          Telegram
        </a>
        <button type="button" onClick={copy} className={TARGET}>
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copy
        </button>
        {canShare && (
          <button type="button" onClick={more} className={TARGET}>
            <Share2 className="h-4 w-4" aria-hidden="true" />
            More
          </button>
        )}
      </div>

      <p className="mt-4 text-sm text-muted">
        {group.demo
          ? "This is the demo, so the link opens the demo. Start a group to send links your people can answer."
          : "Anyone who opens the link can answer. No account needed."}
      </p>
    </Sheet>
  );
}
