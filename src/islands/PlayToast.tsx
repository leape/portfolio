import { useEffect, useState } from 'react';
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from '@leape/design-system/ui/toast';
import WithTooltip from './ui/WithTooltip';
import { onPlayChange, recentPlayChange, type PlayChange } from '../lib/play';
import { counterText, type EggId } from '../lib/play/state';

type Props = {
  /** Title for a find. */
  title: string;
  /** Title when the mode is on for the first time without a find (egg button). */
  onTitle: string;
  /** "There are {total} easter eggs hidden here." */
  hidden: string;
  /** Added to the first find: where to turn the mode off. */
  first: string;
  close: string;
  /** Counter template, "{found}/{total} found". */
  counter: string;
  eggs: Record<EggId, string>;
};

type Message = { key: number; title: string; text: string };

/**
 * Announces a newly found easter egg and the very first time the mode is on (src/lib/play). Radix toasts are a polite live
 * region, so screen readers hear the find as well.
 */
export default function PlayToast({ title, onTitle, hidden, first, close, counter, eggs }: Props) {
  const [message, setMessage] = useState<Message | undefined>();

  useEffect(() => {
    const show = ({ state, found, firstOn }: PlayChange) => {
      if (!found && !firstOn) return;
      const parts = found
        ? [`${eggs[found]} · ${counterText(counter, state)}.`]
        : [counterText(hidden, state)];
      if (firstOn) parts.push(first);
      setMessage({ key: Date.now(), title: found ? title : onTitle, text: parts.join(' ') });
    };
    // A find made before this island hydrated (it loads on idle).
    const recent = recentPlayChange();
    if (recent) show(recent);
    return onPlayChange(show);
  }, [counter, eggs, first, hidden, onTitle, title]);

  return (
    <ToastProvider>
      {message && (
        <Toast
          key={message.key}
          className="play-toast"
          onOpenChange={(open) => {
            if (!open) setMessage(undefined);
          }}
        >
          <ToastTitle>{message.title}</ToastTitle>
          <ToastDescription>{message.text}</ToastDescription>
          <WithTooltip text={close}>
            <ToastClose label={close} />
          </WithTooltip>
        </Toast>
      )}
      <ToastViewport className="play-toast-viewport" />
    </ToastProvider>
  );
}
