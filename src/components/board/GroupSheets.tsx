"use client";

import { Check, Plus, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { API_URL } from "@/lib/api";
import {
  groupHref,
  savedName,
  saveName,
  setJoinAs,
  setViewingDemo,
  useSavedGroups,
} from "@/lib/live/local";
import { CURRENCIES, DEFAULT_CURRENCY, guessCurrency, UPI_ID } from "@/lib/money";
import { useGroup } from "@/lib/store";

const EMOJI = ["🍜", "🏕️", "🎉", "⚽", "🎬", "✈️", "🏠", "📚"];

const ROW =
  "flex w-full items-center gap-3 rounded-xl border-[1.5px] px-3 py-2.5 text-left transition-colors duration-150";

function Tile({ emoji }: { emoji: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-ink bg-white text-lg"
    >
      {emoji}
    </span>
  );
}

/** Switch between the groups this browser has joined, the demo, or start a new one. */
export function GroupsSheet({
  onClose,
  onNew,
  onSettings,
}: {
  onClose: () => void;
  onNew: () => void;
  onSettings: () => void;
}) {
  const { group } = useGroup();
  const groups = useSavedGroups();
  const router = useRouter();

  const openGroup = (id: string) => {
    onClose();
    // Not the router: going from one group to another only changes what is
    // after the "#", and the page listens for the browser's own hash change.
    window.location.assign(groupHref(id));
  };
  const openDemo = () => {
    setViewingDemo(true);
    onClose();
    router.push("/");
  };

  return (
    <Sheet
      title="Your groups"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary btn-lg w-full" onClick={onNew}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New group
        </button>
      }
    >
      <ul className="space-y-2">
        {groups.map((g) => {
          const current = g.id === group.id;
          return (
            <li key={g.id}>
              <button
                type="button"
                onClick={() => (current ? onClose() : openGroup(g.id))}
                aria-current={current ? "true" : undefined}
                className={`${ROW} ${current ? "border-ink bg-highlight" : "border-ink/25 bg-white hover:border-ink"}`}
              >
                <Tile emoji={g.emoji} />
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{g.name}</span>
                {current && <Check className="h-4 w-4 shrink-0" aria-label="Open now" />}
              </button>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={() => (group.demo ? onClose() : openDemo())}
            aria-current={group.demo ? "true" : undefined}
            className={`${ROW} ${group.demo ? "border-ink bg-highlight" : "border-ink/25 bg-white hover:border-ink"}`}
          >
            <Tile emoji="🍜" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">Demo board</span>
              <span className="block text-xs text-muted">A sample group to try things on</span>
            </span>
            {group.demo && <Check className="h-4 w-4 shrink-0" aria-label="Open now" />}
          </button>
        </li>
      </ul>
      {groups.length === 0 && (
        <p className="mt-4 text-sm text-muted">
          Start a group and you get a private link to send to your people. No account needed.
        </p>
      )}
      <button type="button" className="btn btn-ghost mt-4 w-full" onClick={onSettings}>
        <Settings className="h-4 w-4" aria-hidden="true" />
        Settings for {group.name}
      </button>
    </Sheet>
  );
}

/** Start a shared group: a name for it, and a name for you. */
export function NewGroupSheet({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [you, setYou] = useState(savedName);
  const [emoji, setEmoji] = useState(EMOJI[0]);
  const [currency, setCurrency] = useState(() => guessCurrency(navigator.language));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const groupName = name.trim();
  const yourName = you.trim();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!groupName || !yourName || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/groups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: groupName, emoji, currency }),
      });
      if (!res.ok) {
        setError(
          res.status === 429
            ? "Too many new groups just now. Try again in a minute."
            : "The group couldn't be started. Try again.",
        );
        setBusy(false);
        return;
      }
      const { id } = (await res.json()) as { id: string };
      saveName(yourName);
      setJoinAs(id, yourName);
      window.location.assign(groupHref(id));
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="New group"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="new-group"
          className="btn btn-primary btn-lg w-full"
          disabled={!groupName || !yourName || busy}
        >
          {busy ? "Starting…" : "Start group"}
        </button>
      }
    >
      <form id="new-group" onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="group-name" className="mb-1 block text-sm font-bold">
            Group name
          </label>
          <input
            id="group-name"
            className="field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="Lake trip"
            autoFocus
            autoComplete="off"
          />
        </div>

        <IconField value={emoji} onChange={setEmoji} />
        <CurrencyField value={currency} onChange={setCurrency} />

        <div>
          <label htmlFor="your-name" className="mb-1 block text-sm font-bold">
            Your name
          </label>
          <input
            id="your-name"
            className="field"
            value={you}
            onChange={(e) => setYou(e.target.value)}
            maxLength={40}
            placeholder="Sam"
            autoComplete="given-name"
          />
          <p className="mt-1 text-xs text-muted">How the group sees you. No account needed.</p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border-[1.5px] border-danger bg-blush px-3 py-2 text-sm">
            {error}
          </p>
        )}
      </form>
    </Sheet>
  );
}

function CurrencyField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <div>
      <label htmlFor="group-currency" className="mb-1 block text-sm font-bold">
        Currency
      </label>
      <select id="group-currency" className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {CURRENCIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.name} ({c.symbol.trim()})
          </option>
        ))}
      </select>
      <p className="mt-1 text-xs text-muted">Used for split costs and chip-ins.</p>
    </div>
  );
}

function IconField({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  const options = EMOJI.includes(value) ? EMOJI : [value, ...EMOJI.slice(0, 7)];
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-bold">Icon</legend>
      <div className="grid grid-cols-8 gap-1.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            aria-label={`Icon ${option}`}
            onClick={() => onChange(option)}
            className={`flex aspect-square items-center justify-center rounded-xl border-[1.5px] text-xl transition-colors duration-150 ${
              value === option ? "border-ink bg-highlight shadow-hard-sm" : "border-ink/25 bg-white hover:border-ink"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** The group's name, icon and currency, and your own UPI ID for being paid. */
export function GroupSettingsSheet({ onClose }: { onClose: () => void }) {
  const { group, me, dispatch, toast } = useGroup();
  const mine = group.members.find((m) => m.id === me);
  const [name, setName] = useState(group.name);
  const [emoji, setEmoji] = useState(group.emoji);
  const [currency, setCurrency] = useState(group.currency ?? DEFAULT_CURRENCY);
  const [upi, setUpi] = useState(mine?.upi ?? "");
  const upiId = upi.trim();
  const badUpi = upiId !== "" && !UPI_ID.test(upiId);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || badUpi) return;
    dispatch({ type: "group.set", name: name.trim(), emoji, currency });
    if (upiId !== (mine?.upi ?? "")) dispatch({ type: "member.upi", upi: upiId });
    toast("Saved.");
    onClose();
  };

  return (
    <Sheet
      title="Group settings"
      onClose={onClose}
      footer={
        <button type="submit" form="group-settings" className="btn btn-primary btn-lg w-full" disabled={!name.trim() || badUpi}>
          Save
        </button>
      }
    >
      <form id="group-settings" onSubmit={save} className="space-y-4">
        <div>
          <label htmlFor="settings-name" className="mb-1 block text-sm font-bold">
            Group name
          </label>
          <input id="settings-name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="off" />
        </div>
        <IconField value={emoji} onChange={setEmoji} />
        <CurrencyField value={currency} onChange={setCurrency} />
        {currency === "INR" && (
          <div>
            <label htmlFor="settings-upi" className="mb-1 block text-sm font-bold">
              Your UPI ID (optional)
            </label>
            <input
              id="settings-upi"
              className="field"
              value={upi}
              onChange={(e) => setUpi(e.target.value)}
              maxLength={120}
              placeholder="name@bank"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={badUpi}
              aria-describedby="settings-upi-help"
            />
            <p id="settings-upi-help" className={`mt-1 text-xs ${badUpi ? "font-semibold text-danger" : "text-muted"}`}>
              {badUpi
                ? "That doesn't look like a UPI ID. It should read like name@bank."
                : "Lets people pay you from a split or a chip-in. Everyone in this group can see it."}
            </p>
          </div>
        )}
      </form>
    </Sheet>
  );
}
