// Phones / tablets: the page scrolls, and a box inside it (the blendshape list, the coverage table)
// scrolls on its own. A swipe only ever moves one of them, so the box scrolls only once it is
// "docked": shown as fully as the screen allows (not under the sticky 3D view, not past the screen
// bottom). Until then it is overflow: hidden and a swipe on it moves the page. Once docked, a swipe
// that starts at its end moves the page again (CSS keeps overscroll-behavior at auto for that).
const UNDOCKED = 'scroll-undocked';

/**
 * @param {() => Element | null} getBox the scrolling box (looked up each time: it may be re-rendered)
 * @param {() => number} getTopEdge viewport y below which the box is not covered (sticky header bottom)
 */
export function dockNestedScroll(getBox, getTopEdge = () => 0, media = matchMedia('(max-width: 900px)')) {
    let raf = 0;
    const update = () => {
        raf = 0;
        const box = getBox();
        if (!box) return;
        const r = box.getBoundingClientRect();
        if (!media.matches || !r.height) return box.classList.remove(UNDOCKED);
        const top = getTopEdge();
        const room = innerHeight - top;
        const visible = Math.min(r.bottom, innerHeight) - Math.max(r.top, top);
        box.classList.toggle(UNDOCKED, visible < Math.min(r.height, room) - 2);
    };
    const queue = () => {
        if (!raf) raf = requestAnimationFrame(update);
    };
    addEventListener('scroll', queue, {passive: true});
    addEventListener('resize', queue);
    media.addEventListener('change', queue);
    queue();
    return queue;
}
