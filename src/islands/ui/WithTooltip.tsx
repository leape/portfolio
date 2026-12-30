import type { ReactElement } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@leape/design-system/ui/tooltip';

type Props = {
  /** Tooltip text; for icon-only controls the same as their accessible name. */
  text: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  /** One focusable DS control (IconButton, Button), rendered as the trigger. */
  children: ReactElement;
};

/**
 * Design system tooltip around an icon-only control (KDB: icon-only buttons always get a
 * tooltip and an aria-label). The control keeps its own accessible name.
 */
export default function WithTooltip({ text, side, align, children }: Props) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} align={align}>
        {text}
      </TooltipContent>
    </Tooltip>
  );
}
