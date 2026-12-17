// Läuft noch vor dem Rest der Seite: stellt Icon und Manifest auf die Wahl aus ?icon=… um.
// Das iPhone liest beides genau in dem Moment, in dem die App zum Home-Bildschirm kommt.
window.APP_ICONS = [
  { key: 'foto-2-karton', label: 'Karton-Gucker' },
  { key: 'foto-1-miau', label: 'Miau!' },
  { key: 'foto-3-polaroid', label: 'Polaroid' },
  { key: 'foto-4-schlaf', label: 'Streck-Schläfer' },
  { key: 'foto-5-kuschel', label: 'Kuscheln' },
  { key: 'eigen-1-gesicht', label: 'Gemalt' },
  { key: 'eigen-2-karton', label: 'Im Karton' },
  { key: 'eigen-3-buch', label: 'Buch' },
  { key: 'eigen-4-schlaf', label: 'Nickerchen' },
  { key: 'eigen-5-miau', label: 'Kleines Miau' },
];
window.DEFAULT_ICON = 'foto-2-karton';

(function () {
  var key = new URLSearchParams(location.search).get('icon');
  var known = window.APP_ICONS.some(function (i) { return i.key === key; });
  if (!known) return;
  document.getElementById('touch-icon').href = 'icons/' + key + '/apple-touch-icon.png';
  document.getElementById('favicon').href = 'icons/' + key + '/icon-192.png';
  document.getElementById('manifest-link').href = 'manifests/' + key + '.webmanifest';
})();
