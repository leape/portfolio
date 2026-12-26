/**
 * Shared player of the animated slides (Input Lea 22.12.2026): the design review
 * (DesignReviewRun.astro) and the release notes (ReleaseNotesVisual.astro). The server
 * renders the end state, so without JavaScript, with reduced motion and with the site's
 * motion setting "reduced" or "off" everything shows at once and there is no control. Only
 * at motion level "full" the element hides its `[data-run-item]`s and reveals them one by
 * one, once, when it is current (inside a slideshow: its slide) and at least half in view;
 * it never loops. Items with `data-run-step` first show as "active" (e.g. a check in
 * progress or a line being typed) and are done when the next item shows.
 *
 * A custom element, like <case-slideshow>, so it also starts in case studies the project
 * overlay clones from a <template>. States: static (end state, no control), ready (armed,
 * waiting), playing, paused, done. The host carries the control labels as
 * `data-label-pause`, `data-label-resume` and `data-label-replay`.
 *
 * The control (RunControl.astro) sits in the slideshow's caption row, outside the slide's
 * box (Input Lea 22.12.2026): the button with `data-run-control` equal to the host's
 * `data-run-id` in the same slideshow. It shows only while its slide is current, carries the
 * state as `data-state` for its icon, and hands the focus to the slideshow's "next" button
 * when its slide stops being current.
 */
import { motionLevel } from '@leape/design-system/motion';

export type RunDelays = {
  /** Before the first item. */
  start: number;
  /** Time a plain item stays alone before the next one shows. */
  item: number;
  /** Time a step item stays active. */
  step: number;
};

type RunState = 'static' | 'ready' | 'playing' | 'paused' | 'done';

export function defineRunSequence(tag: string, delay: RunDelays) {
  if (customElements.get(tag)) return;

  class RunSequenceElement extends HTMLElement {
    #items: HTMLElement[] = [];
    #control: HTMLButtonElement | null = null;
    #timer: ReturnType<typeof setTimeout> | undefined;
    #observers: { disconnect(): void }[] = [];
    #inView = false;
    #current = true;
    /** The click listener stays across reconnects, so it is added only once. */
    #listening = false;

    connectedCallback() {
      if (this.dataset['armed'] || motionLevel() !== 'full') return;
      this.dataset['armed'] = 'true';
      this.#items = [...this.querySelectorAll<HTMLElement>('[data-run-item]')];
      const id = this.dataset['runId'] ?? '';
      const scope = this.closest('case-slideshow') ?? this;
      this.#control = scope.querySelector<HTMLButtonElement>(
        `[data-run-control="${CSS.escape(id)}"]`,
      );
      if (!this.#listening) {
        this.#control?.addEventListener('click', () => this.#toggle());
        this.#listening = true;
      }
      this.#reset();

      const intersection = new IntersectionObserver(
        ([entry]) => {
          this.#inView = (entry?.intersectionRatio ?? 0) >= 0.5;
          this.#update();
        },
        { threshold: [0, 0.5, 1] },
      );
      intersection.observe(this);
      this.#observers.push(intersection);
      // Inside a slideshow only the current slide plays; on its own it counts as current.
      const slide = this.closest<HTMLElement>('[data-slideshow-slide]');
      if (slide) {
        const read = () => (this.#current = slide.dataset['current'] !== 'false');
        read();
        const mutation = new MutationObserver(() => {
          read();
          this.#update();
          this.#syncControl();
        });
        mutation.observe(slide, { attributes: true, attributeFilter: ['data-current'] });
        this.#observers.push(mutation);
      }
    }

    disconnectedCallback() {
      clearTimeout(this.#timer);
      for (const observer of this.#observers) observer.disconnect();
      this.#observers = [];
      delete this.dataset['armed'];
    }

    get #state() {
      return this.dataset['state'] ?? 'static';
    }

    #setState(state: RunState) {
      this.dataset['state'] = state;
      const control = this.#control;
      if (!control) return;
      control.dataset['state'] = state;
      // Replay is filled, pause/resume stay outlined (Lea, 24.12.2026).
      control.classList.toggle('ds-button--default', state === 'done');
      control.classList.toggle('ds-button--outline', state !== 'done');
      const key =
        state === 'paused' ? 'labelResume' : state === 'done' ? 'labelReplay' : 'labelPause';
      const label = control.querySelector('[data-run-label]');
      if (label) label.textContent = this.dataset[key] ?? '';
      this.#syncControl();
    }
    /**
     * No control while the run waits to start (nothing to pause yet) or while its slide is
     * not the current one. A focused control that hides passes the focus on.
     */
    #syncControl() {
      const control = this.#control;
      if (!control) return;
      const state = this.#state;
      const hide = state === 'static' || state === 'ready' || !this.#current;
      if (hide && control.contains(document.activeElement)) {
        this.closest('case-slideshow')
          ?.querySelector<HTMLElement>('[data-slideshow-next]')
          ?.focus();
      }
      control.hidden = hide;
    }

    /** All items hidden again, waiting for the element to be current and in view. */
    #reset() {
      clearTimeout(this.#timer);
      for (const item of this.#items) item.dataset['itemState'] = 'pending';
      this.#setState('ready');
    }

    #update() {
      if (this.#state === 'ready' && this.#inView && this.#current) this.#play(delay.start);
      else if (this.#state === 'playing' && !this.#current) this.#pause();
    }

    #play(wait: number) {
      this.#setState('playing');
      clearTimeout(this.#timer);
      this.#timer = setTimeout(() => this.#tick(), wait);
    }

    #pause() {
      clearTimeout(this.#timer);
      this.#setState('paused');
    }

    #toggle() {
      const state = this.#state;
      if (state === 'playing') this.#pause();
      else if (state === 'paused') this.#play(delay.item);
      else if (state === 'done') {
        this.#reset();
        this.#play(delay.start);
      }
    }

    /** Shows the next item: a step first shows as active, and is done with the next one. */
    #tick() {
      if (motionLevel() !== 'full') {
        this.#finish();
        return;
      }
      for (const item of this.#items) {
        if (item.dataset['itemState'] === 'active') item.dataset['itemState'] = 'done';
      }
      const next = this.#items.find((item) => item.dataset['itemState'] === 'pending');
      if (!next) {
        this.#setState('done');
        return;
      }
      const step = next.hasAttribute('data-run-step');
      next.dataset['itemState'] = step ? 'active' : 'done';
      const last = this.#items.at(-1) === next;
      if (last && !step) {
        this.#setState('done');
        return;
      }
      this.#timer = setTimeout(() => this.#tick(), step ? delay.step : delay.item);
    }

    /** The motion level dropped during the run: the end state at once, without control. */
    #finish() {
      clearTimeout(this.#timer);
      for (const item of this.#items) delete item.dataset['itemState'];
      for (const observer of this.#observers) observer.disconnect();
      this.#observers = [];
      this.#setState('static');
    }
  }

  customElements.define(tag, RunSequenceElement);
}
