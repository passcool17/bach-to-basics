/**
 * French UI texts. English stays the source language in the code; when French is
 * active, displayed texts that exactly match a key here are shown in French.
 * Song titles (Eternia, Auld Lang Syne) and note names are deliberately absent.
 */
export const FR: Record<string, string> = {
  "Couldn't reach the server. Check your connection and try again.":
    "Impossible de joindre le serveur. Vérifie ta connexion et réessaie.",
  // Online version (GitHub Pages) has no server: features that need one say so
  "Importing a PDF or photo of sheet music isn't available in the online version. The built-in songs and MIDI / MusicXML files work.":
    "L'import de partition PDF ou photo n'est pas offert dans la version en ligne. Les chansons intégrées et les fichiers MIDI / MusicXML fonctionnent.",
  "Turning a recording (MP3, WAV…) into notes isn't available in the online version. Open a MIDI or MusicXML file instead.":
    "Transformer un enregistrement (MP3, WAV…) en notes n'est pas offert dans la version en ligne. Ouvre plutôt un fichier MIDI ou MusicXML.",
  "ABC files aren't available in the online version. Open a MIDI or MusicXML file instead.":
    "Les fichiers ABC ne sont pas offerts dans la version en ligne. Ouvre plutôt un fichier MIDI ou MusicXML.",
  "PDF export isn't available in the online version. Use Export > Print to save the sheet music as a PDF.":
    "L'export PDF n'est pas offert dans la version en ligne. Utilise Exporter > Imprimer pour enregistrer la partition en PDF.",
  "MP3 export isn't available in the online version. Use Export > WAV audio instead.":
    "L'export MP3 n'est pas offert dans la version en ligne. Utilise plutôt Exporter > Audio WAV.",
  "Automatic finger numbers aren't available in the online version.":
    "Les doigtés automatiques ne sont pas offerts dans la version en ligne.",
  "Player profile": "Profil du joueur",
  "Pascal: separate stars, records, streak and daily goal":
    "Pascal : étoiles, records, série et objectif du jour séparés",
  "Camille: separate stars, records, streak and daily goal":
    "Camille : étoiles, records, série et objectif du jour séparés",
  "Beginner helpers": "Aides pour débuter",
  "BEGINNER HELPERS": "AIDES POUR DÉBUTER",
  "Next key glow": "Touche lumineuse",
  "Softly lights the upcoming key about half a second before the note lands.":
    "Illumine doucement la prochaine touche environ une demi-seconde avant l'arrivée de la note.",
  "Test my PSS-A50": "Tester mon PSS-A50",
  "Check the USB-MIDI connection and the 37 keys (C2-C5).":
    "Vérifie la connexion USB-MIDI et les 37 touches (Do2 à Do5).",
  "No MIDI keyboard connected: plug the USB-C → Micro-B cable, turn on the PSS-A50 and allow MIDI in the browser.":
    "Aucun clavier MIDI connecté : branche le câble USB-C → Micro-B, allume le PSS-A50 et autorise le MIDI dans le navigateur.",
  "37 keys, C2 to C5": "37 touches, Do2 à Do5",
  Reset: "Réinitialiser",
  "Play each key on the PSS-A50, or tap the keys here.":
    "Joue chaque touche sur le PSS-A50, ou touche les touches ici.",
  "All 37 keys work!": "Les 37 touches fonctionnent !",
  "PSS-A50 tuning: Function → Tuning → 432.0 Hz":
    "Accordage PSS-A50 : Function → Tuning → 432,0 Hz",
  Section: "Section",
  "Practise one section in a loop": "Travailler une section en boucle",
  "C Major Scale (1 octave)": "Gamme de Do (1 octave)",
  "5-Finger Warm-up": "Échauffement 5 doigts",
  "Basic Chords (C-F-G-C)": "Accords de base (Do-Fa-Sol-Do)",
  "Two-Hand Independence": "Indépendance 2 mains",
  "COMPUTER KEYBOARD": "CLAVIER D'ORDINATEUR",

  // Computer keyboard option (Dec 22, 2026)
  "Computer keyboard": "Clavier d'ordinateur",
  "Play the piano with this computer's keys: Z-M = lower octave, Q-I = upper octave. - / = or down / up arrows shift the octave (C2-C4 or C3-C5).":
    "Joue du piano avec les touches de cet ordinateur : Z-M = octave grave, Q-I = octave aiguë. - / = ou les flèches bas / haut décalent l'octave (C2-C4 ou C3-C5).",
  Octave: "Octave",
  "Which 2 octaves the keys play": "Les 2 octaves jouées par les touches",
  // Difficulty pills and home scroll hint (Dec 22, 2026)
  "Very Easy": "Très facile",
  Traditional: "Traditionnel",
  Tchaikovsky: "Tchaïkovski",
  Easy: "Facile",
  Intermediate: "Intermédiaire",
  "More songs": "Plus de chansons",
  // Header and views
  Practice: "Pratique",
  Library: "Bibliothèque",
  Stats: "Stats",
  Piano: "Piano",
  Notes: "Notes",
  Sheet: "Partition",
  All: "Tout",
  "Show only the piano keyboard view": "Afficher seulement le clavier",
  "Show only the falling notes view": "Afficher seulement les notes qui tombent",
  "Show only the sheet music view": "Afficher seulement la partition",
  "Show all views at once": "Afficher toutes les vues à la fois",
  "Switch to dark mode": "Passer en mode sombre",
  "Switch to light mode": "Passer en mode clair",
  "Open settings": "Ouvrir les réglages",
  "MIDI unavailable: show why": "MIDI indisponible : voir pourquoi",
  // Song picker
  "SONG 1": "CHANSON 1",
  "SONG 2": "CHANSON 2",
  "Masters of the Universe theme · easy": "Thème des Maîtres de l'Univers · facile",
  "Easy · left hand blue, right hand yellow": "Facile · main gauche bleue, main droite jaune",
  Songs: "Chansons",
  "Next: Auld Lang Syne →": "Suivante : Auld Lang Syne →",
  "Next →": "Suivante →",
  "Choose a song": "Choisis une chanson",
  "Sheet music, a MIDI file or a recording": "Une partition, un fichier MIDI ou un enregistrement",
  "Pick up where you left off": "Reprends où tu étais",
  "One of your recent songs, or a new file": "Une de tes chansons récentes, ou un nouveau fichier",
  "Played today": "Jouée aujourd'hui",
  "Played yesterday": "Jouée hier",
  "Not played yet": "Pas encore jouée",
  "Import a file": "Importer un fichier",
  "or drag & drop anywhere, or": "ou glisse un fichier n'importe où, ou",
  "try the demo": "essaie la démo",
  "Drop a file anywhere, or use Import": "Dépose un fichier n'importe où, ou utilise Importer",
  // Transport
  Import: "Importer",
  Play: "Lecture",
  Pause: "Pause",
  Stop: "Arrêt",
  "Skip back 10 seconds": "Reculer de 10 secondes",
  "Skip forward 10 seconds": "Avancer de 10 secondes",
  "Mute left hand": "Couper la main gauche",
  "Mute right hand": "Couper la main droite",
  "Wait mode": "Mode attente",
  Wait: "Attente",
  Test: "Test",
  Loop: "Boucle",
  "Set loop start to current position": "Début de boucle à la position actuelle",
  "Start loop": "Démarrer la boucle",
  "Set loop end to current position": "Fin de boucle à la position actuelle",
  Metronome: "Métronome",
  "Toggle metronome": "Activer ou couper le métronome",
  Speed: "Vitesse",
  "Playback speed": "Vitesse de lecture",
  Draw: "Dessiner",
  Playing: "En lecture",
  "Close settings": "Fermer les réglages",
  "1-5 hints on the piano keyboard": "indices 1-5 sur le clavier",
  "All time": "Depuis le début",
  "Also on falling notes": "Aussi sur les notes qui tombent",
  "Also overlay finger digits on the falling-note bars (off by default - visually busier)":
    "Afficher aussi les doigtés sur les barres de notes (désactivé par défaut, plus chargé visuellement)",
  "Annotation text": "Texte d'annotation",
  "Annotation tools": "Outils d'annotation",
  Annotations: "Annotations",
  Appearance: "Apparence",
  APPEARANCE: "APPARENCE",
  "As written": "Comme écrit",
  "Audio offset": "Décalage audio",
  "Audio offset in milliseconds": "Décalage audio en millisecondes",
  "Automatically increase tempo after each complete loop pass, stepping from Start% up to End%":
    "Augmente le tempo après chaque boucle complète, du % de départ jusqu'au % de fin",
  Bar: "Mesure",
  Beat: "Temps",
  "Beat lines": "Lignes de temps",
  "Black notes; falling notes keep the hand colours":
    "Notes noires ; les notes qui tombent gardent les couleurs des mains",
  Bloom: "Halo",
  "Border radius of falling note bars - 0 is sharp corners, 12 is fully rounded":
    "Arrondi des barres de notes : 0 = coins carrés, 12 = tout rond",
  Both: "Les deux",
  "Bright Acoustic Piano - brighter attack and tone":
    "Piano acoustique brillant : attaque et timbre plus brillants",
  "Bright white piano keys": "Touches de piano blanc vif",
  "Bring back a backup file: its songs are added to this library":
    "Restaurer un fichier de sauvegarde : ses chansons s'ajoutent à cette bibliothèque",
  "C only": "Do seulement",
  "CP80 Electric Grand Piano - vintage Yamaha electric grand":
    "Piano à queue électrique CP80 : piano électrique Yamaha vintage",
  Cancel: "Annuler",
  "Read selection": "Lire la sélection",
  "Cropping…": "Recadrage…",
  "Couldn't crop the image.": "Impossible de recadrer l'image.",
  "Choose the symbol to place": "Choisis le symbole à placer",
  "Choose the visual effect that plays when a note reaches the hit line":
    "Choisis l'effet visuel quand une note atteint la ligne",
  "Chord names": "Noms des accords",
  Chords: "Accords",
  Clear: "Effacer",
  "Clear all data": "Effacer toutes les données",
  "Clear finger": "Effacer le doigté",
  "Clear loop": "Effacer la boucle",
  "Clear search": "Effacer la recherche",
  Close: "Fermer",
  "Colour by pitch": "Couleur selon la note",
  "Colour notes by pitch": "Colorer les notes selon leur hauteur",
  "Colour the noteheads on the sheet music": "Colorer les têtes de notes sur la partition",
  "Colour the sheet, the falling notes and the pressed keys by pitch":
    "Colorer la partition, les notes qui tombent et les touches jouées selon la note",
  "Colour theme": "Thème de couleurs",
  Correct: "Juste",
  "Count-in bars": "Mesures de décompte",
  Custom: "Personnalisé",
  "Days in a row": "Jours de suite",
  "Delete song": "Supprimer la chanson",
  "Delete…": "Supprimer…",
  "Differentiate hands": "Distinguer les mains",
  Disconnect: "Déconnecter",
  Done: "Terminé",
  "Drag over the piece you want. Leaving out other exercises, titles and text reads better.":
    "Encadre le morceau voulu. Sans les autres exercices, titres et textes, c'est plus lisible.",
  "Draw a coloured border around each falling note bar, in its hand colour":
    "Dessiner un contour coloré autour de chaque barre, de la couleur de sa main",
  "Draw faint horizontal lines at each beat and measure boundary to aid rhythm reading":
    "Dessiner de fines lignes horizontales à chaque temps et mesure pour lire le rythme",
  "Draw on the score": "Dessiner sur la partition",
  "Draw on the score with the Pencil or the mouse":
    "Dessiner sur la partition avec le crayon ou la souris",
  "Draw subtle separator lines between octaves in the falling notes view":
    "Dessiner de fines lignes de séparation entre les octaves dans la vue des notes",
  "End speed": "Vitesse finale",
  "Eraser (removes whole strokes and objects)": "Gomme (efface des traits et objets entiers)",
  Everywhere: "Partout",
  "Export current score": "Exporter la partition actuelle",
  "Falling note bar label mode": "Noms sur les barres de notes",
  "Falling notes": "Notes qui tombent",
  "FALLING NOTES": "NOTES QUI TOMBENT",
  Favourites: "Favoris",
  "Finger for this note": "Doigt pour cette note",
  "Finger numbers": "Numéros de doigts",
  "Finger numbers you set or cleared on the sheet":
    "Doigtés que tu as mis ou effacés sur la partition",
  "Focus mode": "Mode concentration",
  "Focus mode: show only the music": "Mode concentration : afficher seulement la musique",
  "Focus: only the music, full screen (F)": "Concentration : seulement la musique, plein écran (F)",
  "Forget everything this app keeps on this device: settings, theme, the last song with its finger edits, best scores and the MIDI device. Then reload.":
    "Oublier tout ce que l'appli garde sur cet appareil : réglages, thème, dernière chanson et ses doigtés, meilleurs scores et appareil MIDI. Puis recharger.",
  "Hand volumes": "Volume de chaque main",
  "Backing track volume": "Volume de la trame sonore",
  "the song plays quieter than the notes you play":
    "la chanson joue moins fort que les notes que tu joues",
  "Level of the song's own playback. The notes you play (keyboard or on-screen keys) stay at full level.":
    "Niveau de la lecture de la chanson. Les notes que tu joues (clavier ou touches à l'écran) restent à plein volume.",
  "Hands to test": "Mains à tester",
  "Harpsichord - plucked strings, no velocity dynamic":
    "Clavecin : cordes pincées, sans nuances de toucher",
  "Hide the original": "Masquer l'original",
  Highlighter: "Surligneur",
  "Honky-Tonk Piano - slightly out-of-tune saloon upright":
    "Piano bastringue : piano droit un peu désaccordé",
  "How many percentage points to add to the tempo after each complete loop pass":
    "Combien de points de pourcentage ajouter au tempo après chaque boucle complète",
  "How many seconds of music are visible in the falling notes view at once. Lower = notes appear larger and slower.":
    "Combien de secondes de musique sont visibles à la fois. Plus bas = notes plus grandes et plus lentes.",
  "Impact effect": "Effet d'impact",
  "Impact effect style": "Style de l'effet d'impact",
  "Import MIDI, MusicXML, PDF, image, or audio file":
    "Importer un fichier MIDI, MusicXML, PDF, image ou audio",
  Instrument: "Instrument",
  Ivory: "Ivoire",
  "Keep a faint ghost indicator for notes that have ended while the sustain pedal is still held":
    "Garder une trace pâle des notes terminées tant que la pédale de tenue est enfoncée",
  "Key colour": "Couleur des touches",
  Keyboard: "Clavier",
  KEYBOARD: "CLAVIER",
  "Keyboard label mode": "Noms sur les touches",
  "Keys: 1-5 set the finger, 0 or Delete clears it, R restores the original, Esc closes":
    "Touches : 1-5 choisissent le doigt, 0 ou Suppr l'efface, R remet l'original, Échap ferme",
  "Label C notes with octave number (C4, C5…)": "Nommer les do avec leur octave (C4, C5…)",
  "Label all natural (white) keys": "Nommer toutes les touches blanches",
  "Label all sharp/flat (black) keys": "Nommer toutes les touches noires",
  "Label every key": "Nommer toutes les touches",
  Labels: "Noms",
  "Last 2 weeks": "2 dernières semaines",
  "Last 7 days": "7 derniers jours",
  "Leave focus mode (Esc)": "Quitter le mode concentration (Échap)",
  "Leave out ornaments": "Sans les ornements",
  Left: "Gauche",
  "Left hand": "Main gauche",
  "Live accuracy": "Précision en direct",
  "Loop from here: tap the last bar": "Boucle à partir d'ici : touche la dernière mesure",
  "MIDI Input": "Entrée MIDI",
  Stickers: "Autocollants",
  "Coloured note stickers on the keys, like those on the PSS-A50: big letter only.":
    "Autocollants de notes colorés sur les touches, comme ceux du PSS-A50 : la grosse lettre seulement.",
  "MIDI is blocked in this browser. In Brave, open brave://settings/content/midiDevices, allow MIDI for this site, then reload the page.":
    "Le MIDI est bloqué dans ce navigateur. Dans Brave, ouvre brave://settings/content/midiDevices, autorise le MIDI pour ce site, puis recharge la page.",
  "MIDI is blocked": "Le MIDI est bloqué",
  "MIDI unavailable": "MIDI indisponible",
  "MP3 audio": "Audio MP3",
  "Make it easier": "Rendre plus facile",
  "Make it easier…": "Rendre plus facile…",
  "Maximum tempo % to reach": "% de tempo maximum à atteindre",
  "Maximum tempo percentage the speed trainer will reach (100 = full speed)":
    "Pourcentage de tempo maximum de l'entraîneur de vitesse (100 = vitesse normale)",
  "Measure numbers": "Numéros de mesure",
  Melody: "Mélodie",
  "Metronome (auto-syncs to MIDI BPM)": "Métronome (se règle sur le tempo du MIDI)",
  "Min note height": "Hauteur minimale des notes",
  "Minimum note height in pixels": "Hauteur minimale des notes en pixels",
  "Minimum pixel height for note bars - keeps short staccato notes visible at any tempo":
    "Hauteur minimale des barres en pixels : garde les notes courtes visibles à tout tempo",
  "Minutes per day": "Minutes par jour",
  "Minutes per day, last 2 weeks": "Minutes par jour, 2 dernières semaines",
  Missed: "Ratées",
  Mode: "Mode",
  "More actions": "Plus d'actions",
  "Most practised": "Les plus pratiquées",
  "Most practised songs": "Chansons les plus pratiquées",
  "Name the chord wherever three or more notes are struck together (block chords). Shown only when the notes exactly match a known chord, and only when the chord changes. Files with their own chord symbols show those instead.":
    "Nomme l'accord quand trois notes ou plus sont jouées ensemble. Affiché seulement si les notes correspondent exactement à un accord connu, et seulement quand l'accord change. Les fichiers qui ont leurs propres accords affichent ceux-là.",
  Natural: "Naturelles",
  "No MIDI devices found.": "Aucun appareil MIDI trouvé.",
  "In Brave, open brave://settings/content/midiDevices, allow MIDI for this site, then reload the page.":
    "Dans Brave, ouvre brave://settings/content/midiDevices, autorise le MIDI pour ce site, puis recharge la page.",
  "Countdown click": "Clic du décompte",
  "Animated background": "Arrière-plan animé",
  "Slow moving light and small glows behind the falling notes.":
    "Lumière lente et petites lueurs derrière les notes qui descendent.",
  "A soft click on each beat of the countdown before a song starts.":
    "Un petit clic doux à chaque temps du décompte avant le début d'une chanson.",
  "Countdown: 3, 2, 1, Go!": "Décompte : 3, 2, 1, Partez !",
  "No MIDI device": "Aucun appareil MIDI",
  "No MIDI in this browser": "Pas de MIDI dans ce navigateur",
  "This browser has no Web MIDI. Use Chrome, Edge, Brave or Arc to play along on a MIDI keyboard.":
    "Ce navigateur ne prend pas en charge le MIDI. Utilise Chrome, Edge, Brave ou Arc pour jouer avec un clavier MIDI.",
  "This browser has no Web MIDI. To play along on a MIDI keyboard, open the app in MIDIWeb Browser or Web MIDI Browser (App Store).":
    "Ce navigateur ne prend pas en charge le MIDI. Pour jouer avec un clavier MIDI, ouvre l'appli dans MIDIWeb Browser ou Web MIDI Browser (App Store).",
  "MIDI isn't available.": "Le MIDI n'est pas disponible.",
  "No count-in - start immediately": "Pas de décompte : commencer tout de suite",
  "No note name labels": "Aucun nom de note",
  "No songs yet": "Aucune chanson pour l'instant",
  "No visual effect on note impact": "Aucun effet visuel à l'impact",
  None: "Aucun",
  "Note corner radius": "Arrondi des coins des notes",
  "Note filter": "Filtre des notes",
  "Note names": "Noms des notes",
  "Note outline": "Contour des notes",
  "Note roundness": "Arrondi des notes",
  "Note window": "Fenêtre de notes",
  "Note window - seconds of music visible": "Fenêtre de notes : secondes de musique visibles",
  "Number of metronome bars to count before playback begins. Useful for getting your hands ready.":
    "Nombre de mesures de métronome avant le début. Utile pour préparer tes mains.",
  "Octave grid": "Grille des octaves",
  Off: "Désactivé",
  "One bar count-in": "Décompte d'une mesure",
  Open: "Ouvrir",
  "Open MIDI, MusicXML, ABC, PDF or photo of sheet music (PNG/JPG), or an audio recording (MP3/WAV/etc.). You can also paste ABC or MusicXML text.":
    "Ouvrir un fichier MIDI, MusicXML ou ABC, un PDF ou une photo de partition (PNG/JPG), ou un enregistrement audio (MP3/WAV, etc.). Tu peux aussi coller du texte ABC ou MusicXML.",
  "Open the demo piece: Minuet in G major, BWV Anh. 114 (J. S. Bach, attr. C. Petzold)":
    "Ouvrir la démo : Menuet en sol majeur, BWV Anh. 114 (J. S. Bach, attr. C. Petzold)",
  Original: "Original",
  "Original PDF": "PDF original",
  Other: "Autre",
  Overlays: "Superpositions",
  OVERLAYS: "SUPERPOSITIONS",
  "PDF sheet music": "Partition PDF",
  "Particles burst left & right from note edges at impact":
    "Des particules jaillissent à gauche et à droite de la note à l'impact",
  "Pause for both hands (default)": "Pause pour les deux mains (par défaut)",
  "Pause only for left hand notes - right hand plays through automatically":
    "Pause seulement pour les notes de la main gauche ; la main droite continue",
  "Pause only for right hand notes - left hand plays through automatically":
    "Pause seulement pour les notes de la main droite ; la main gauche continue",
  "Pausing, stopping or seeking cancels the test.":
    "Mettre en pause, arrêter ou se déplacer annule le test.",
  Pedal: "Pédale",
  "Pedal from the file": "Pédale du fichier",
  Pen: "Stylo",
  "Piano key colour": "Couleur des touches du piano",
  Playback: "Lecture",
  "Playback position": "Position de lecture",
  "Practice calendar": "Calendrier de pratique",
  "Practice per day, by week": "Pratique par jour, par semaine",
  "Practise the open song": "Pratiquer la chanson ouverte",
  Print: "Imprimer",
  "Print the sheet music as it is on screen, with your annotations (or save it as a PDF from the print dialog)":
    "Imprimer la partition telle qu'à l'écran, avec tes annotations (ou l'enregistrer en PDF depuis la fenêtre d'impression)",
  "Put back the finger this note had before your edits (R)":
    "Remettre le doigté d'origine de cette note (R)",
  "Put every setting in this panel back to its default. Your song, finger edits, best scores, MIDI device and light/dark theme are kept.":
    "Remettre tous les réglages de ce panneau par défaut. Ta chanson, tes doigtés, tes meilleurs scores, l'appareil MIDI et le thème clair/sombre sont gardés.",
  Redo: "Rétablir",
  "Reduce a hand's volume without muting it - useful when drilling the other hand":
    "Baisser le volume d'une main sans la couper, utile pour travailler l'autre main",
  "Remove every annotation on this song (Undo brings them back)":
    "Effacer toutes les annotations de cette chanson (Annuler les remet)",
  Rename: "Renommer",
  "Render sheet music on a white background even in dark mode":
    "Afficher la partition sur fond blanc même en mode sombre",
  "Require held notes": "Exiger les notes tenues",
  "Reset settings": "Réinitialiser les réglages",
  "Reset to 100%": "Remettre à 100 %",
  Restore: "Restaurer",
  "Restore backup": "Restaurer une sauvegarde",
  "Restore the original finger": "Remettre le doigté d'origine",
  Right: "Droite",
  "Right hand": "Main droite",
  "Save your songs (with finger edits and annotations), settings, best scores and stats to a file, to keep or to move to another device":
    "Enregistrer tes chansons (avec doigtés et annotations), réglages, meilleurs scores et stats dans un fichier, à garder ou à passer sur un autre appareil",
  "Scroll to seek": "Molette pour se déplacer",
  "Search the library": "Chercher dans la bibliothèque",
  "Search title or composer": "Chercher un titre ou un compositeur",
  "Select the music to read": "Sélectionne la musique à lire",
  "Set loop end (B) to current position": "Fin de boucle (B) à la position actuelle",
  "Set loop start (A) to current position": "Début de boucle (A) à la position actuelle",
  Settings: "Réglages",
  "Shapes (line, arrow, ellipse, rectangle)": "Formes (ligne, flèche, ellipse, rectangle)",
  Sharps: "Dièses",
  "Sheet music": "Partition",
  "SHEET MUSIC": "PARTITION",
  "Sheet music note names": "Noms des notes sur la partition",
  "Shift all notes up or down by semitones. Affects both audio playback and display.":
    "Monter ou descendre toutes les notes par demi-tons. Change le son et l'affichage.",
  "Shift audio scheduling by ±ms. Positive values play audio earlier - use this if you hear notes after the visual cue due to interface or Bluetooth latency.":
    "Décaler le son de ±ms. Une valeur positive joue le son plus tôt, utile si tu entends les notes après les avoir vues (latence de l'interface ou du Bluetooth).",
  "Show a live accuracy score in the header while you play along with a MIDI keyboard. Test Mode always shows its score.":
    "Afficher un score de précision en direct en haut pendant que tu joues sur un clavier MIDI. Le mode Test affiche toujours son score.",
  "Show accidentals as flats (D♭) instead of sharps (C♯)":
    "Afficher les altérations en bémols (D♭) au lieu de dièses (C♯)",
  "Show all notes": "Afficher toutes les notes",
  "Show each note's name on the sheet music noteheads (Sheet and All views). Half and whole notes keep an open ring so rhythm stays readable.":
    "Afficher le nom de chaque note sur les têtes de notes de la partition (vues Partition et Tout). Les blanches et les rondes gardent un anneau ouvert pour que le rythme reste lisible.",
  "Show finger number hints on the piano keyboard": "Afficher les doigtés sur le clavier",
  "Show measure numbers along the left edge of the falling notes view":
    "Afficher les numéros de mesure à gauche des notes qui tombent",
  "Show only C notes": "Afficher seulement les do",
  "Show only a subset of notes in the falling notes view": "Afficher seulement certaines notes",
  "Show only natural (white) key notes": "Afficher seulement les notes des touches blanches",
  "Show only sharp/flat (black) key notes": "Afficher seulement les notes des touches noires",
  "Show the original next to the sheet music": "Afficher l'original à côté de la partition",
  "Show what you drew on the score with the Pencil or the mouse. Hiding them keeps them saved.":
    "Afficher ce que tu as dessiné sur la partition. Masqué, c'est quand même gardé.",
  "Simpler rhythm": "Rythme plus simple",
  "Small hands": "Petites mains",
  "Soft expanding ring (default)": "Anneau doux qui s'agrandit (par défaut)",
  "Song title": "Titre de la chanson",
  "Sort by": "Trier par",
  "Sparkles drift off the bar sides as it falls":
    "Des étincelles s'échappent des côtés de la barre pendant sa chute",
  "Speed trainer": "Entraîneur de vitesse",
  "Speed trainer end percentage": "Pourcentage final de l'entraîneur",
  "Speed trainer start percentage": "Pourcentage de départ de l'entraîneur",
  "Speed trainer step percentage": "Pas de l'entraîneur de vitesse",
  "Splendid Grand Piano - high-quality sampled concert grand":
    "Piano à queue Splendid : piano de concert échantillonné de haute qualité",
  Stamps: "Tampons",
  "Stamps (music symbols)": "Tampons (symboles musicaux)",
  "Start speed": "Vitesse de départ",
  "Start test": "Commencer le test",
  Step: "Pas",
  "Stop and return to start": "Arrêter et revenir au début",
  "Stop drawing (Esc)": "Arrêter de dessiner (Échap)",
  "Sustain pedal": "Pédale de tenue",
  "Sustain pedal on your MIDI keyboard": "Pédale de tenue de ton clavier MIDI",
  "Sustained note ghost": "Trace des notes tenues",
  "Tempo % when trainer begins": "% de tempo au départ de l'entraîneur",
  "Tempo percentage to start from when the speed trainer resets":
    "Pourcentage de tempo de départ quand l'entraîneur se réinitialise",
  "Test results": "Résultats du test",
  "Text (tap to type, tap a text to edit)":
    "Texte (touche pour écrire, touche un texte pour le modifier)",
  "The instrument sound used when playing back notes. Switching loads new samples from the CDN.":
    "Le son d'instrument utilisé pour jouer les notes.",
  "The photo or PDF this was read from, next to the sheet music":
    "La photo ou le PDF d'origine, à côté de la partition",
  "The songs you practise most will show up here.":
    "Les chansons que tu pratiques le plus apparaîtront ici.",
  Today: "Aujourd'hui",
  Trail: "Traînée",
  Transpose: "Transposer",
  "Transpose in semitones": "Transposer par demi-tons",
  "Try again": "Réessayer",
  "Two bars count-in": "Décompte de deux mesures",
  Undo: "Annuler",
  "Use flats ♭": "Utiliser les bémols ♭",
  "Use whole image": "Utiliser toute l'image",
  View: "Vue",
  "Visual colour of the piano keyboard's white keys":
    "Couleur visuelle des touches blanches du clavier",
  "Visualize sustain pedal (CC64) on/off periods as semi-transparent bands in the falling notes view":
    "Montrer les moments où la pédale de tenue (CC64) est enfoncée par des bandes semi-transparentes",
  "WAV audio": "Audio WAV",
  "Wait hand": "Main en mode attente",
  "Wait mode hand": "Main du mode attente",
  "Waiting for you to play the correct note": "En attente de la bonne note",
  "Warm cream-toned piano keys": "Touches de piano crème chaudes",
  "When Wait mode is active, choose which hand's notes cause playback to pause until you play them":
    "En mode attente, choisis quelles notes de main mettent la lecture en pause jusqu'à ce que tu les joues",
  "When Wait mode is active, notes that should still be sounding must stay held (or sustained with the pedal). Let one go early and playback pauses at the next note until you press it again.":
    "En mode attente, les notes qui doivent encore sonner doivent rester tenues (ou tenues par la pédale). Si tu en relâches une trop tôt, la lecture s'arrête à la note suivante jusqu'à ce que tu la rejoues.",
  "When enabled, scrolling the mouse wheel on the falling notes canvas moves the playback position forward or backward":
    "Si activé, la molette sur les notes qui tombent avance ou recule la lecture",
  "When the file has sustain pedal (CC64), playback holds the sound of notes let go while the pedal is down, until it comes up. The keys and falling notes still show when each note ends.":
    "Si le fichier a une pédale de tenue (CC64), le son des notes relâchées continue tant que la pédale est enfoncée. Les touches et les notes montrent quand même la fin de chaque note.",
  "Which falling note bars display their pitch name": "Quelles barres de notes affichent leur nom",
  "Which keys on the piano keyboard display their note name":
    "Quelles touches du clavier affichent leur nom de note",
  White: "Blanc",
  "White score background": "Fond de partition blanc",
  "Works with two-track MIDI files": "Fonctionne avec les fichiers MIDI à deux pistes",
  Wrong: "Faux",
  "You can still play along on the on-screen keys.":
    "Tu peux quand même jouer sur les touches à l'écran.",
  "Your finger edits": "Tes doigtés modifiés",
  "Your practice time: days in a row, per day and per song":
    "Ton temps de pratique : jours de suite, par jour et par chanson",
  "Your songs on this device": "Tes chansons sur cet appareil",
  "Zoom in": "Zoom avant",
  "Zoom out": "Zoom arrière",
  "above the staff, where 3+ notes are played together":
    "au-dessus de la portée, quand 3 notes ou plus sont jouées ensemble",
  "affects all note labels": "touche tous les noms de notes",
  "appends digit to each note bar": "ajoute le chiffre sur chaque barre",
  "balance each hand independently": "régler chaque main séparément",
  "coloured border around note bars": "contour coloré autour des barres",
  "compensate for audio interface latency": "compenser la latence audio",
  "corner radius of note bars": "arrondi des coins des barres",
  "each note name its own colour, as in MuseScore":
    "chaque nom de note a sa couleur, comme dans MuseScore",
  "ghost at keyboard while pedal is held": "trace sur le clavier tant que la pédale est tenue",
  "horizontal grid lines at each beat": "lignes horizontales à chaque temps",
  "keep sheet music on white in dark mode": "garder la partition sur fond blanc en mode sombre",
  "mouse wheel scrubs playback position": "la molette déplace la lecture",
  "no chord wider than a fifth": "aucun accord plus large qu'une quinte",
  "notes ring on while the pedal is down": "les notes continuent tant que la pédale est enfoncée",
  "on note bars": "sur les barres de notes",
  "on the keyboard": "sur le clavier",
  "on the left edge of falling notes": "à gauche des notes qui tombent",
  "on the noteheads": "sur les têtes de notes",
  "one right-hand note per beat: runs and broken chords slow down":
    "une note de main droite par temps : gammes et arpèges ralentis",
  "pick your own colours": "choisis tes couleurs",
  "prevents staccato notes from disappearing": "empêche les notes courtes de disparaître",
  "ramps tempo up after each loop pass": "augmente le tempo après chaque boucle",
  "score while you play along (MIDI)": "score pendant que tu joues (MIDI)",
  "seconds of notes visible at once": "secondes de notes visibles à la fois",
  "separator lines between octaves": "lignes de séparation entre les octaves",
  "shaded bands show CC64 pedal regions": "des bandes montrent les passages avec pédale",
  "shift all notes by semitones": "décaler toutes les notes par demi-tons",
  "silent bars before playback starts": "mesures silencieuses avant le début",
  "sound used for playback": "son utilisé pour la lecture",
  "trills, turns and grace notes": "trilles, gruppettos et notes d'agrément",
  "try a demo piece": "essaie un morceau de démo",
  "visual when notes hit the keyboard": "effet visuel quand les notes touchent le clavier",
  "wait mode also pauses if you let go too early":
    "le mode attente s'arrête aussi si tu relâches trop tôt",
  "which hand triggers wait mode pauses": "quelle main déclenche les pauses du mode attente",
  "which notes appear in canvas": "quelles notes apparaissent",
  "with annotations": "avec annotations",
  "your drawings on the score (✎ button)": "tes dessins sur la partition (bouton ✎)",
  "● Waiting…": "● En attente…",
  "on GitHub": "sur GitHub",
  "0 bars": "0 mesure",
  "1 bar": "1 mesure",
  "2 bars": "2 mesures",
  // Full screen, landscape and remaining English texts (Dec 22, 2026)
  "Masters of the Universe theme · easy · left hand blue, right hand yellow":
    "Thème des Maîtres de l'Univers · facile · main gauche bleue, main droite jaune",
  "Full screen": "Plein écran",
  "Full screen (F)": "Plein écran (F)",
  "Full screen mode": "Mode plein écran",
  "Exit full screen (Esc)": "Quitter le plein écran (Échap)",
  "Back to start": "Revenir au début",
  "MIDI file (.mid, .midi): played as it is, with its sheet music made from it":
    "Fichier MIDI (.mid, .midi) : joué tel quel, avec sa partition créée à partir du fichier",
  "MusicXML (.musicxml, .xml, .mxl), or MusicXML text pasted: the cleanest sheet music":
    "MusicXML (.musicxml, .xml, .mxl), ou texte MusicXML collé : la partition la plus propre",
  "ABC notation (.abc), or ABC text pasted: made into sheet music":
    "Notation ABC (.abc), ou texte ABC collé : transformée en partition",
  "PDF of printed sheet music (.pdf): read by Audiveris":
    "PDF de partition imprimée (.pdf) : lu par Audiveris",
  "Photo or screenshot of sheet music (PNG, JPG, TIFF, HEIC): read by Audiveris":
    "Photo ou capture d'écran de partition (PNG, JPG, TIFF, HEIC) : lue par Audiveris",
  "Recording (MP3, WAV, M4A, OGG, FLAC, AAC): turned into notes by Basic Pitch":
    "Enregistrement (MP3, WAV, M4A, OGG, FLAC, AAC) : transformé en notes par Basic Pitch",
  "current time": "temps écoulé",
  "total duration": "durée totale",
  "Load a file to enable export": "Ouvre un fichier pour pouvoir exporter",
  "Pause until you play the correct note": "Pause jusqu'à ce que tu joues la bonne note",
  "Play the piece once and get a score": "Joue le morceau une fois et obtiens un score",
  "Start A/B loop from current position": "Démarrer la boucle A/B à la position actuelle",
  "Color theme: Violet": "Thème de couleurs : Violet",
  "Color theme: Classic": "Thème de couleurs : Classique",
  "Color theme: Ocean": "Thème de couleurs : Océan",
  "Color theme: Forest": "Thème de couleurs : Forêt",
  "Color theme: Cascade": "Thème de couleurs : Cascade",
  Classic: "Classique",
  Ocean: "Océan",
  Forest: "Forêt",
  "Colour every note by its pitch (C red, D orange, E yellow, F lime, G teal, A indigo, B pink). Sheet colours the noteheads; Everywhere also colours the falling notes and the pressed keys, in place of the hand colours.":
    "Colorer chaque note selon sa hauteur (Do rouge, Ré orange, Mi jaune, Fa vert lime, Sol turquoise, La indigo, Si rose). Partition colore les têtes de notes ; Partout colore aussi les notes qui tombent et les touches jouées, à la place des couleurs des mains.",
  "open a song to edit its fingers": "ouvre une chanson pour modifier ses doigtés",
  "Revert all": "Tout annuler",
  "Nothing to revert: no finger has been changed by hand":
    "Rien à annuler : aucun doigté n'a été changé à la main",
  Side: "Côté",
  original: "original",
  Bright: "Brillant",
  Harpsi: "Clavecin",
  Honky: "Bastringue",
  "Left hand volume": "Volume de la main gauche",
  "Right hand volume": "Volume de la main droite",
  "Buy me a metronome": "Offre-moi un métronome",
  "Back up": "Sauvegarder",
  "Your songs, edits and scores stay on this device. Files are only sent to the app's own server to be converted, and nothing is collected.":
    "Tes chansons, modifications et scores restent sur cet appareil. Les fichiers ne sont envoyés au serveur de l'application que pour être convertis, et rien n'est collecté.",
  "Switch to English": "Passer en anglais",
  "Save the current score in another format":
    "Enregistrer la partition actuelle dans un autre format",
  Generate: "Générer",
  "Generate finger number hints using the Parncutt algorithm":
    "Générer des indications de doigtés avec l'algorithme de Parncutt",
  "no notes changed by hand": "aucune note changée à la main",
  Recent: "Récentes",
  Title: "Titre",
  Added: "Ajoutée",
  Level: "Niveau",
  song: "chanson",
  songs: "chansons",
  "Add to favourites": "Ajouter aux favoris",
  "Remove from favourites": "Retirer des favoris",
  "Added today": "Ajoutée aujourd'hui",
  "A minute a day keeps it going": "Une minute par jour suffit pour continuer",
  "Last 16 weeks": "16 dernières semaines",
  "Time counts while a song plays, and while you play with it paused. It stays on this device.":
    "Le temps compte pendant qu'une chanson joue, et pendant que tu joues quand elle est en pause. Il reste sur cet appareil.",
  Dismiss: "Fermer",
  "Dismiss error": "Fermer l'erreur",
  today: "aujourd'hui",
  yesterday: "hier",
  "Last today": "Dernière fois aujourd'hui",
  "Last yesterday": "Dernière fois hier",
};

export const FR_PATTERNS: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/^Connected: (.+)$/, (m) => "Connecté : " + m[1]],
  [/^([0-9]+) \/ 37 keys tested$/, (m) => m[1] + " / 37 touches testées"],
  [/^Section ([0-9]+)$/, (m) => "Section " + m[1]],
  [/^([0-9]+) · Warm-up$/, (m) => m[1] + " · Échauffement"],
  // Home song cards: "number · composer"
  [/^(\d+) · Traditional$/, (m) => `${m[1]} · Traditionnel`],
  [/^(\d+) · Tchaikovsky$/, (m) => `${m[1]} · Tchaïkovski`],
  [/^(\d+) · Easy$/, (m) => `${m[1]} · Facile`],
  [/^Last (\\d+) days ago$/, (m) => `Dernière fois il y a ${m[1]} jours`],
  [/^(\\d+) days ago$/, (m) => `il y a ${m[1]} jours`],
  [/^Last last week$/, () => "Dernière fois la semaine dernière"],
  [/^Last (\\d+) weeks ago$/, (m) => `Dernière fois il y a ${m[1]} semaines`],
  [
    /^"(.+)" is already in your library: opened it with your edits\.$/,
    (m) => `« ${m[1]} » est déjà dans ta bibliothèque : ouverte avec tes modifications.`,
  ],
  [/^Played (\d+) days ago$/, (m) => `Jouée il y a ${m[1]} jours`],
  [
    /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+): no practice$/,
    (m) =>
      `${{ Mon: "lun.", Tue: "mar.", Wed: "mer.", Thu: "jeu.", Fri: "ven.", Sat: "sam.", Sun: "dim." }[m[1]]} ${m[3]} ${{ Jan: "janv.", Feb: "févr.", Mar: "mars", Apr: "avr.", May: "mai", Jun: "juin", Jul: "juil.", Aug: "août", Sep: "sept.", Oct: "oct.", Nov: "nov.", Dec: "déc." }[m[2]]} : pas de pratique`,
  ],
  [
    /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+): (.+)$/,
    (m) =>
      `${{ Mon: "lun.", Tue: "mar.", Wed: "mer.", Thu: "jeu.", Fri: "ven.", Sat: "sam.", Sun: "dim." }[m[1]]} ${m[3]} ${{ Jan: "janv.", Feb: "févr.", Mar: "mars", Apr: "avr.", May: "mai", Jun: "juin", Jul: "juil.", Aug: "août", Sep: "sept.", Oct: "oct.", Nov: "nov.", Dec: "déc." }[m[2]]} : ${m[4]}`,
  ],
  [/^Open (.+)$/, (m) => `Ouvrir ${m[1]}`],
  [/^Level (\d+) · (.+) · (.+)$/, (m) => `Niveau ${m[1]} · ${m[2]} · ${m[3]}`],
  [
    /^Level (\d+): (Beginner|Elementary|Easy|Intermediate|Advanced|.*), estimated from the notes per second, chord size, range and key$/,
    (m) =>
      `Niveau ${m[1]} : ${{ Beginner: "débutant", Elementary: "élémentaire", Easy: "facile", Intermediate: "intermédiaire", Advanced: "avancé" }[m[2]] ?? m[2]}, estimé d'après les notes par seconde, la taille des accords, l'étendue et la tonalité`,
  ],
  [/^All (\d+) songs →$/, (m) => `Les ${m[1]} chansons →`],
];
