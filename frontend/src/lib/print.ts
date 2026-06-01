// TASK-UI-20 — print orchestration helper.
//
// Sets a transient body class (consumed by `@page` rules in
// `src/styles/print.css`) so each caller can request a specific page size
// without affecting other pages. The class is removed automatically on the
// browser's `afterprint` event.
//
// Usage:
//   printWithSize('a5')    // for A5 sheets (record, rx, invoice)
//   printWithSize('ticket')// for 80mm thermal queue ticket
//   printWithSize('a4')    // for A4 fallback

export type PrintSize = 'ticket' | 'a5' | 'a4'

const ALL_CLASSES = ['print-size-ticket', 'print-size-a5', 'print-size-a4']

export function printWithSize(size: PrintSize): void {
  if (typeof window === 'undefined') return
  const cls = `print-size-${size}`
  // Clear any leftover sibling classes first (defensive — covers the case
  // where two prints are queued back-to-back).
  document.body.classList.remove(...ALL_CLASSES)
  document.body.classList.add(cls)

  const cleanup = () => {
    document.body.classList.remove(...ALL_CLASSES)
    window.removeEventListener('afterprint', cleanup)
  }
  window.addEventListener('afterprint', cleanup)

  // Small delay so the body class applies + components flip from
  // `hidden print:block` BEFORE the print dialog snapshots the DOM.
  setTimeout(() => window.print(), 50)
}
