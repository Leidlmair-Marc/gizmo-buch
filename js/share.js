// Datei an das Teilen-Menü übergeben (iPhone: "In Dateien sichern", "Bild sichern", WhatsApp …).
import { h } from './ui.js';

export function download(file) {
  const url = URL.createObjectURL(file);
  const link = h('a', { href: url, download: file.name, class: 'visually-hidden' });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Muss direkt aus einem Fingertipp aufgerufen werden. Ergebnis: 'shared' | 'cancelled' | 'downloaded'
export async function shareFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      // Nur die Datei, kein Text: sonst legt iOS zusätzlich eine Textdatei ab.
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled';
      console.warn('Teilen nicht möglich, lade herunter', error);
    }
  }
  download(file);
  return 'downloaded';
}
