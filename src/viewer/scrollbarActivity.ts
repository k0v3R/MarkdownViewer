/**
 * ZCode's "activity scrollbar" behaviour, ported from the workspace scrollbar
 * controller: thumbs are invisible at rest and fade in while a scroller is in
 * use — on scroll or when the pointer is within 10px of a scrollbar edge
 * (14px for scrollers already seen scrolling). Hovering the thumb darkens it
 * (30% foreground) and dragging darkens it further (45% foreground). After
 * 1000 ms of inactivity the thumb fades back out (200 ms).
 *
 * The visual side lives in viewer.css (`--zcode-scrollbar-thumb`,
 * `[data-scrollbar-active]`, `[data-scrollbar-hover]`,
 * `[data-scrollbar-dragging]`); this module only drives the attributes.
 */

const IDLE_HIDE_MS = 1000;
const FADE_MS = 200;
const EDGE_PX = 10;
const TAGGED_EDGE_PX = 14;
const THUMB_MIN_PX = 32;

type Keyframes = Parameters<HTMLElement["animate"]>[0];

export function attachScrollbarActivity(root: HTMLElement): () => void {
  const timers = new Map<HTMLElement, number>();
  const animations = new Map<HTMLElement, Animation>();
  let active: HTMLElement | null = null;
  let hovered: HTMLElement | null = null;
  let dragging = false;
  let frame = 0;
  let pendingMove: MouseEvent | null = null;

  const setActive = (element: HTMLElement, on: boolean): void => {
    const from = getComputedStyle(element)
      .getPropertyValue("--zcode-scrollbar-thumb")
      .trim();
    animations.get(element)?.cancel();
    element.toggleAttribute("data-scrollbar-active", on);
    const to = on
      ? getComputedStyle(element).getPropertyValue("--border").trim()
      : "transparent";
    if (
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      typeof element.animate === "function"
    ) {
      const animation = element.animate(
        [
          { "--zcode-scrollbar-thumb": from },
          { "--zcode-scrollbar-thumb": to },
        ] as unknown as Keyframes,
        { duration: FADE_MS, easing: "ease" },
      );
      animations.set(element, animation);
      animation.onfinish = () => animations.delete(element);
    }
  };

  const scheduleHide = (element: HTMLElement): void => {
    window.clearTimeout(timers.get(element));
    timers.set(
      element,
      window.setTimeout(() => {
        timers.delete(element);
        if (element !== active && !dragging) setActive(element, false);
      }, IDLE_HIDE_MS),
    );
  };

  const activate = (element: HTMLElement): void => {
    setActive(element, true);
    scheduleHide(element);
  };

  const onScroll = (event: Event): void => {
    const target = event.target;
    if (target instanceof HTMLElement && root.contains(target)) {
      target.setAttribute("data-scrollbar-container", "");
      activate(target);
    }
  };

  const setThumbHover = (element: HTMLElement | null): void => {
    if (hovered !== element) {
      hovered?.removeAttribute("data-scrollbar-hover");
      hovered = element;
      element?.setAttribute("data-scrollbar-hover", "");
    }
  };

  const findTarget = (event: MouseEvent): void => {
    let node =
      event.target instanceof HTMLElement ? event.target : null;
    let found: HTMLElement | null = null;
    if (!node) {
      setThumbHover(null);
      if (active) scheduleHide(active);
      active = null;
      return;
    }
    while (node && root.contains(node)) {
      if (
        node.scrollHeight <= node.clientHeight &&
        node.scrollWidth <= node.clientWidth
      ) {
        node = node.parentElement;
        continue;
      }
      const rect = node.getBoundingClientRect();
      const nearRight =
        node.scrollHeight > node.clientHeight &&
        node.offsetWidth > node.clientWidth &&
        event.clientX >= rect.right - EDGE_PX &&
        event.clientX <= rect.right;
      const nearBottom =
        node.scrollWidth > node.clientWidth &&
        node.offsetHeight > node.clientHeight &&
        event.clientY >= rect.bottom - EDGE_PX &&
        event.clientY <= rect.bottom;
      if (nearRight || nearBottom) {
        found = node;
        break;
      }
      node = node.parentElement;
    }
    if (!found) {
      for (const candidate of root.querySelectorAll<HTMLElement>(
        "[data-scrollbar-container]",
      )) {
        const rect = candidate.getBoundingClientRect();
        if (
          event.clientX >= rect.right - TAGGED_EDGE_PX &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom &&
          candidate.scrollHeight > candidate.clientHeight
        ) {
          found = candidate;
          break;
        }
      }
    }
    const previous = active;
    active = found;
    if (previous && previous !== found) scheduleHide(previous);
    let overThumb = false;
    if (found) {
      activate(found);
      const rect = found.getBoundingClientRect();
      const vertical =
        event.clientX >= rect.right - TAGGED_EDGE_PX &&
        found.scrollHeight > found.clientHeight;
      const track = vertical ? found.clientHeight : found.clientWidth;
      const total = vertical ? found.scrollHeight : found.scrollWidth;
      const offset = vertical ? found.scrollTop : found.scrollLeft;
      const thumb = Math.min(
        track,
        Math.max(THUMB_MIN_PX, (track * track) / total),
      );
      const thumbOffset =
        total > track ? (offset / (total - track)) * (track - thumb) : 0;
      // Pointer coordinates arrive in viewport units while the thumb geometry
      // is in layout units; CSS zoom on the content pane separates the two.
      // Rescale the pointer offset with the element's own visual/layout ratio.
      const scale =
        track > 0 ? (vertical ? rect.height / track : rect.width / track) : 1;
      const position = vertical
        ? (event.clientY - rect.top) / scale - found.clientTop
        : (event.clientX - rect.left) / scale - found.clientLeft;
      overThumb = position >= thumbOffset && position <= thumbOffset + thumb;
    }
    setThumbHover(overThumb ? found : null);
  };

  const onMouseMove = (event: MouseEvent): void => {
    pendingMove = event;
    if (!frame) {
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (pendingMove) findTarget(pendingMove);
        pendingMove = null;
      });
    }
  };

  const onMouseDown = (): void => {
    dragging = hovered !== null;
    if (dragging) hovered?.setAttribute("data-scrollbar-dragging", "");
  };

  const clearDragging = (): void => {
    dragging = false;
    for (const element of root.querySelectorAll<HTMLElement>(
      "[data-scrollbar-dragging]",
    )) {
      element.removeAttribute("data-scrollbar-dragging");
    }
    for (const element of root.querySelectorAll<HTMLElement>(
      "[data-scrollbar-active]",
    )) {
      scheduleHide(element);
    }
  };

  const onPointerLeave = (): void => {
    window.cancelAnimationFrame(frame);
    frame = 0;
    pendingMove = null;
    setThumbHover(null);
    const element = active;
    active = null;
    if (element) scheduleHide(element);
  };

  const onBlur = (): void => {
    setThumbHover(null);
    active = null;
    clearDragging();
  };

  root.addEventListener("scroll", onScroll, true);
  root.addEventListener("mousemove", onMouseMove, true);
  root.addEventListener("mousedown", onMouseDown, true);
  root.addEventListener("pointerleave", onPointerLeave);
  window.addEventListener("mouseup", clearDragging);
  window.addEventListener("pointercancel", clearDragging);
  window.addEventListener("blur", onBlur);

  return () => {
    root.removeEventListener("scroll", onScroll, true);
    root.removeEventListener("mousemove", onMouseMove, true);
    root.removeEventListener("mousedown", onMouseDown, true);
    root.removeEventListener("pointerleave", onPointerLeave);
    window.removeEventListener("mouseup", clearDragging);
    window.removeEventListener("pointercancel", clearDragging);
    window.removeEventListener("blur", onBlur);
    window.cancelAnimationFrame(frame);
    for (const timer of timers.values()) window.clearTimeout(timer);
    timers.clear();
    for (const animation of animations.values()) animation.cancel();
    animations.clear();
    setThumbHover(null);
    for (const attribute of [
      "data-scrollbar-active",
      "data-scrollbar-container",
      "data-scrollbar-dragging",
    ]) {
      for (const element of root.querySelectorAll<HTMLElement>(
        `[${attribute}]`,
      )) {
        element.removeAttribute(attribute);
      }
    }
  };
}
