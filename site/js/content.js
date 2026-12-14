/*
  12 days of Hyrax (and extras) — everything editable lives in this file.

  WRITING THE NOTES
  Each card has a `note` field. Leave it as '' until you've written it; empty notes show a
  dashed "not written yet" box so you can see what's missing. Use backticks for notes that
  span several lines. A blank line starts a new paragraph; a single line break is kept as-is.
  Your text is shown exactly as typed (no formatting, no HTML).

    note: `First line of a paragraph
  second line, same paragraph.

  A new paragraph.`,

  Card ids ('day-01' …) are used to remember progress in the browser, so don't rename them.
*/
(function (root) {
  var gift = {
    title: '12 days of Hyrax (and extras)',

    // Optional small gilt line under the cover title. '' hides it.
    coverSubtitle: '',
    // Optional gilt inscription under the cover photograph. '' hides it.
    coverInscription: '',
    // Optional greeting on the title page. '' hides it.
    greeting: '',
    // Optional sign-off on the last page. '' hides it.
    signOff: '',

    // Optional how-to line on the title page. '' hides it.
    instruction: '',
    completion: 'All twelve! The hyrax committee is very pleased.',

    extrasTitle: 'A few unscheduled visitors',
    // 'after-main' = extras open once all twelve are read; 'immediate' = open from the start.
    extrasPolicy: 'after-main',

    mainCards: [
      {
        id: 'day-01', day: 1, title: 'A very small Christmas',
        common: 'Rock hyrax', latin: 'Procavia capensis',
        art: { kind: 'sticker', src: 'assets/photos/01-hyrax-front.webp', w: 760, h: 818, tilt: -2,
          alt: 'A rock hyrax standing on a sunlit rock, looking straight at the camera' },
        sound: 'hyraxAwawa',
        note: `To my dear hog,

Merry Christmas. This is a little interactive card with poems.

I hope you will continue to be good always, and thank you for your patience with me. I know I can be difficult some days.

I love you, and please enjoy the brown creatures.`,
      },
      {
        id: 'day-02', day: 2, title: 'Marmot on duty',
        common: 'Alpine marmot', latin: 'Marmota marmota',
        art: { kind: 'sticker', src: 'assets/photos/02-marmot-standing.webp', w: 640, h: 970, tilt: 1.5,
          alt: 'An Alpine marmot standing bolt upright, keeping watch' },
        sound: 'marmotWhistles',
        note: `On Yuletide, he rises,
scans the hills, whistles when the sky goes still.
The smell of char and oak, nothing new —
the marmot looks for you.`,
      },
      {
        id: 'day-03', day: 3, title: 'A good rock',
        common: 'Rock hyrax', latin: 'Procavia capensis',
        art: { kind: 'print', src: 'assets/photos/03-hyrax-good-rock.webp', w: 860, h: 685, tilt: 2, tape: ['tl'],
          alt: 'A rock hyrax basking on a big red boulder against a blue sky' },
        note: `Faraway, a brown shadow atop a rock
swallowed the sun, then shuffled over.
Mud and gravel, it cares not for clocks,
scanning only for roasted Christmas trimmings.`,
      },
      {
        id: 'day-04', day: 4, title: 'Rambo arrives',
        common: 'Domestic ram', latin: 'Ovis aries', name: 'Rambo',
        art: { kind: 'sticker', src: 'assets/rambo/04-rambo-bleat.webp', w: 760, h: 985, tilt: 4,
          alt: 'Rambo the ram mid-bleat, mouth wide open' },
        note: `Bam! A ram barges through
with both horns and lots to say,
threw his head back, mouth so wide,
and a tight Christmas salutation.`,
      },
      {
        id: 'day-05', day: 5, title: 'Little winter loaf',
        common: 'Rock hyrax', latin: 'Procavia capensis',
        art: { kind: 'sticker', src: 'assets/photos/05-hyrax-loaf.webp', w: 820, h: 767, tilt: -1,
          alt: 'A plump rock hyrax resting on a rock like a loaf of bread' },
        note: `Now this wintry holiday
sees a little loaf with eyes and fur,
who will not slice, will not stir,
stretching wide into prone by the hearth.`,
      },
      {
        id: 'day-06', day: 6, title: 'Marmot weather report',
        common: 'Marmots', latin: 'Marmota sp.',
        art: { kind: 'engraving', src: 'assets/illustrations/06-marmots-heubach.webp', w: 780, h: 599,
          caption: 'Walter Heubach (1865–1923)', mark: 'circle',
          alt: 'Pen drawing of two marmots, one standing upright on lookout' },
        sound: 'marmotWhistle',
        note: `The lookout whistles.
His partner checks, sniffs for toads —
nothing in the hole — and searches for sun.
They curl up as Christmas evensong comes.`,
      },
      {
        id: 'day-07', day: 7, title: 'The council of hyrax',
        common: 'Rock hyrax', latin: 'Procavia capensis',
        art: { kind: 'print', src: 'assets/photos/07-hyrax-council.webp', w: 900, h: 667, tilt: -1.5, tape: ['top'],
          alt: 'Three rock hyraxes huddled together on a sunny ledge' },
        sound: 'hyraxCall',
        note: `Three seats, the good and bad,
brandishing their paws, sitting close.
A lavish council, searching for Christmas presents,
only waiting for springtime soup.`,
      },
      {
        id: 'day-08', day: 8, title: 'Unscheduled ram activity',
        common: 'Domestic ram', latin: 'Ovis aries', name: 'Rambo',
        art: { kind: 'print', src: 'assets/rambo/08-rambo-christmas-tree.webp', w: 860, h: 749, tilt: -2.5, tape: ['tl', 'br'],
          alt: 'Rambo the ram indoors, sniffing the decorations on a Christmas tree' },
        note: `Ouch! Go away!
He came and nosed the Christmas tree,
each bauble and bell, branch and light,
and lingered, faded into the night.`,
      },
      {
        id: 'day-09', day: 9, title: 'An important announcement',
        common: 'Yellow-spotted hyrax', latin: 'Heterohyrax brucei',
        art: { kind: 'print', src: 'assets/photos/09-hyrax-yellow-spotted.webp', w: 720, h: 716, tilt: 1.2,
          alt: 'A yellow-spotted hyrax peering at the camera through twigs' },
        sound: 'hyraxScream',
        note: `Announcement time.
He pushed the twigs aside, proudly grinning.
Happy holidays, pup.
I'm gland you're near at hand.`,
      },
      {
        id: 'day-10', day: 10, title: 'Marmot hibernation committee',
        common: 'Alpine marmots', latin: 'Marmota marmota',
        art: { kind: 'engraving', src: 'assets/illustrations/10-marmot-colony-1834.webp', w: 780, h: 677,
          caption: 'The Penny Magazine, 1834',
          alt: 'An 1834 woodcut of a colony of Alpine marmots gathered by their burrows' },
        sound: 'marmotWhistles',
        note: `The council returns, vote to shut the hill
and sleep beneath a winter two feet deep.
The minutes end with one small Christmas note:
wake us up when the warm days vote.`,
      },
      {
        id: 'day-11', day: 11, title: 'One more little guy',
        common: 'Rock hyrax', latin: 'Procavia capensis',
        art: { kind: 'engraving', src: 'assets/illustrations/11-hyrax-pallas-1766.webp', w: 780, h: 571,
          caption: 'Pallas, Miscellanea zoologica, 1766',
          alt: 'A 1766 engraving of a very round rock hyrax in a landscape' },
        note: `Drawn long before this book was planned,
he steps out of copper-stained land,
round and careless as then,
joins this Christmas day, and stays again.`,
      },
      {
        id: 'day-12', day: 12, title: 'From the whole lot of us',
        common: '', latin: 'Procavia capensis, Marmota marmota, Ovis aries',
        art: {
          kind: 'collage',
          alt: 'A hyrax, a marmot and Rambo the ram pasted onto an old hyrax woodcut',
          base: { src: 'assets/illustrations/hyrax-woodcut-1835.webp', w: 780, h: 687 },
          layers: [
            { src: 'assets/photos/12-marmot-peeking.webp', w: 520, h: 415, x: 2, y: 54, width: 46, tilt: -6 },
            { src: 'assets/rambo/incident-rambo-peek.webp', w: 560, h: 559, x: 52, y: 44, width: 46, tilt: 5 },
            { src: 'assets/photos/12-hyrax-upright.webp', w: 520, h: 725, x: 30, y: 30, width: 40, tilt: -1 },
          ],
        },
        note: `I hope you enjoyed playing with marmots and hyraxes (plus Rambo) this Christmas, little one.

May you always be blessed and have fun.

From,
Roast Pig`,
      },
    ],

    extras: [
      {
        id: 'extra-rambo', label: 'A', title: 'The Rambo incident',
        common: 'Domestic ram', latin: 'Ovis aries', name: 'Rambo',
        art: { kind: 'print', src: 'assets/rambo/extra-rambo-snoot.webp', w: 760, h: 760, tilt: 3, tape: ['tr'],
          stamp: 'Unscheduled ram activity',
          alt: "Rambo's nose pressed right up against the camera" },
        sound: 'ramboHeadbutt',
        note: `Bam, again.
Nose first, a crumb still stuck,
horns somewhere behind the greeting.
I got that dawg in me.`,
      },
      {
        id: 'extra-hyrax', label: 'B', title: 'The emergency hyrax',
        common: 'Rock hyrax', latin: 'Procavia capensis',
        art: { kind: 'print', src: 'assets/photos/extra-hyrax-closeup.webp', w: 760, h: 539, tilt: -2.5, tape: ['tl'],
          alt: "A rock hyrax's whiskery face looming up at the camera" },
        sound: 'hyraxScreamTwice',
        note: `Emergency.
He leans in before the reason,
whiskers first, both eyes wide,
and the scream is the whole report.`,
      },
      {
        id: 'extra-marmot', label: 'C', title: 'A bonus marmot',
        common: 'Alpine marmot', latin: 'Marmota marmota',
        art: { kind: 'print', src: 'assets/photos/extra-marmot-portrait.webp', w: 760, h: 583, tilt: 1.8, tape: ['top'],
          alt: 'An Alpine marmot sitting on a boulder' },
        sound: 'marmotWhistle',
        note: `One more seat.
Snow on the head, teeth at the ready,
he whistles once and folds his paws.
Nothing left to report. Merry Christmas.`,
      },
    ],

    // Rambo's interruptions: each plays once per journey, when moving on from a newly read day.
    incidents: [
      {
        id: 'rambo-peek', afterDay: 4, treatment: 'peek',
        caption: 'Unscheduled ram activity',
        art: { src: 'assets/rambo/incident-rambo-peek.webp', w: 560, h: 559 },
        sound: 'ramboHum',
      },
      {
        id: 'rambo-headbutt', afterDay: 8, treatment: 'headbutt',
        caption: 'Rambo was here',
        art: { src: 'assets/rambo/incident-rambo-headbutt.webp', w: 560, h: 623 },
        sound: 'ramboHeadbutt',
      },
    ],

    // Short local clips. `volume` is 0–1.
    sounds: {
      hyraxAwawa:       { src: 'assets/audio/hyrax-awawa.mp3',        label: 'Hyrax AWAWA', volume: 0.75 },
      hyraxAwa:         { src: 'assets/audio/hyrax-awa.mp3',          label: 'Hyrax AWA', volume: 0.75 },
      hyraxCall:        { src: 'assets/audio/hyrax-call.mp3',         label: 'Rock hyrax call', volume: 0.75 },
      hyraxScream:      { src: 'assets/audio/hyrax-scream.mp3',       label: 'Rock hyrax scream', volume: 0.6 },
      hyraxScreamTwice: { src: 'assets/audio/hyrax-scream-twice.mp3', label: 'Rock hyrax screams', volume: 0.6 },
      marmotWhistles:   { src: 'assets/audio/marmot-whistles.mp3',    label: 'Alpine marmot whistles', volume: 0.7 },
      marmotWhistle:    { src: 'assets/audio/marmot-whistle.mp3',     label: 'Alpine marmot whistle', volume: 0.7 },
      ramboHum:         { src: 'assets/audio/rambo-hum.mp3',          label: 'Rambo', volume: 0.8 },
      ramboHeadbutt:    { src: 'assets/audio/rambo-headbutt-ow.mp3',  label: 'Rambo head-butt', volume: 0.7 },
    },
    // Loops while sounds are on. `duck` is the level while an animal clip is playing.
    music: { src: 'assets/audio/let-it-snow.mp3', volume: 0.14, duck: 0.05 },
    // Played once when sounds are switched on, so it's clear they work.
    soundCheck: 'hyraxAwa',
  };

  if (typeof module === 'object' && module.exports) module.exports = gift;
  else root.HYRAX_GIFT = gift;
})(typeof self !== 'undefined' ? self : this);
