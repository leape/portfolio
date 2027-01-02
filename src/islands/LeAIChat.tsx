import { useEffect, useId, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import { Button } from '@leape/design-system/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@leape/design-system/ui/dialog';
import { Icon } from '@leape/design-system/ui/icon';
import { IconButton } from '@leape/design-system/ui/icon-button';
import { Input } from '@leape/design-system/ui/input';
import { Loader } from '@leape/design-system/ui/loader';
import WithTooltip from './ui/WithTooltip';
import { COMMAND_EVENT, findEgg, readPlayState, resetEggs, type PlayCommand } from '../lib/play';
import { EGGS } from '../lib/play/state';
import {
  LOGO_STEPS,
  commandCopy,
  commandSuggestions,
  clueAnswer,
  eggsAnswer,
  isEggsAnswer,
  NO_TIPS,
  matchCommand,
  replyChips,
  nextLogoStep,
  undoKeys,
} from '../lib/play/commands';
import { ArrowUp, LayoutGrid, User, X } from '@leape/design-system/icons';
import { useMotionLevel } from '@leape/design-system/motion';
import {
  match,
  related,
  search,
  suggest,
  type Lang,
  type MatchEntry,
  type SearchDoc,
} from '../lib/leai/match';
import { countQuestion, sendQuestion, type StatsVia } from '../lib/leai/stats';

export type ChatAnswer = {
  id: string;
  question: string;
  /** Shorter chip text for narrow screens (R2.9); the question stays the accessible name. */
  short?: string;
  /** Answered when asked, never offered as a chip (catalogue Nr. 43, Lea 24.12.2026). */
  outOfScope?: boolean;
  /** Other ways to ask, used by the matcher. */
  variants: string[];
  answer: string;
  links: { label: string; href: string }[];
  followUps: string[];
};

export type ChatSuggestion = {
  id: string;
  label: string;
  /** Shorter label for narrow screens (R2.9). */
  short?: string;
  /** Fallback without JavaScript (Requirement 13.5). */
  href: string;
};

/** A topic of the overview ("Alle Themen") with its questions, in order. */
export type ChatTopic = { id: string; label: string; questions: string[] };

export type ChatLabels = {
  name: string;
  formLabel: string;
  placeholder: string;
  /** Shorter placeholder for narrow screens (L2). */
  placeholderShort: string;
  /** Replaces the field on touch devices in landscape: questions through the chips only. */
  rotateHint: string;
  submit: string;
  note: string;
  suggestions: string;
  related: string;
  typingSuggestions: string;
  greeting: string;
  choices: string;
  typing: string;
  found: string;
  close: string;
  you: string;
  /** Short hint before the entry chips ("z. B."). */
  examplesHint: string;
  allTopics: string;
  pickTopic: string;
  /** Intro of a topic's questions; "{topic}" is replaced by the topic label. */
  topicIntro: string;
  /** Screen-reader hint after external links ("öffnet in neuem Tab"). */
  newTab: string;
  /** Button under an unknown question that sends it to Lea (design.md, "Nutzungszählung"). */
  sendQuestion: string;
  /** What is sent and why, next to the button. */
  sendHint: string;
  sent: string;
  sendFailed: string;
};

import { OPEN_EVENT, type OpenDetail } from '../lib/leai/events';
import { revealEmails } from '../lib/email';
import { externalAttrs, isExternal } from '../lib/external';
export { OPEN_EVENT };

const EMPTY_ANSWER: ChatAnswer = {
  id: 'unknown',
  question: '',
  variants: [],
  answer: '',
  links: [],
  followUps: [],
};
const NO_ANSWERS: ChatAnswer[] = [];
const NO_TOPICS: ChatTopic[] = [];
/** Real contact address in the answer text and links (hidden in the static HTML). */
const revealAnswer = (answer: ChatAnswer): ChatAnswer => ({
  ...answer,
  answer: revealEmails(answer.answer),
  links: answer.links.map((link) => ({ ...link, href: revealEmails(link.href) })),
});

type Props = {
  /**
   * prompt: the field and suggestions on the home page; opens the dialog via OPEN_EVENT.
   * launcher: the chat button in the navigation rail, owning the one chat dialog.
   */
  mode: 'prompt' | 'launcher';
  /** Link target of the launcher without JavaScript: /[lang]/ask/. */
  launcherLabel?: string | undefined;
  lang: Lang;
  /** Optimised URL of Lea's profile picture, shown as LeAI's avatar. */
  avatar: string;
  /** Target of the form without JavaScript: /[lang]/ask/. */
  action: string;
  labels: ChatLabels;
  suggestions: ChatSuggestion[];
  answers?: ChatAnswer[] | undefined;
  unknown?: ChatAnswer | undefined;
  /** All site content, searched when no prepared answer fits. */
  docs?: SearchDoc[] | undefined;
  topics?: ChatTopic[] | undefined;
};

type Message =
  | { key: number; from: 'user'; text: string }
  | {
      key: number;
      from: 'leai';
      answer: ChatAnswer;
      related?: string[];
      /** The visitor's question when LeAI could not answer it; it may be sent to Lea. */
      unanswered?: string;
    }
  | { key: number; from: 'choices'; ids: string[] }
  | { key: number; from: 'topics' }
  | { key: number; from: 'topic'; id: string };

/** A message before it gets its key (Omit per union member). */
type NewMessage = Message extends infer M ? (M extends Message ? Omit<M, 'key'> : never) : never;

type SendState = 'sending' | 'sent' | 'failed';

/** Narrow screens get the short placeholder (L2). False on the server and first render. */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 29.99rem)');
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return narrow;
}

/**
 * Touch devices in landscape (Lea, 30.12.2026, iPad): the on-screen keyboard leaves too little
 * height to read answers, so the chat works through the chips only. A key press without the
 * field means a hardware keyboard; then the field comes back for the session.
 */
function useTouchLandscape(): boolean {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(
      '(hover: none) and (pointer: coarse) and (orientation: landscape)',
    );
    const update = () => setMatch(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return match;
}

/**
 * Chip text: on narrow screens the short label is shown and the full question stays the
 * accessible name, hidden like the long placeholder (R2.9).
 */
function ChipLabel({ label, short }: { label: string; short?: string | undefined }) {
  if (!short || short === label) return <span className="suggestion-chip__label">{label}</span>;
  return (
    <>
      <span className="suggestion-chip__long">{label}</span>
      <span className="suggestion-chip__short" aria-hidden="true">
        {short}
      </span>
    </>
  );
}

/** Time "typing" before an answer: longer answers take a little longer. */
function typingDelay(answer: string, level: 'full' | 'reduced' | 'off'): number {
  if (level === 'off') return 250;
  return Math.min(500 + answer.length * 4, 1400);
}

/**
 * LeAI chat (Requirement 13). Server and first client render are the plain GET form with
 * suggestion links, so the page works without JavaScript. After hydration the field is
 * a button that opens the chat in a modal dialog (on click or key press, never on focus:
 * WCAG 3.2.1); suggestions start the chat. In the chat LeAI matches free questions to
 * prepared answers, suggests fitting questions while typing and after each answer, and
 * shows a typing indicator before it answers.
 */
export default function LeAIChat({
  mode,
  launcherLabel,
  lang,
  avatar,
  action,
  labels,
  suggestions,
  answers: hiddenAnswers = NO_ANSWERS,
  unknown: hiddenUnknown = EMPTY_ANSWER,
  docs = [],
  topics = NO_TOPICS,
}: Props) {
  // The props carry the contact address in its hidden form (LeAI.astro, spam protection).
  const answers = useMemo(() => hiddenAnswers.map(revealAnswer), [hiddenAnswers]);
  const unknown = useMemo(() => revealAnswer(hiddenUnknown), [hiddenUnknown]);
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  /** Answer ids already asked, marked when the question is sent, not when answered. */
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set());
  /** Sending state of unanswered questions, by message key. */
  const [sending, setSending] = useState<Readonly<Record<number, SendState>>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const pendingHref = useRef<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  /** Easter egg "detach instance": the chat without its styling, until undone or closed. */
  const [detached, setDetached] = useState(false);
  /** Easter egg FAQ: which tips were given, and whether another one exists. */
  const tipMemory = useRef(NO_TIPS);
  const [moreTips, setMoreTips] = useState(false);
  const [hasClue, setHasClue] = useState(false);
  const nextKey = useRef(0);
  const noteId = useId();
  const level = useMotionLevel();
  const narrow = useNarrow();
  const placeholder = narrow ? labels.placeholderShort : labels.placeholder;
  const touchLandscape = useTouchLandscape();
  const [hardwareKeys, setHardwareKeys] = useState(false);
  const chipsOnly = touchLandscape && !hardwareKeys;

  // A printable key while the field is hidden comes from a hardware keyboard: show the field
  // and keep the typed character.
  useEffect(() => {
    if (!open || !chipsOnly) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      setDraft((current) => current + event.key);
      setHardwareKeys(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, chipsOnly]);
  useEffect(() => {
    if (hardwareKeys) inputRef.current?.focus();
  }, [hardwareKeys]);

  useEffect(() => setHydrated(true), []);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  // Closing the chat reattaches it; Cmd/Ctrl+Z undoes the detach while it is open.
  useEffect(() => {
    if (!open) setDetached(false);
  }, [open]);
  useEffect(() => {
    if (!detached) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        setDetached(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [detached]);

  // On-screen keyboards (iPad, phones) cover the layout viewport without resizing it. While
  // the chat is open, the dialog follows the visual viewport (site.css .chat), so the field
  // and suggestions stay above the keyboard (Lea, 30.12.2026). Pinch zoom is left alone.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) return;
    const root = document.documentElement.style;
    let lastHeight = viewport.height;
    const update = () => {
      if (viewport.scale > 1.01) return;
      root.setProperty('--chat-viewport-height', `${viewport.height}px`);
      root.setProperty('--chat-viewport-top', `${viewport.offsetTop}px`);
      // Low visible area (landscape tablets and phones with the keyboard open): compact chat,
      // so the messages keep room to read (Lea, 30.12.2026).
      document.documentElement.toggleAttribute('data-chat-compact', viewport.height < 480);
      // The log got lower (keyboard opened): keep the newest message in view.
      const log = endRef.current?.parentElement;
      if (log && viewport.height < lastHeight) log.scrollTop = log.scrollHeight;
      lastHeight = viewport.height;
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      root.removeProperty('--chat-viewport-height');
      root.removeProperty('--chat-viewport-top');
      document.documentElement.removeAttribute('data-chat-compact');
    };
  }, [open]);

  // Touch scroll lock: iOS scrolls the page behind the dialog despite overflow: hidden (Lea,
  // 30.12.2026). While the chat is open, a swipe only scrolls the message log or the
  // suggestion row, and the log does not hand the swipe on at its ends. Pinch zoom stays.
  useEffect(() => {
    if (!open) return;
    let startY = 0;
    const onStart = (event: TouchEvent) => {
      startY = event.touches[0]?.clientY ?? 0;
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (event.touches.length > 1 || !touch || !event.cancelable) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('.chat .prompt__suggestions')) return;
      const log = target?.closest<HTMLElement>('.chat__log');
      if (!log) {
        event.preventDefault();
        return;
      }
      // iOS decides on the first move whether the gesture scrolls; that move often has no
      // distance yet. Deciding then blocked every swipe in the log (Lea, 30.12.2026, iPad).
      const distance = touch.clientY - startY;
      if (distance === 0) return;
      const down = distance > 0;
      const atTop = log.scrollTop <= 0;
      const atEnd = log.scrollTop + log.clientHeight >= log.scrollHeight - 1;
      if ((down && atTop) || (!down && atEnd)) event.preventDefault();
    };
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    // iOS still scrolls the page under overflow: hidden, mostly with the keyboard open; a
    // fixed body has nothing to scroll. Touch devices only, the position is restored on close.
    const body = document.body.style;
    const fixBody = window.matchMedia('(pointer: coarse)').matches;
    const y = window.scrollY;
    if (fixBody) {
      Object.assign(body, { position: 'fixed', top: `-${y}px`, left: '0', right: '0' });
    }
    return () => {
      if (fixBody) {
        Object.assign(body, { position: '', top: '', left: '', right: '' });
        window.scrollTo({ top: y, behavior: 'instant' });
      }
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
    };
  }, [open]);

  // Keep the newest message or the typing indicator in view.
  useEffect(() => {
    endRef.current?.scrollIntoView({
      block: 'end',
      behavior: level === 'full' ? 'smooth' : 'auto',
    });
  }, [messages, typing, level]);

  /** Compact chat with the on-screen keyboard open (the visual viewport is clearly lower). */
  const keyboardCompact = () =>
    document.documentElement.hasAttribute('data-chat-compact') &&
    (window.visualViewport?.height ?? window.innerHeight) < window.innerHeight * 0.85;
  /** Back to the field after a chip; in the compact chat with the keyboard open, the keyboard
   *  closes instead, so the answer gets the whole height (Lea, 30.12.2026, iPad landscape). */
  const refocus = () => {
    if (keyboardCompact()) inputRef.current?.blur();
    else inputRef.current?.focus();
  };

  const byId = useMemo(() => new Map(answers.map((a) => [a.id, a])), [answers]);
  const entries = useMemo<MatchEntry[]>(
    () => answers.map((a) => ({ id: a.id, phrases: [a.question, ...a.variants] })),
    [answers],
  );
  /** Questions LeAI may offer: everything except the out-of-scope answers. */
  const offerable = useMemo(
    () => entries.filter((e) => !byId.get(e.id)?.outOfScope),
    [entries, byId],
  );
  const isOffered = (id: string) => byId.has(id) && !byId.get(id)?.outOfScope;

  const lastAnswer = [...messages].reverse().find((m) => m.from === 'leai');

  const push = (message: NewMessage) =>
    setMessages((current) => [...current, { ...message, key: nextKey.current++ } as Message]);

  /** Shows the question, then the typing indicator, then the reply. */
  function respond(question: string, reply: NewMessage, text: string, after?: () => void) {
    window.clearTimeout(timer.current);
    push({ from: 'user', text: question });
    setTyping(true);
    if (reply.from === 'leai') setAsked((current) => new Set(current).add(reply.answer.id));
    timer.current = window.setTimeout(
      () => {
        setTyping(false);
        push(reply);
        after?.();
      },
      typingDelay(text, level),
    );
  }

  /**
   * Secret commands (src/lib/play/commands.ts). In play mode they act, otherwise LeAI hints
   * at the egg in the settings. Not counted in the usage statistics. True when handled.
   */
  function askCommand(text: string): boolean {
    const step = Number(document.documentElement.dataset['logoStep'] ?? 0);
    const latest = messages[messages.length - 1];
    const afterEggs = latest?.from === 'leai' && isEggsAnswer(latest.answer.id);
    const tipped = tipMemory.current.told.at(-1);
    const id = matchCommand(text, step > 0, detached, afterEggs, tipped);
    if (!id) return false;
    const copy = commandCopy(lang);
    const say = (answerText: string, after?: () => void) =>
      respond(
        text,
        {
          from: 'leai',
          answer: {
            id: `play-${id}`,
            question: text,
            variants: [],
            answer: answerText,
            links: [],
            followUps: [],
          },
        },
        answerText,
        after,
      );
    if (id === 'reset') {
      if (!readPlayState().on) {
        say(copy.hint);
        return true;
      }
      resetEggs();
      tipMemory.current = NO_TIPS;
      setMoreTips(true);
      say(copy.reset);
      return true;
    }
    // The FAQ answers with and without play mode.
    if (id === 'eggs' || id === 'tip' || id === 'clue') {
      const reply =
        id === 'clue'
          ? clueAnswer(readPlayState(), tipMemory.current, lang)
          : eggsAnswer(readPlayState(), tipMemory.current, lang, id === 'tip');
      tipMemory.current = reply.memory;
      setMoreTips(reply.moreTips);
      setHasClue(reply.hasClue);
      say(reply.text);
      return true;
    }
    if (!readPlayState().on) {
      say(copy.hint);
      return true;
    }
    // The chat stays open: the rail with the logo shows next to the dialog.
    const logoTo = (next: number) =>
      window.dispatchEvent(
        new CustomEvent<PlayCommand>(COMMAND_EVENT, { detail: { id: 'bigger', step: next } }),
      );
    if (id === 'smaller') {
      if (step > 0) say(copy.smaller, () => logoTo(0));
      else say(copy.alreadySmall);
    } else if (id === 'keep') {
      say(copy.keep);
    } else if (id === 'attach') {
      say(copy.attach, () => setDetached(false));
    } else if (id === 'bigger') {
      if (step >= LOGO_STEPS) {
        say(copy.biggest);
        return true;
      }
      const next = nextLogoStep(step);
      say(copy.bigger[next - 1] ?? copy.bigger[2], () => {
        findEgg('bigger');
        logoTo(next);
      });
    } else {
      say(copy.detach, () => {
        setDetached(true);
        findEgg('detach');
      });
    }
    return true;
  }

  function askId(id: string, via: StatsVia) {
    const answer = byId.get(id);
    if (!answer) return;
    countQuestion('answer', lang, via, id);
    respond(answer.question, { from: 'leai', answer }, answer.answer);
  }

  async function sendUnanswered(key: number, text: string) {
    setSending((current) => ({ ...current, [key]: 'sending' }));
    const ok = await sendQuestion(text, lang);
    setSending((current) => ({ ...current, [key]: ok ? 'sent' : 'failed' }));
    // The button gives way to the confirmation; keep focus in the chat.
    if (ok) inputRef.current?.focus();
  }

  /** "Alle Themen": the topic overview as LeAI's reply. */
  function showTopics() {
    respond(labels.allTopics, { from: 'topics' }, labels.pickTopic);
  }

  function showTopic(id: string) {
    const topic = topics.find((t) => t.id === id);
    if (topic) respond(topic.label, { from: 'topic', id }, labels.topicIntro);
  }

  function askFree(text: string) {
    if (askCommand(text)) return;
    // Out-of-scope answers take part in the match, so "Gehalt" gets its pointer to the
    // e-mail before the site search could return a random hit (catalogue Nr. 43).
    const result = match(text, entries, lang);
    const choices = result.kind === 'choices' ? result.ids.filter(isOffered) : [];
    if (result.kind === 'choices' && choices.length === 0) {
      // Only out-of-scope answers fit: give the best of them instead of offering it as a chip.
      const answer = byId.get(result.ids[0] ?? '') ?? unknown;
      countQuestion(answer === unknown ? 'unknown' : 'answer', lang, 'typed', answer.id);
      respond(text, { from: 'leai', answer }, answer.answer);
    } else if (result.kind === 'answer') {
      const answer = byId.get(result.id) ?? unknown;
      countQuestion(answer === unknown ? 'unknown' : 'answer', lang, 'typed', answer.id);
      respond(text, { from: 'leai', answer }, answer.answer);
    } else if (result.kind === 'choices') {
      countQuestion('choices', lang, 'typed');
      respond(text, { from: 'choices', ids: choices }, labels.choices);
    } else {
      // Not answerable directly: offer the closest questions inside the bubble, or the
      // general follow-ups of the fallback when nothing is close (Input Lea 20.12.2026).
      const close = related(text, offerable, lang);
      const found = search(text, docs, lang);
      if (found.length > 0) {
        const answer: ChatAnswer = {
          id: 'search',
          question: text,
          variants: [],
          answer: labels.found,
          links: found.map((d) => ({ label: d.title, href: d.href })),
          followUps: [],
        };
        countQuestion('search', lang, 'typed');
        respond(text, { from: 'leai', answer, related: close }, answer.answer);
        return;
      }
      const offer = (close.length > 0 ? close : unknown.followUps).filter(isOffered);
      countQuestion('unknown', lang, 'typed');
      respond(
        text,
        { from: 'leai', answer: unknown, related: offer, unanswered: text },
        unknown.answer,
      );
    }
  }

  function submit(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || typing) return;
    askFree(text);
    setDraft('');
    if (keyboardCompact()) inputRef.current?.blur();
  }

  /** Links in answers close the dialog first, then navigate (also for same-page anchors). */
  function follow(href: string) {
    // Mail and external links leave the site; the chat stays open behind them.
    if (href.startsWith('mailto:') || isExternal(href)) return false;
    pendingHref.current = href;
    setOpen(false);
    return true;
  }

  const openWith = (id?: string, from?: HTMLElement | null) => {
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (mode === 'prompt') {
      window.dispatchEvent(
        new CustomEvent<OpenDetail>(OPEN_EVENT, { detail: { id, opener: from ?? active } }),
      );
      return;
    }
    // The dialog has no Radix trigger, so remember what opened it for focus return.
    opener.current = from ?? active;
    if (id) askId(id, 'entry');
    setOpen(true);
  };

  // The launcher owns the dialog; prompts anywhere on the page open it through the event.
  const openRef = useRef(openWith);
  openRef.current = openWith;
  useEffect(() => {
    if (mode !== 'launcher') return;
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<OpenDetail>).detail ?? {};
      openRef.current(detail.id, detail.opener);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [mode]);

  /** Questions offered in the chat footer: while typing, matches; else follow-ups. */
  const typed = draft.trim().length >= 2;
  // The topic overview and a topic carry their own chips; the footer repeats none of them.
  const last = messages[messages.length - 1];
  const browsing = !typed && (last?.from === 'topics' || last?.from === 'topic');
  const offered: { heading: string; ids: string[] } = typed
    ? { heading: labels.typingSuggestions, ids: suggest(draft, offerable, lang) }
    : {
        heading: lastAnswer ? labels.related : labels.suggestions,
        ids: (lastAnswer && lastAnswer.from === 'leai'
          ? lastAnswer.answer.followUps
          : suggestions.map((s) => s.id)
        )
          .filter((id) => !asked.has(id) && isOffered(id))
          .slice(0, 3),
      };
  // Secret commands (src/lib/play/commands.ts): offered while typing "logo" or "detach",
  // and as reply chips while a command is running. They are typed text, not answer ids.
  const commandChips = typed
    ? commandSuggestions(draft, lang)
    : replyChips(
        {
          logoStep: hydrated ? Number(document.documentElement.dataset['logoStep'] ?? 0) : 0,
          lastAnswer:
            lastAnswer?.from === 'leai' && messages[messages.length - 1] === lastAnswer
              ? lastAnswer.answer.id
              : undefined,
          detached,
          moreTips,
          hasClue,
          allFound: hydrated && readPlayState().found.length === EGGS.length,
        },
        lang,
      );
  // Reply chips answer LeAI's question; other suggestions would blur that.
  const replying = !typed && commandChips.length > 0;
  // When all follow-ups were asked already, fall back to the remaining entry questions.
  if (browsing || replying) offered.ids = [];
  else if (!typed && offered.ids.length === 0) {
    offered.ids = suggestions
      .map((s) => s.id)
      .filter((id) => !asked.has(id))
      .slice(0, 3);
  }

  // Decorative: the speaker is named for screen readers inside each message.
  const leaiAvatar = (
    <img className="chat__avatar" src={avatar} alt="" width={36} height={36} decoding="async" />
  );

  const chip = (id: string, via: StatsVia) => {
    const answer = byId.get(id);
    if (!answer) return null;
    return (
      <li key={id}>
        <Button
          className="suggestion-chip"
          variant="outline"
          size="sm"
          disabled={typing}
          onClick={() => {
            setDraft('');
            askId(id, via);
            refocus();
          }}
        >
          <ChipLabel label={answer.question} short={answer.short} />
        </Button>
      </li>
    );
  };

  /** A command chip sends its text like a typed question. */
  const commandChip = (text: string) => (
    <li key={`command-${text}`}>
      <Button
        className="suggestion-chip"
        variant="outline"
        size="sm"
        disabled={typing}
        onClick={() => {
          setDraft('');
          askFree(text);
          refocus();
        }}
      >
        {text}
      </Button>
    </li>
  );

  /** "Alle Themen": navigation, not a question, so it carries the grid icon. */
  const topicsChip = (
    <li key="topics">
      <Button
        className="suggestion-chip suggestion-chip--topics"
        variant="outline"
        size="sm"
        disabled={typing}
        onClick={() => {
          setDraft('');
          showTopics();
          refocus();
        }}
      >
        <Icon as={LayoutGrid} size="sm" />
        {labels.allTopics}
      </Button>
    </li>
  );

  const topicChip = (topic: ChatTopic) => (
    <li key={topic.id}>
      <Button
        className="suggestion-chip"
        variant="outline"
        size="sm"
        disabled={typing}
        onClick={() => {
          setDraft('');
          showTopic(topic.id);
          refocus();
        }}
      >
        {topic.label}
      </Button>
    </li>
  );

  const dialog = (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className={detached ? 'chat chat--detached' : 'chat'}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          // Without the field (touch landscape), focus stays on the dialog itself.
          if (inputRef.current) inputRef.current.focus();
          else if (event.target instanceof HTMLElement) event.target.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const href = pendingHref.current;
          pendingHref.current = null;
          if (href) window.location.assign(href);
          else opener.current?.focus();
        }}
      >
        {detached && (
          <div className="chat__detached">
            <span className="chat__detached-label">{commandCopy(lang).detached}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDetached(false);
                inputRef.current?.focus();
              }}
            >
              {commandCopy(lang).undo.replace(
                '{keys}',
                undoKeys(typeof navigator === 'undefined' ? '' : navigator.platform, lang),
              )}
            </Button>
          </div>
        )}
        <div className="chat__header">
          <div>
            <DialogTitle>{labels.name}</DialogTitle>
            <DialogDescription>{labels.note}</DialogDescription>
          </div>
          <WithTooltip text={labels.close}>
            <IconButton variant="ghost" label={labels.close} onClick={() => setOpen(false)}>
              <Icon as={X} size="md" />
            </IconButton>
          </WithTooltip>
        </div>

        <div className="chat__log" role="log" aria-live="polite" aria-label={labels.name}>
          <ol className="chat__messages">
            <li className="chat__row chat__row--leai">
              {leaiAvatar}
              <div className="chat__message chat__message--leai">
                <span className="visually-hidden">{labels.name}: </span>
                <p>{labels.greeting}</p>
              </div>
            </li>
            {messages.map((message) => {
              if (message.from === 'user') {
                return (
                  <li key={message.key} className="chat__row chat__row--user">
                    <div className="chat__message chat__message--user">
                      <span className="visually-hidden">{labels.you}: </span>
                      <p>{message.text}</p>
                    </div>
                    <span className="chat__avatar chat__avatar--user" aria-hidden="true">
                      <Icon as={User} size="sm" />
                    </span>
                  </li>
                );
              }
              if (message.from === 'topics') {
                return (
                  <li key={message.key} className="chat__row chat__row--leai">
                    {leaiAvatar}
                    <div className="chat__message chat__message--leai">
                      <span className="visually-hidden">{labels.name}: </span>
                      <p>{labels.pickTopic}</p>
                      <ul className="chat__choices" role="list">
                        {topics.map((topic) => topicChip(topic))}
                      </ul>
                    </div>
                  </li>
                );
              }
              if (message.from === 'topic') {
                const topic = topics.find((t) => t.id === message.id);
                if (!topic) return null;
                return (
                  <li key={message.key} className="chat__row chat__row--leai">
                    {leaiAvatar}
                    <div className="chat__message chat__message--leai">
                      <span className="visually-hidden">{labels.name}: </span>
                      <p>{labels.topicIntro.replace('{topic}', topic.label)}</p>
                      <ul className="chat__choices" role="list">
                        {topic.questions.filter(isOffered).map((id) => chip(id, 'topic'))}
                        {topicsChip}
                      </ul>
                    </div>
                  </li>
                );
              }
              if (message.from === 'choices') {
                return (
                  <li key={message.key} className="chat__row chat__row--leai">
                    {leaiAvatar}
                    <div className="chat__message chat__message--leai">
                      <span className="visually-hidden">{labels.name}: </span>
                      <p>{labels.choices}</p>
                      <ul className="chat__choices" role="list">
                        {message.ids.map((id) => chip(id, 'choice'))}
                      </ul>
                    </div>
                  </li>
                );
              }
              return (
                <li key={message.key} className="chat__row chat__row--leai">
                  {leaiAvatar}
                  <div className="chat__message chat__message--leai">
                    <span className="visually-hidden">{labels.name}: </span>
                    <p>{message.answer.answer}</p>
                    {message.related && message.related.length > 0 && (
                      <ul className="chat__choices" role="list">
                        {message.related.map((id) => chip(id, 'suggestion'))}
                      </ul>
                    )}
                    {message.answer.links.length > 0 && (
                      <ul className="chat__links" role="list">
                        {message.answer.links.map((link) => (
                          <li key={link.href}>
                            <Button asChild variant="link" size="sm">
                              <a
                                href={link.href}
                                {...externalAttrs(link.href)}
                                onClick={(event) => {
                                  if (follow(link.href)) event.preventDefault();
                                }}
                              >
                                {link.label} →
                                {isExternal(link.href) && (
                                  <span className="visually-hidden"> ({labels.newTab})</span>
                                )}
                              </a>
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {message.unanswered && (
                      <div className="chat__send">
                        {sending[message.key] === 'sent' ? (
                          <p className="chat__send-note">{labels.sent}</p>
                        ) : (
                          <>
                            {sending[message.key] === 'failed' && (
                              <p className="chat__send-note">{labels.sendFailed}</p>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              className="chat__send-button"
                              disabled={sending[message.key] === 'sending'}
                              aria-describedby={`${noteId}-send-${message.key}`}
                              onClick={() =>
                                void sendUnanswered(message.key, message.unanswered ?? '')
                              }
                            >
                              {labels.sendQuestion}
                            </Button>
                            <p className="chat__send-hint" id={`${noteId}-send-${message.key}`}>
                              {labels.sendHint}
                            </p>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          {typing && (
            <div className="chat__row chat__row--leai chat__typing">
              {leaiAvatar}
              <div className="chat__message chat__message--leai">
                <span className="visually-hidden">{labels.typing}</span>
                <Loader variant="dots" className="chat__dots" />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="chat__footer">
          {!typing && (offered.ids.length > 0 || commandChips.length > 0) && (
            <div className="chat__offer">
              <p className="chat__offer-title" id={`${noteId}-offer`}>
                {offered.heading}
              </p>
              <ul className="prompt__suggestions" role="list" aria-labelledby={`${noteId}-offer`}>
                {commandChips.map(commandChip)}
                {offered.ids.map((id) => chip(id, 'suggestion'))}
                {!typed && !replying && topics.length > 0 && topicsChip}
              </ul>
            </div>
          )}
          {chipsOnly ? (
            <p className="chat__rotate">{labels.rotateHint}</p>
          ) : (
            <form
              className="prompt__form chat__form"
              onSubmit={submit}
              aria-label={labels.formLabel}
            >
              <Input
                ref={inputRef}
                className="prompt__input"
                type="text"
                autoComplete="off"
                enterKeyHint="send"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={placeholder}
                aria-label={labels.formLabel}
              />
              <WithTooltip text={labels.submit} side="top">
                <Button
                  className="prompt__submit"
                  type="submit"
                  size="icon"
                  aria-label={labels.submit}
                  disabled={typing}
                >
                  <Icon as={ArrowUp} size="md" />
                </Button>
              </WithTooltip>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );

  if (mode === 'launcher') {
    return (
      <>
        {hydrated ? (
          <button
            type="button"
            className="rail__item rail__chat"
            aria-haspopup="dialog"
            onClick={() => openWith()}
          >
            <img className="rail__avatar" src={avatar} alt="" width={28} height={28} />
            <span className="rail__label">{launcherLabel ?? labels.name}</span>
          </button>
        ) : (
          <a className="rail__item rail__chat" href={action}>
            <img className="rail__avatar" src={avatar} alt="" width={28} height={28} />
            <span className="rail__label">{launcherLabel ?? labels.name}</span>
          </a>
        )}
        {dialog}
      </>
    );
  }

  return (
    <div className="prompt">
      {hydrated ? (
        <button
          type="button"
          className="prompt__form prompt__trigger"
          aria-haspopup="dialog"
          aria-describedby={noteId}
          onClick={() => openWith()}
        >
          <img className="prompt__avatar" src={avatar} alt="" width={40} height={40} />
          <span className="prompt__placeholder">
            <span className="prompt__placeholder-long">{labels.placeholder}</span>
            <span className="prompt__placeholder-short" aria-hidden="true">
              {labels.placeholderShort}
            </span>
          </span>
          <span className="prompt__send" aria-hidden="true">
            <Icon as={ArrowUp} size="md" />
          </span>
        </button>
      ) : (
        <form className="prompt__form" action={action} method="get" aria-label={labels.formLabel}>
          <img className="prompt__avatar" src={avatar} alt="" width={40} height={40} />
          <Input
            className="prompt__input"
            type="text"
            name="q"
            autoComplete="off"
            enterKeyHint="send"
            placeholder={placeholder}
            aria-label={labels.formLabel}
            aria-describedby={noteId}
          />
          <Button className="prompt__submit" type="submit" size="icon" aria-label={labels.submit}>
            <Icon as={ArrowUp} size="md" />
          </Button>
        </form>
      )}
      <nav aria-label={labels.suggestions}>
        <ul className="prompt__suggestions" role="list">
          {/* "z. B." marks the chips as questions to ask. Decorative, the navigation already
              says "Beispielfragen" (Lea 28.12.2026). */}
          <li className="prompt__examples" aria-hidden="true">
            {labels.examplesHint}
          </li>
          {suggestions.map((s) => (
            <li key={s.id}>
              <Button asChild className="suggestion-chip" variant="outline" size="sm">
                <a
                  href={s.href}
                  onClick={(event) => {
                    if (!hydrated) return;
                    event.preventDefault();
                    openWith(s.id);
                  }}
                >
                  <ChipLabel label={s.label} short={s.short} />
                </a>
              </Button>
            </li>
          ))}
        </ul>
      </nav>
      {/* Below the chips and quiet: the chat header repeats it (Lea 28.12.2026). */}
      <p className="prompt__note" id={noteId}>
        {labels.note}
      </p>
    </div>
  );
}
