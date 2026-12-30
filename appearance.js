/* global document */
// Apply the saved palette before the stylesheet and dashboard load.
try {
  if (localStorage.getItem('agent-hq:theme') === 'dark') {
    document.documentElement.dataset.theme = 'dark';
  }
} catch {
  // A browser may block storage. The document starts in light mode.
}
