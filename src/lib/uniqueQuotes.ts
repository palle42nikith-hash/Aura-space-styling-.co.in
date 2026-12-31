export interface ProductQuoteEntry {
  quoteTitle: string;
  quoteSubtitle: string;
  accentColor: string;
}

/**
 * Guaranteed 1-to-1 unique editorial quotes, Sanskrit shlokas (in English script),
 * automotive engine / HP / 4x4 spec lines, iconic anime taglines, and kids dreamer copy.
 * Every single product ID in the catalog maps to its own distinct sentence — zero repeats.
 */
export const UNIQUE_PRODUCT_QUOTES: Record<string, ProductQuoteEntry> = {
  // ─── MEN'S TEES: CARS (10) ───
  'ii-car-01': {
    quoteTitle:
      'Built in the quiet hours past midnight: 2.6L inline-six breathing through twin spools until the horizon bends into crimson taillights.',
    quoteSubtitle: 'RB26 · 620 HP · TWIN-TURBO AWD · 8,500 RPM',
    accentColor: '#EF4444',
  },
  'ii-car-02': {
    quoteTitle:
      'No computers, no apologies—just 426 cubic inches of cast-iron thunder turning raw quarter-mile asphalt into rolling smoke.',
    quoteSubtitle: 'V8 7.0L · 425 HP · 4-SPEED MANUAL · 1969 SPEC',
    accentColor: '#F59E0B',
  },
  'ii-car-03': {
    quoteTitle:
      'Sideways is the fastest line through the mist when a naturally aspirated inline-six sings at eight thousand revs.',
    quoteSubtitle: 'S54 3.2L · 333 HP · RWD LSD · DRIFT CHASSIS',
    accentColor: '#06B6D4',
  },
  'ii-car-04': {
    quoteTitle:
      'Carved from wind tunnels and tunnel echoes—twelve cylinders screaming in perfect order beneath a blade of sodium light.',
    quoteSubtitle: 'V12 6.5L · 770 HP · 350 KM/H · MID-ENGINE',
    accentColor: '#D4A359',
  },
  'ii-car-05': {
    quoteTitle:
      'When carbon fiber meets twin-turbo precision at 1,600 horsepower, even the horizon struggles to keep pace.',
    quoteSubtitle: '5.0L TWIN-TURBO V8 · 1,600 HP · 480+ KM/H',
    accentColor: '#38BDF8',
  },
  'ii-car-06': {
    quoteTitle:
      'Roads are merely suggestions when three locking differentials, low-range torque, and 4x4 steel lead the expedition.',
    quoteSubtitle: '4X4 · 4.0L BITURBO V8 · 577 HP · TRIPLE LOCK',
    accentColor: '#D4A359',
  },
  'ii-car-07': {
    quoteTitle:
      'Four crimson rings fading into Tokyo rain—the monster that forced every continent to rewrite the rulebook of speed.',
    quoteSubtitle: 'BNR34 · 2.6L TWIN-TURBO · ATTESA 4WD · 6-SPEED',
    accentColor: '#EF4444',
  },
  'ii-car-08': {
    quoteTitle:
      'Balanced on a razor edge of rear-engine physics, forged through endurance circuits until nine thousand RPM feels like home.',
    quoteSubtitle: '4.0L FLAT-SIX · 518 HP · 9,000 RPM · GT AERO',
    accentColor: '#E5E7EB',
  },
  'ii-car-09': {
    quoteTitle:
      'Four titanium pipes echoing off concrete canyon walls—raw naturally aspirated acoustics that modern silence will never replace.',
    quoteSubtitle: 'V10 5.2L · 630 HP · 4X4 LAUNCH · QUAD TITANIUM',
    accentColor: '#F59E0B',
  },
  'ii-car-10': {
    quoteTitle:
      'Angular shadows, pop-up beams, and mechanical boost—a timeless tribute to the analog era when machines had a soul.',
    quoteSubtitle: 'TURBO 4-CYL · 1987 SPEC · 280 HP · RWD',
    accentColor: '#06B6D4',
  },

  // ─── MEN'S TEES: ANIME (8) ───
  'ii-ani-01': {
    quoteTitle:
      'A single breath stills the storm; a single unsheathed blade divides hesitation from destiny.',
    quoteSubtitle: 'RONIN ARCHIVE · SUMI-E INK · ARC 01',
    accentColor: '#06B6D4',
  },
  'ii-ani-02': {
    quoteTitle:
      'Those who break the rules are scum, but those who abandon their comrades are worse than scum.',
    quoteSubtitle: 'SHINOBI CODE · SHADOW DIVISION · ARC 04',
    accentColor: '#E5E7EB',
  },
  'ii-ani-03': {
    quoteTitle:
      'Power is never granted by resting in comfort—it is forged in the roar when you refuse to stay down.',
    quoteSubtitle: 'AWAKENED FORM · VOLTAGE MAX · CHAPTER 07',
    accentColor: '#F59E0B',
  },
  'ii-ani-04': {
    quoteTitle:
      'No matter how violent the tide or how distant the horizon, a free soul sets sail and never turns back.',
    quoteSubtitle: 'GRAND HORIZON · VOYAGER CREW · LOG 09',
    accentColor: '#38BDF8',
  },
  'ii-ani-05': {
    quoteTitle:
      'Even the smallest spark carries a tempest inside—train the heart before you command the lightning.',
    quoteSubtitle: 'ELEMENTAL ORDER · SPIRIT RANK S · VOL. 02',
    accentColor: '#F59E0B',
  },
  'ii-ani-06': {
    quoteTitle:
      'When silence fills the arena and two fingers rise, the world bends to the weight of absolute mastery.',
    quoteSubtitle: 'DOMAIN SEAL · CURSED ARC 06 · 0.2 SEC',
    accentColor: '#A855F7',
  },
  'ii-ani-07': {
    quoteTitle:
      'Steel remembers every impact, yet it is the defiant pulse inside the cockpit that refuses to shut down.',
    quoteSubtitle: 'UNIT-07 SYNC · 400% OUTPUT · NEO-TOKYO',
    accentColor: '#06B6D4',
  },
  'ii-ani-08': {
    quoteTitle:
      'Stand unshaken when a giant blocks the sun; courage begins the exact second fear demands you kneel.',
    quoteSubtitle: 'TITAN HORIZON · WALL BREACH · ARC 08',
    accentColor: '#EF4444',
  },

  // ─── MEN'S TEES: MYTHOLOGY & SANSKRIT DHARMA (11) ───
  'ee-myt-01': {
    quoteTitle:
      'Daivadhinam jagat sarvam, mantradhinam tu daivatam—even when the world turns away, a noble heart never trades loyalty for survival.',
    quoteSubtitle: 'SURYAPUTRA KARNA · KAVACHA & KUNDALA',
    accentColor: '#D4A359',
  },
  'ee-myt-02': {
    quoteTitle:
      'True strength is not measured by the mountains you can move, but by the humility with which you serve Dharma.',
    quoteSubtitle: 'BUDDHIR BALAM YASHO DHAIRYAM · SUNDARA KANDA',
    accentColor: '#F59E0B',
  },
  'ee-myt-03': {
    quoteTitle:
      'Karmanye vadhikaraste ma phaleshu kadachana—steady the bow, quiet the doubt, and act with unwavering precision.',
    quoteSubtitle: 'BHAGAVAD GITA · CHAPTER 2 · VERSE 47',
    accentColor: '#38BDF8',
  },
  'ee-myt-04': {
    quoteTitle:
      'Yada yada hi dharmasya glanir bhavati bharata—whenever darkness rises to eclipse truth, eternal light returns to restore the balance.',
    quoteSubtitle: 'BHAGAVAD GITA · CHAPTER 4 · VERSE 7',
    accentColor: '#06B6D4',
  },
  'ee-myt-05': {
    quoteTitle:
      'Ramo vigrahavan dharmah—righteousness is not a convenient path in calm weather; it is the vow you keep when everything burns.',
    quoteSubtitle: 'MARYADA PURUSHOTTAMA · VALMIKI RAMAYANA',
    accentColor: '#EF4444',
  },
  'ee-myt-06': {
    quoteTitle:
      'Neither stone, nor twilight, nor arrogance can bind the protector who answers a single fearless prayer.',
    quoteSubtitle: 'UGRA NARASIMHA · PILLAR OF DHARMA · SANDHYA',
    accentColor: '#F59E0B',
  },
  'ee-myt-07': {
    quoteTitle:
      'Om tryambakam yajamahe sugandhim pushtivardhanam—where noise dissolves into cosmic ash, stillness reveals infinite power.',
    quoteSubtitle: 'MAHADEVA · TANDAVA & STILLNESS · KAILASA',
    accentColor: '#7DD3FC',
  },
  'ee-myt-08': {
    quoteTitle:
      'Ya devi sarvabhuteshu shakti-rupena samsthita—the fierce grace that dismantles illusion and turns terror back toward the shadows.',
    quoteSubtitle: 'DEVI MAHATMYA · ADI SHAKTI · CHAPTER 5',
    accentColor: '#DC2626',
  },
  'ee-myt-09': {
    quoteTitle:
      'Born above the clouds where serpents cannot reach—true freedom demands the courage to carry the storm on your own wings.',
    quoteSubtitle: 'SUPARNA GARUDA · VEDIC SKY SOVEREIGN',
    accentColor: '#D4A359',
  },
  'ee-myt-10': {
    quoteTitle:
      'Enter the labyrinth knowing the exit may never come; legacy belongs to the warrior who fights until the final breath.',
    quoteSubtitle: 'CHAKRAVYUHA · DAY 13 · KURUKSHETRA',
    accentColor: '#F59E0B',
  },
  'ee-myt-11': {
    quoteTitle:
      'Satyameva jayate nanritam—when kings forget justice and power turns cruel, the sage sets down the scroll and lifts the axe.',
    quoteSubtitle: 'BHARGAVA PARASHURAMA · ETERNAL VOW',
    accentColor: '#E5E7EB',
  },

  // ─── MEN'S OUTERWEAR (6) ───
  'm-hd-01': {
    quoteTitle:
      'Tamso ma jyotir gamaya—even the darkest eclipse is only proof that the sun still burns behind the shadow.',
    quoteSubtitle: '420 GSM FLEECE · SOLAR ARCHIVE · DROP 02',
    accentColor: '#F59E0B',
  },
  'm-hd-02': {
    quoteTitle:
      'Six hundred horses, zero traction control, and one wet highway—velocity reveals who you really are at redline.',
    quoteSubtitle: '400 GSM · 3.0L TWIN-TURBO · 600 HP · AWD',
    accentColor: '#EF4444',
  },
  'm-hd-03': {
    quoteTitle:
      'A master strikes once without waste of breath; ink on raw cotton carries the stillness of a thousand winters.',
    quoteSubtitle: '380 GSM BONE COTTON · KYOTO CALLIGRAPHY',
    accentColor: '#18181B',
  },
  'm-jk-01': {
    quoteTitle:
      'Dharmo rakshati rakshitah—walk toward true north even when the map ends and the wind pushes hard against your back.',
    quoteSubtitle: '440 GSM WORKWEAR · COMPASS EDITION · 01',
    accentColor: '#D4A359',
  },
  'm-jk-02': {
    quoteTitle:
      'Engineered for thin air and late departures—carbon downforce, twin intercoolers, and zero drag left behind.',
    quoteSubtitle: 'BOMBER SPEC · 850 HP · AERO WING · 4X4',
    accentColor: '#7DD3FC',
  },
  'm-jk-03': {
    quoteTitle:
      'Udyamena hi sidhyanti karyani—dawn favors the hands that wake before the crowd and build something meant to outlast them.',
    quoteSubtitle: '440 GSM CHORE · SUNRISE DISCIPLINE · DROP 02',
    accentColor: '#D4A359',
  },

  // ─── WOMEN'S WEAR (12) ───
  'w-ct-01': {
    quoteTitle:
      'Padma patram ivambhasa—rooted in dark water yet untouched by mud, blooming quietly under the midnight moon.',
    quoteSubtitle: 'BHAGAVAD GITA 5.10 · LUNAR SERIES · 220 GSM',
    accentColor: '#7DD3FC',
  },
  'w-ct-02': {
    quoteTitle:
      'Time does not rush the constellations; move with calm certainty and let your own orbit define the season.',
    quoteSubtitle: 'SOLSTICE ARCHIVE · GOLDEN HOUR · DROP 02',
    accentColor: '#D4A359',
  },
  'w-ct-03': {
    quoteTitle:
      'She who outgrew every small room learned to navigate by starlight instead of waiting for permission.',
    quoteSubtitle: 'ANIME ATELIER · SKYWARD ARC · 220 GSM',
    accentColor: '#C4B5FD',
  },
  'w-bt-01': {
    quoteTitle:
      'Every metamorphosis looks like chaos right before chrome wings catch the neon light and leave the ground behind.',
    quoteSubtitle: 'CYBER METAMORPH · RIB KNIT · TOKYO 2026',
    accentColor: '#7DD3FC',
  },
  'w-bt-02': {
    quoteTitle:
      'Softness is never weakness—even a single crimson petal carries the quiet defiance of spring returning through ash.',
    quoteSubtitle: 'SHAKTI EDITION · BONE COTTON · DROP 02',
    accentColor: '#991B1B',
  },
  'w-bt-03': {
    quoteTitle:
      'Precision curves, midnight braking, and a sharp silver edge—built to turn corners faster than anyone expects.',
    quoteSubtitle: 'MOTORSPORT ATELIER · 420 HP · CHASSIS W03',
    accentColor: '#E5E7EB',
  },
  'w-ch-01': {
    quoteTitle:
      'Coiled energy sleeps inside stillness; shed the old skin without hesitation when destiny calls you higher.',
    quoteSubtitle: 'ANANTA EDITION · 360 GSM CROPPED FLEECE',
    accentColor: '#D4A359',
  },
  'w-ch-02': {
    quoteTitle:
      'If the sky refuses to hand you a clear path, trace your own constellations and rewrite the star chart.',
    quoteSubtitle: 'CELESTIAL ANIME · STARLOG 02 · 360 GSM',
    accentColor: '#38BDF8',
  },
  'w-ch-03': {
    quoteTitle:
      'Tejasvi navadhitamastu—let our courage stay luminous, unbroken, and fierce enough to warm the coldest morning.',
    quoteSubtitle: 'UPANISHAD VERSE · BONE FLEECE · DROP 02',
    accentColor: '#92400E',
  },
  'w-hd-01': {
    quoteTitle:
      'Drawn not to loud spotlights, but to quiet silver moonlight that only reveals its glow to patient eyes.',
    quoteSubtitle: 'NOCTURNE LORE · 380 GSM RELAXED FIT',
    accentColor: '#CBD5E1',
  },
  'w-hd-02': {
    quoteTitle:
      'Against the current, two spirits swim upstream until the waterfall itself turns them into dragons.',
    quoteSubtitle: 'KOI LEGEND · RIVER GATE ARC · 400 GSM',
    accentColor: '#EF4444',
  },
  'w-hd-03': {
    quoteTitle:
      'Aham brahmasmi—the peace you keep searching for in distant cities has been humming quietly inside your own chest.',
    quoteSubtitle: 'VEDANTA SERIES · 380 GSM BONE COTTON',
    accentColor: '#78350F',
  },

  // ─── KIDS' WEAR (6) ───
  'k-tee-01': {
    quoteTitle:
      'Small footprints can still echo across galaxies—stay curious, stay kind, and roar louder than every cloud.',
    quoteSubtitle: 'JUNIOR EXPLORER · AGES 3–5 · 200 GSM COTTON',
    accentColor: '#0E7490',
  },
  'k-tee-02': {
    quoteTitle:
      'Count down from ten, pack your wildest dreams, and blast past the moon before bedtime even starts.',
    quoteSubtitle: 'STAR CADET · 4X4 SPACE ROVER · AGES 5–8',
    accentColor: '#38BDF8',
  },
  'k-tee-03': {
    quoteTitle:
      'Every bright dream starts as a tiny spark of stardust—believe in your own magic and shine wherever you go.',
    quoteSubtitle: 'STARLIGHT CLUB · AGES 4–7 · SOFT ORGANIC',
    accentColor: '#9D174D',
  },
  'k-hd-01': {
    quoteTitle:
      'Brave enough for tall trees, gentle enough for good friends—the finest explorers carry warm hearts into every trail.',
    quoteSubtitle: 'FOREST CUB EDITION · AGES 3–6 · 320 GSM',
    accentColor: '#F59E0B',
  },
  'k-hd-02': {
    quoteTitle:
      'Tiny pit crew, giant turbo dreams—four wheels, big smiles, and unstoppable imagination on every lap.',
    quoteSubtitle: 'MINI TURBO SPEC · 4X4 RALLY · AGES 5–8',
    accentColor: '#EF4444',
  },
  'k-ct-01': {
    quoteTitle:
      'After every rainy afternoon, the sky paints its brightest colors just to remind you how far you can fly.',
    quoteSubtitle: 'CLOUD NINE SERIES · AGES 6–8 · 220 GSM',
    accentColor: '#0369A1',
  },
};
