// Documented build-time changes to verbatim upstream files (MIT). Each find string must occur exactly
// `count` times (default 1) or the build fails, so an upstream drift can never be patched silently.
// Everything not listed here is shipped byte-identical to the pinned upstream commit.

const t = (file, find, replace, count = 1, why = '') => ({ file, find, replace, count, why });

export const PATCHES = {
  kinosaal: [
    t('js/app.js', "import { Film } from './film.js';", "import { Film, ShowreelMedia } from './showreel.js';", 1, 'own procedural showreel instead of the CC BY film'),
    t('js/app.js', "import { CinemaAudio } from './audio.js';", "import { ShowreelAudio as CinemaAudio } from './showreel-audio.js';", 1, 'synthesized pad instead of the film soundtrack'),
    t('js/app.js', "  video: $('.film'),", '  video: new ShowreelMedia(),', 1, 'media clock without a video file'),
    t('js/app.js', "await film.loadPoster('assets/charge-poster.jpg');", 'await film.loadPoster();', 1, 'poster painted, not downloaded'),
    t('js/app.js', '      film.pause();\n', '      film.pause();\n      audio.sync(false);\n', 1, 'pad pauses with the showreel'),
    t('js/app.js', '    film.pause();\n    film.showPoster();', '    film.pause();\n    audio.sync(false);\n    film.showPoster();', 1, 'pad stops with the showreel'),
    t('js/app.js', '      await film.play();', '      await film.play();\n      audio.sync(true);', 1, 'pad plays with the showreel'),
    // German UI copy
    t('js/app.js', '`Row ${ROW_LETTERS[seat.row]} · Seat ${seat.number}`', '`Reihe ${ROW_LETTERS[seat.row]} · Platz ${seat.number}`'),
    t('js/app.js', '`€${value.toFixed(2)}`', "`${value.toFixed(2).replace('.', ',')} €`"),
    t('js/app.js', "'Pick a seat to see its view'", "'Wählen Sie einen Platz, um seine Sicht zu sehen'"),
    t('js/app.js', '<span class="dock__add-long">In your tickets</span><span class="dock__add-short">Added</span>', '<span class="dock__add-long">Vorgemerkt</span><span class="dock__add-short">Gemerkt</span>'),
    t('js/app.js', '`Add<span class="dock__add-price">', '`Vormerken<span class="dock__add-price">'),
    t('js/app.js', 'aria-label="Go to ${seatName(seat)}"', 'aria-label="Zu ${seatName(seat)} fliegen"'),
    t('js/app.js', 'aria-label="Remove ${seatName(seat)}"', 'aria-label="${seatName(seat)} entfernen"'),
    t('js/app.js', "`${tickets.size} seat${tickets.size > 1 ? 's' : ''} · ${euros(total)}`", "`${tickets.size} ${tickets.size > 1 ? 'Plätze' : 'Platz'} · ${euros(total)} (Demo)`"),
    t('js/app.js', "booked ? 'Booked ✓' : 'Book'", "booked ? 'Vorgemerkt ✓' : 'Vormerken'"),
    t('js/app.js', '`Up to ${MAX_TICKETS} seats per booking`', '`Bis zu ${MAX_TICKETS} Plätze pro Auswahl`'),
    t('js/app.js', '`${seatName(seat)} · Taken`', '`${seatName(seat)} · belegt`'),
    t('js/app.js', "' · Taken'", "' · belegt'"),
    t('js/app.js', "'Tap a seat to fly there', gyro.enabled ? 'Drag or tilt to look around' : 'Drag to look around'", "'Platz antippen, um hinzufliegen', gyro.enabled ? 'Ziehen oder neigen zum Umsehen' : 'Ziehen zum Umsehen'"),
    t('js/app.js', ' Next seat`', ' Nächster Platz`'),
    t('js/app.js', ' Row`', ' Reihe`'),
    t('js/app.js', ' Add to tickets`', ' Vormerken`'),
    t('js/app.js', ' Back up`', ' Zurück`'),
    t('js/app.js', "${key('Drag')} Look around`", "${key('Ziehen')} Umsehen`", 2),
    t('js/app.js', "${film.playing ? 'Pause' : 'Play'}`", "${film.playing ? 'Pause' : 'Abspielen'}`", 2),
    t('js/app.js', "${key('S')} Stop`", "${key('S')} Stopp`", 2),
    t('js/app.js', "`${key('Click')} A seat to fly there`", "`${key('Klick')} Platz anfliegen`"),
    t('js/app.js', ' Jump into a seat`', ' In einen Platz springen`'),
    t('js/app.js', 'toast(`Booked ${list} for Charge. Enjoy the film.`);', 'toast(`Demo: ${list} vorgemerkt. Keine echte Buchung – für Ihr Event: Projekt anfragen.`);', 1, 'no real booking'),
    t('js/app.js', "audio.muted ? 'Turn the sound on' : 'Turn the sound off'", "audio.muted ? 'Ton einschalten' : 'Ton ausschalten'"),
    t('js/app.js', "toast('Tilt needs access to motion')", "toast('Neigen braucht Zugriff auf Bewegungssensoren')"),
    t('js/app.js', "playing ? 'Pause the film' : 'Play the film'", "playing ? 'Showreel pausieren' : 'Showreel abspielen'"),
    t('js/map.js', "'aria-label': 'Seat map'", "'aria-label': 'Sitzplan'"),
    t('js/map.js', "label.textContent = 'SCREEN';", "label.textContent = 'LEINWAND';"),
    t('js/map.js', "bestLabel.textContent = 'Best view';", "bestLabel.textContent = 'Beste Sicht';"),
    t('js/map.js', "`Row ${ROW_LETTERS[seat.row]}, seat ${seat.number}${taken ? ', taken' : ''}${isBest(seat) ? ', best view' : ''}`", "`Reihe ${ROW_LETTERS[seat.row]}, Platz ${seat.number}${taken ? ', belegt' : ''}${isBest(seat) ? ', beste Sicht' : ''}`"),
  ],
  galerie: [
    t('css/base.css', "@font-face {\n\tfont-family: 'Host Grotesk';\n\tsrc: url('../fonts/HostGrotesk-Latin.woff2') format('woff2');", "@font-face {\n\tfont-family: 'Host Grotesk';\n\tsrc: local('Host Grotesk');", 1, 'font file (OFL) not shipped; system font fallback'),
  ],
  karussell: [],
};
