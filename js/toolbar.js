// Строка кнопок в шапке: затенение краёв, за которыми есть ещё кнопки.

// С какой стороны есть что пролистать. Запас в 1px — из-за дробной прокрутки при масштабе.
export function edgeFades({ scrollLeft, scrollWidth, clientWidth }) {
  return { left: scrollLeft > 1, right: scrollWidth - clientWidth - scrollLeft > 1 };
}

export function watchToolbar(toolbar) {
  const update = () => {
    const { left, right } = edgeFades(toolbar);
    toolbar.classList.toggle("fade-left", left);
    toolbar.classList.toggle("fade-right", right);
  };
  toolbar.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  // Кнопки меняют ширину и без resize: пришло имя, «Обновляю…», вышли из учётки.
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(update);
    for (const node of [toolbar, ...toolbar.children]) observer.observe(node);
  }
  update();
}
