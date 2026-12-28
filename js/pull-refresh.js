// «Потяните вниз, чтобы обновить»: в установленном приложении такого жеста от браузера нет.
// Всё выше watchPullRefresh — чистая логика без DOM.

export const PULL_THRESHOLD = 70; // смещение индикатора, после которого отпускание обновляет
export const PULL_MAX = 110;
const RESISTANCE = 0.5; // индикатор проходит половину пути пальца
const SLOP = 8; // меньшее движение — ещё не понять, куда тянут

export const PULL_TEXT = {
  pull: "Потяните, чтобы обновить",
  release: "Отпустите, чтобы обновить",
  loading: "Обновляю…",
};

export function pullOffset(dy) {
  return Math.min(Math.max(dy * RESISTANCE, 0), PULL_MAX);
}

export function pullState(offset) {
  if (offset <= 0) return "idle";
  return offset >= PULL_THRESHOLD ? "release" : "pull";
}

// null — рано решать; true — тянут вниз; false — вбок или вверх, жест не наш.
export function isPullGesture(dx, dy) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP) return null;
  return dy > 0 && dy > Math.abs(dx);
}

// Один жест от касания до отпускания. atTop — страница в самом верху.
export function createPullGesture() {
  let start = null; // null — жеста нет или он не наш
  let ours = false;
  let offset = 0;

  const cancel = () => {
    start = null;
    ours = false;
    offset = 0;
  };

  return {
    cancel,
    start(x, y, atTop) {
      cancel();
      if (atTop) start = { x, y };
    },
    // Возвращает смещение индикатора.
    move(x, y, atTop) {
      if (!start) return 0;
      const dx = x - start.x;
      const dy = y - start.y;
      if (!ours) {
        const decision = isPullGesture(dx, dy);
        if (decision === null) return 0;
        ours = decision;
      }
      // Пошла обычная прокрутка — до конца этого касания не вмешиваемся.
      if (!ours || !atTop) {
        cancel();
        return 0;
      }
      offset = pullOffset(dy);
      return offset;
    },
    // true — отпустили за порогом, пора обновлять.
    end() {
      const release = pullState(offset) === "release";
      cancel();
      return release;
    },
  };
}

// Внутри прокручиваемого блока (лента коммитов) палец вниз сначала листает сам блок.
function insideScrolled(node) {
  for (; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    if (node.scrollTop > 0) return true;
  }
  return false;
}

// Привязка к странице. isEnabled — можно ли сейчас начинать жест; onRefresh возвращает Promise.
export function watchPullRefresh({ indicator, isEnabled, onRefresh }) {
  const text = indicator.querySelector(".pull-text");
  const gesture = createPullGesture();
  let busy = false;

  const atTop = () => window.scrollY <= 0;
  // На увеличенной щипком странице палец двигает видимую область, а не тянет панель.
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

  function show(state, offset = 0) {
    indicator.classList.toggle("active", state !== "idle");
    // Текст меняем только при смене состояния, чтобы скринридер не повторял его.
    if (state !== "idle" && text.textContent !== PULL_TEXT[state]) text.textContent = PULL_TEXT[state];
    const progress = state === "loading" ? 1 : Math.min(offset / PULL_THRESHOLD, 1);
    indicator.style.setProperty("--pull-progress", String(progress));
  }

  function reset() {
    gesture.cancel();
    indicator.classList.remove("dragging");
    if (!busy) show("idle");
  }

  document.addEventListener("touchstart", (event) => {
    reset();
    if (busy || event.touches.length !== 1 || !isEnabled() || zoomed()) return;
    if (insideScrolled(event.target)) return;
    const [touch] = event.touches;
    gesture.start(touch.clientX, touch.clientY, atTop());
  }, { passive: true });

  document.addEventListener("touchmove", (event) => {
    if (busy) return;
    if (event.touches.length !== 1) {
      reset();
      return;
    }
    const [touch] = event.touches;
    const offset = gesture.move(touch.clientX, touch.clientY, atTop());
    indicator.classList.toggle("dragging", offset > 0);
    show(pullState(offset), offset);
  }, { passive: true });

  document.addEventListener("touchend", async () => {
    if (busy) return;
    const release = gesture.end() && isEnabled();
    indicator.classList.remove("dragging");
    if (!release) {
      show("idle");
      return;
    }
    busy = true;
    show("loading");
    try {
      await onRefresh();
    } finally {
      busy = false;
      show("idle");
    }
  }, { passive: true });

  document.addEventListener("touchcancel", reset, { passive: true });
}
