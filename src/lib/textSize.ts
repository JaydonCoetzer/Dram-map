/** The site follows the text size set on the phone, within these limits, so the layout still fits the screen. */
const SMALLEST = 14;
const LARGEST = 24;

function fit() {
  const root = document.documentElement;
  root.style.fontSize = '';
  const size = parseFloat(getComputedStyle(root).fontSize);
  const held = Math.min(LARGEST, Math.max(SMALLEST, size));
  if (held !== size) root.style.fontSize = `${held}px`;
}

fit();
// Measured again once everything has loaded, in case the styles came in late.
window.addEventListener('load', fit);
// The setting may have changed while the page was in the background.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) fit();
});
