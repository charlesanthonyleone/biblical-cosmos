export type CitationSource = 'bible' | 'enoch' | 'apocrypha';

export interface Citation {
  ref: string;
  source: CitationSource;
  quote: string;
}

export interface CosmosLayerInfo {
  id: LayerId;
  name: string;
  subtitle: string;
  color: string;
  origScript: string;
  translit: string;
  meaning: string;
  description: string;
  actionLabel?: string;
  actionType?: 'follow-sun' | 'follow-moon' | 'fly-throne' | 'fly-sheol';
  citations: Citation[];
}

export type LayerId =
  | 'throne'
  | 'watersAbove'
  | 'firmament'
  | 'gatesWindows'
  | 'luminaries'
  | 'earth'
  | 'pillars'
  | 'tehom'
  | 'sheol';

export interface LandmarkInfo {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  latDeg: number;
  lonDeg: number;
  origScript: string;
  translit: string;
  meaning: string;
  description: string;
  citations: Citation[];
}

export interface CreationDayInfo {
  day: number;
  title: string;
  ref: string;
  summary: string;
  visibleLayers: LayerId[];
  citations: Citation[];
}

export const LAYERS: CosmosLayerInfo[] = [
  {
    id: 'throne',
    name: 'Highest Heaven & Throne',
    subtitle: 'Sapphire Pavement & Crystal Sea',
    color: '#9ecbff',
    origScript: 'שְׁמֵי הַשָּׁמַיִם',
    translit: 'Šĕmê Haššāmayim',
    meaning: 'Heaven of Heavens',
    description:
      'Above the celestial waters stands the dwelling place of God: a dazzling pavement of sapphire stone and a crystal sea mingled with fire, ringed by an emerald rainbow and living cherubim.',
    actionLabel: 'Ascend to Throne View',
    actionType: 'fly-throne',
    citations: [
      {
        ref: 'Exodus 24:10',
        source: 'bible',
        quote: 'Under his feet there was as it were a pavement of sapphire stone, like the very heaven for clearness.'
      },
      {
        ref: 'Ezekiel 1:26',
        source: 'bible',
        quote: 'Above the expanse over their heads there was the likeness of a throne, in appearance like sapphire.'
      },
      {
        ref: 'Revelation 4:3, 6',
        source: 'bible',
        quote: 'Around the throne was a rainbow that had the appearance of an emerald… and before the throne there was as it were a sea of glass, like crystal.'
      },
      {
        ref: '1 Enoch 14:18–20',
        source: 'enoch',
        quote: 'I looked and saw therein a lofty throne: its appearance was as crystal, and the wheels thereof as the shining sun… and the Great Glory sat thereon.'
      }
    ]
  },
  {
    id: 'watersAbove',
    name: 'Waters Above',
    subtitle: 'Celestial Ocean over the Vault',
    color: '#4eb8ff',
    origScript: 'הַמַּיִם אֲשֶׁר מֵעַל לָרָקִיעַ',
    translit: 'Hammayim Mēʿal lā-Rāqîaʿ',
    meaning: 'Waters Above the Expanse',
    description:
      'On the Second Day, God divided the primordial deep and suspended a vast heavenly ocean above the solid Firmament. Its blue radiance shines through the vault and supplies the Flood when the Windows of Heaven open.',
    citations: [
      {
        ref: 'Genesis 1:7',
        source: 'bible',
        quote: 'God made the expanse and separated the waters that were under the expanse from the waters that were above the expanse.'
      },
      {
        ref: 'Psalm 148:4',
        source: 'bible',
        quote: 'Praise him, you highest heavens, and you waters above the heavens!'
      },
      {
        ref: 'Psalm 104:3',
        source: 'bible',
        quote: 'He lays the beams of his chambers on the waters; he makes the clouds his chariot.'
      },
      {
        ref: '2 Esdras 6:41',
        source: 'apocrypha',
        quote: 'On the second day you created the spirit of the firmament, and commanded him to divide and separate the waters, that one part might move upward and the other part remain beneath.'
      }
    ]
  },
  {
    id: 'firmament',
    name: 'The Firmament (Raqia)',
    subtitle: 'Cast-Bronze Glassy Celestial Vault',
    color: '#6e9eff',
    origScript: 'רָקִיעַ',
    translit: 'Rāqîaʿ',
    meaning: 'Hammered-Out Solid Expanse',
    description:
      'A crystalline, hammered-metal dome arching from horizon to horizon, holding back the Waters Above and serving as the starry canopy in which the luminaries travel.',
    citations: [
      {
        ref: 'Genesis 1:6, 8',
        source: 'bible',
        quote: 'And God said, “Let there be an expanse in the midst of the waters…” And God called the expanse Heaven.'
      },
      {
        ref: 'Job 37:18',
        source: 'bible',
        quote: 'Can you, like him, spread out the skies, hard as a cast metal mirror?'
      },
      {
        ref: 'Ezekiel 1:22',
        source: 'bible',
        quote: 'Over the heads of the living creatures there was the likeness of an expanse, shining like awe-inspiring crystal.'
      },
      {
        ref: 'Sirach 43:1, 8',
        source: 'apocrypha',
        quote: 'The pride of the higher realms is the clear vault of the sky, as glorious to behold as the sight of the heavens.'
      }
    ]
  },
  {
    id: 'gatesWindows',
    name: 'Windows & Enoch Gates',
    subtitle: '12 Solar Portals & Storehouses',
    color: '#f0c975',
    origScript: 'אֲרֻבֹּת הַשָּׁמַיִם',
    translit: 'ʾĂrubbōt Haššāmayim',
    meaning: 'Floodgates of Heaven',
    description:
      'Lattice floodgates in the dome release rain and blessing, while six Eastern and six Western Gates along the horizon govern the Sun’s seasonal circuits. Near the outer rim lie the Storehouses of Snow, Hail, and the Four Winds.',
    citations: [
      {
        ref: 'Genesis 7:11',
        source: 'bible',
        quote: 'On that day all the fountains of the great deep burst forth, and the windows of the heavens were opened.'
      },
      {
        ref: 'Job 38:22',
        source: 'bible',
        quote: 'Have you entered the storehouses of the snow, or have you seen the storehouses of the hail?'
      },
      {
        ref: '1 Enoch 72:2–4',
        source: 'enoch',
        quote: 'Six portals in the east, and six portals in the west of heaven… through which the sun rises and sets according to the law of the year.'
      },
      {
        ref: '1 Enoch 41:4–5',
        source: 'enoch',
        quote: 'I saw the storehouses of the sun and of the moon… and I saw the treasuries of the hail and the treasuries of the snow and of the winds.'
      }
    ]
  },
  {
    id: 'luminaries',
    name: 'Sun, Moon & Stars',
    subtitle: 'Circuits, Constellations & Mazzaroth',
    color: '#ffd978',
    origScript: 'מְאֹרֹת',
    translit: 'Mĕʾōrōt',
    meaning: 'Lamps / Luminaries',
    description:
      'Placed inside the Firmament on Day Four to mark seasons, festivals, and days. The Sun casts a localized pool of daylight across the Earth as it shifts north and south through Enoch’s six gates; the Moon waxes and wanes in its silver course beneath the fixed constellations (Pleiades, Orion, the Bear, and Mazzaroth).',
    actionLabel: 'Follow the Moon',
    actionType: 'follow-moon',
    citations: [
      {
        ref: 'Psalm 19:4–6',
        source: 'bible',
        quote: 'In them he has set a tent for the sun, which comes out like a bridegroom leaving his chamber… Its rising is from the end of the heavens, and its circuit to the end of them.'
      },
      {
        ref: 'Job 9:9 & 38:31–32',
        source: 'bible',
        quote: 'Who made the Bear and Orion, the Pleiades and the chambers of the south… Can you lead forth the Mazzaroth in their season?'
      },
      {
        ref: '1 Enoch 73:1–3',
        source: 'enoch',
        quote: 'After this law I saw another law dealing with the smaller luminary, which is named the Moon. Her circumference is like the circumference of the heaven, and her chariot is driven by the wind.'
      },
      {
        ref: 'Jude 1:13 / 1 Enoch 18:15',
        source: 'enoch',
        quote: 'Wandering stars, for whom the gloom of utter darkness has been reserved forever… stars that transgressed the commandment of the Lord.'
      }
    ]
  },
  {
    id: 'earth',
    name: 'The Earth (Eretz)',
    subtitle: 'Circle of the Earth Centered on Jerusalem',
    color: '#76c47f',
    origScript: 'ח֫וּג הָאָרֶץ',
    translit: 'Ḥûg Hāʾāreṣ',
    meaning: 'Circle / Compass of the Earth',
    description:
      'A vast relief disc encircled by the cosmic sea, centered on Jerusalem — “the navel of the earth.” Its mountains rise toward the vault while the Four Rivers of Eden and the Mediterranean waters shimmer beneath the solar circuit.',
    citations: [
      {
        ref: 'Isaiah 40:22',
        source: 'bible',
        quote: 'It is he who sits above the circle of the earth, and its inhabitants are like grasshoppers.'
      },
      {
        ref: 'Ezekiel 5:5 & 38:12',
        source: 'bible',
        quote: 'This is Jerusalem. I have set her in the center of the nations… who dwell at the navel of the earth.'
      },
      {
        ref: 'Proverbs 8:27',
        source: 'bible',
        quote: 'When he established the heavens, I was there; when he drew a circle on the face of the deep.'
      },
      {
        ref: 'Jubilees 8:19',
        source: 'apocrypha',
        quote: 'He knew that the Garden of Eden is the holy of holies… and Mount Zion the center of the navel of the earth.'
      }
    ]
  },
  {
    id: 'pillars',
    name: 'Pillars of the Earth',
    subtitle: 'Basalt Foundations Anchoring the World',
    color: '#b89f82',
    origScript: 'מְצֻקֵי אֶרֶץ',
    translit: 'Mĕṣuqê ʾEreṣ',
    meaning: 'Pillars / Columns of the Earth',
    description:
      'Colossal ancient stone columns and the roots of the mountains descend from the Earth’s crust through the Great Deep, anchoring the habitable world immovable upon its deep foundations.',
    citations: [
      {
        ref: '1 Samuel 2:8',
        source: 'bible',
        quote: 'For the pillars of the earth are the LORD’s, and on them he has set the world.'
      },
      {
        ref: 'Job 38:4–6',
        source: 'bible',
        quote: 'Where were you when I laid the foundation of the earth?… On what were its bases sunk, or who laid its cornerstone?'
      },
      {
        ref: 'Psalm 75:3',
        source: 'bible',
        quote: 'When the earth totters, and all its inhabitants, it is I who keep steady its pillars.'
      },
      {
        ref: '1 Enoch 18:2–3',
        source: 'enoch',
        quote: 'I saw the cornerstone of the earth: I saw the four winds which bear the earth and the firmament of the heaven.'
      }
    ]
  },
  {
    id: 'tehom',
    name: 'The Great Deep (Tehom)',
    subtitle: 'Primordial Subterranean Waters',
    color: '#2570b8',
    origScript: 'תְּהוֹם רַבָּה',
    translit: 'Tĕhôm Rabbāh',
    meaning: 'The Great Abyssal Deep',
    description:
      'The dark, churning primeval waters beneath the Earth’s crust. Sealed springs and fissures feed every earthly river and ocean — and burst upward as the Fountains of the Great Deep during the Flood.',
    citations: [
      {
        ref: 'Genesis 1:2',
        source: 'bible',
        quote: 'Darkness was over the face of the deep. And the Spirit of God was hovering over the face of the waters.'
      },
      {
        ref: 'Psalm 24:2',
        source: 'bible',
        quote: 'For he has founded it upon the seas and established it upon the rivers.'
      },
      {
        ref: 'Proverbs 8:28',
        source: 'bible',
        quote: 'When he made firm the skies above, when he established the fountains of the deep.'
      },
      {
        ref: 'Wisdom of Solomon 10:19',
        source: 'apocrypha',
        quote: 'She cast them up from the bottom of the abyss.'
      }
    ]
  },
  {
    id: 'sheol',
    name: 'Sheol & Chambers of Souls',
    subtitle: 'The Pit, Great Chasm & 1 Enoch 22',
    color: '#e8683a',
    origScript: 'שְׁאוֹל',
    translit: 'Šĕʾôl',
    meaning: 'The Underworld / Realm of the Dead',
    description:
      'Deepest beneath the pillars lies Sheol — the subterranean cavern of the departed. Divided by an impassable Great Chasm (Luke 16:26), 1 Enoch 22 describes four hollow chambers separating the righteous (bright spring of water) from the wicked awaiting judgment.',
    actionLabel: 'Cut Open to Inspect Sheol',
    actionType: 'fly-sheol',
    citations: [
      {
        ref: 'Job 26:5–6',
        source: 'bible',
        quote: 'The dead tremble under the waters and their inhabitants. Sheol is naked before God, and Abaddon has no covering.'
      },
      {
        ref: 'Luke 16:26',
        source: 'bible',
        quote: 'Between us and you a great chasm has been fixed, in order that those who would pass from here to you may not be able.'
      },
      {
        ref: '1 Enoch 22:2–4, 9',
        source: 'enoch',
        quote: 'Therein were four hollow places, deep and wide and very smooth… these hollow places have been created for this very purpose, that the spirits of the souls of the dead should assemble therein.'
      },
      {
        ref: '2 Esdras 4:35, 41',
        source: 'apocrypha',
        quote: 'In the underworld the chambers of the souls are like the womb… eager to give back those things that were committed to them from the beginning.'
      }
    ]
  }
];

// Geographic positions projected onto the Jerusalem-centered Azimuthal Equidistant disc (R = 10)
// Slightly separated in the tight Levant cluster so every pin is cleanly legible and clickable
export const LANDMARKS: LandmarkInfo[] = [
  {
    id: 'jerusalem',
    name: 'Jerusalem & Temple Mount',
    subtitle: 'Navel of the Earth · 31.77°N, 35.21°E',
    x: 0.0,
    z: 0.0,
    latDeg: 31.77,
    lonDeg: 35.21,
    origScript: 'יְרוּשָׁלַיִם',
    translit: 'Yĕrûšālayim',
    meaning: 'Foundation of Peace',
    description:
      'Placed at the exact center of the Biblical Cosmos map. Mount Zion is revered in both Ezekiel and Jubilees as the navel of the earth where Heaven and Earth meet.',
    citations: [
      {
        ref: 'Ezekiel 5:5',
        source: 'bible',
        quote: 'Thus says the Lord GOD: This is Jerusalem. I have set her in the center of the nations, with countries all around her.'
      },
      {
        ref: 'Jubilees 8:19',
        source: 'apocrypha',
        quote: 'Mount Zion is the center of the navel of the earth.'
      }
    ]
  },
  {
    id: 'eden',
    name: 'Garden of Eden & Four Rivers',
    subtitle: 'Headwaters of Pishon, Gihon, Tigris & Euphrates',
    x: 0.85,
    z: -1.85,
    latDeg: 39.7,
    lonDeg: 41.2,
    origScript: 'גַּן־עֵדֶן',
    translit: 'Gan-ʿĒden',
    meaning: 'Garden of Delight',
    description:
      'Planted eastward in Eden, watered by a primeval river that divides into four heads: Pishon, Gihon, Tigris, and Euphrates — traced in gold across the relief map.',
    citations: [
      {
        ref: 'Genesis 2:8, 10',
        source: 'bible',
        quote: 'A river flowed out of Eden to water the garden, and there it divided and became four rivers.'
      },
      {
        ref: '1 Enoch 32:3',
        source: 'enoch',
        quote: 'I came to the Garden of Righteousness, and saw beyond those trees many large trees growing there… and the Tree of Wisdom.'
      }
    ]
  },
  {
    id: 'sinai',
    name: 'Mount Sinai (Horeb)',
    subtitle: 'Mountain of the Covenant · 28.54°N, 33.97°E',
    x: -1.35,
    z: 1.35,
    latDeg: 28.54,
    lonDeg: 33.97,
    origScript: 'הַר סִינַי',
    translit: 'Har Sînay',
    meaning: 'Mount Sinai',
    description:
      'Where the glory of the LORD descended in fire and cloud, and Moses and the elders beheld the sapphire pavement beneath God’s feet.',
    citations: [
      {
        ref: 'Exodus 19:18',
        source: 'bible',
        quote: 'Now Mount Sinai was wrapped in smoke because the LORD had descended on it in fire.'
      },
      {
        ref: '1 Enoch 1:4',
        source: 'enoch',
        quote: 'The Eternal God will tread upon the earth, even on Mount Sinai, and appear in the strength of his might from the heaven of heavens.'
      }
    ]
  },
  {
    id: 'ararat',
    name: 'Mount Ararat',
    subtitle: 'Resting Place of the Ark · 39.70°N, 44.30°E',
    x: 2.35,
    z: -1.75,
    latDeg: 39.7,
    lonDeg: 44.3,
    origScript: 'הָרֵי אֲרָרָט',
    translit: 'Hārê ʾĂrārāṭ',
    meaning: 'Mountains of Ararat',
    description:
      'The snow-crowned volcanic massif in the northern highlands where Noah’s Ark came to rest as the waters of the Great Flood receded.',
    citations: [
      {
        ref: 'Genesis 8:4',
        source: 'bible',
        quote: 'And in the seventh month, on the seventeenth day of the month, the ark came to rest on the mountains of Ararat.'
      },
      {
        ref: 'Jubilees 5:28',
        source: 'apocrypha',
        quote: 'The ark went and rested on the top of Lubar, one of the mountains of Ararat.'
      }
    ]
  },
  {
    id: 'hermon',
    name: 'Mount Hermon',
    subtitle: 'Descent of the Watchers · 33.42°N, 35.86°E',
    x: -1.25,
    z: -1.25,
    latDeg: 33.42,
    lonDeg: 35.86,
    origScript: 'הַר חֶרְמוֹן',
    translit: 'Har Ḥermôn',
    meaning: 'Sacred Peak / Oath Mountain',
    description:
      'The lofty northern peak crowning the Levant. In 1 Enoch 6, the two hundred Watchers descended upon its summit and bound themselves by an oath.',
    citations: [
      {
        ref: '1 Enoch 6:6',
        source: 'enoch',
        quote: 'They descended in the days of Jared on the summit of Mount Hermon, and they called it Mount Hermon, because they had sworn and bound themselves by mutual imprecations upon it.'
      },
      {
        ref: 'Psalm 133:3',
        source: 'bible',
        quote: 'It is like the dew of Hermon, which falls on the mountains of Zion!'
      }
    ]
  },
  {
    id: 'jordan',
    name: 'River Jordan & Dead Sea',
    subtitle: 'Rift Valley of the Promised Land',
    x: 1.15,
    z: 1.15,
    latDeg: 31.56,
    lonDeg: 35.47,
    origScript: 'נְהַר הַיַּרְדֵּן',
    translit: 'Nĕhar Hayyardēn',
    meaning: 'The Descender',
    description:
      'Flowing south from the snows of Hermon into the lowest basin on Earth, the Jordan marks the threshold of the Promised Land and the waters of renewal.',
    citations: [
      {
        ref: 'Joshua 3:16–17',
        source: 'bible',
        quote: 'The waters coming down from above stood and rose up in a heap… and all Israel passed over on dry ground.'
      }
    ]
  },
  {
    id: 'babylon',
    name: 'Babylon & Plain of Shinar',
    subtitle: 'Tower of Babel · 32.54°N, 44.42°E',
    x: 2.65,
    z: -0.15,
    latDeg: 32.54,
    lonDeg: 44.42,
    origScript: 'בָּבֶל',
    translit: 'Bābel',
    meaning: 'Gate of God / Confusion',
    description:
      'Situated along the Euphrates on the Plain of Shinar, where humanity attempted to build a tower whose top would reach the Firmament.',
    citations: [
      {
        ref: 'Genesis 11:4',
        source: 'bible',
        quote: 'Come, let us build ourselves a city and a tower with its top in the heavens.'
      }
    ]
  },
  {
    id: 'ends',
    name: 'Ends & Circle of the Earth',
    subtitle: 'Where Sky Meets the Encircling Ocean',
    x: -6.2,
    z: 6.1,
    latDeg: -52.0,
    lonDeg: -70.0,
    origScript: 'קְצוֹת הָאָרֶץ',
    translit: 'Qĕṣôt Hāʾāreṣ',
    meaning: 'Uttermost Ends of the Earth',
    description:
      'The outer horizon where the glassy Firmament meets the encircling primeval ocean and the Gates of Heaven stand watch.',
    citations: [
      {
        ref: 'Job 26:10',
        source: 'bible',
        quote: 'He has inscribed a circle on the face of the waters at the boundary between light and darkness.'
      },
      {
        ref: '1 Enoch 33:1–2',
        source: 'enoch',
        quote: 'From thence I went to the ends of the earth… and there I saw how the portals of the heaven are open.'
      }
    ]
  }
];

export const CREATION_DAYS: CreationDayInfo[] = [
  {
    day: 1,
    title: 'Day 1 — Light & the Primordial Deep',
    ref: 'Genesis 1:1–5',
    summary: 'Darkness rests over the churning Tehom until God speaks light into being, dividing day from night.',
    visibleLayers: ['tehom'],
    citations: [
      {
        ref: 'Genesis 1:2–3',
        source: 'bible',
        quote: 'Darkness was over the face of the deep. And God said, “Let there be light,” and there was light.'
      },
      {
        ref: 'Jubilees 2:2',
        source: 'apocrypha',
        quote: 'On the first day He created the heavens which are above and the earth and the waters and all the spirits which serve before Him.'
      }
    ]
  },
  {
    day: 2,
    title: 'Day 2 — The Firmament Divides the Waters',
    ref: 'Genesis 1:6–8',
    summary: 'God hammers out the glassy Raqia vault, lifting the Waters Above into the heavens and separating them from the Deep below.',
    visibleLayers: ['tehom', 'firmament', 'watersAbove'],
    citations: [
      {
        ref: 'Genesis 1:6–7',
        source: 'bible',
        quote: 'Let there be an expanse in the midst of the waters, and let it separate the waters from the waters.'
      },
      {
        ref: '2 Esdras 6:41',
        source: 'apocrypha',
        quote: 'On the second day you created the spirit of the firmament, and commanded him to divide and separate the waters.'
      }
    ]
  },
  {
    day: 3,
    title: 'Day 3 — Dry Land, Pillars & Seas',
    ref: 'Genesis 1:9–13',
    summary: 'The waters under heaven gather into seas; the dry land rises upon the Pillars of the Earth and brings forth green vegetation.',
    visibleLayers: ['tehom', 'pillars', 'earth', 'firmament', 'watersAbove'],
    citations: [
      {
        ref: 'Genesis 1:9',
        source: 'bible',
        quote: 'Let the waters under the heavens be gathered together into one place, and let the dry land appear.'
      },
      {
        ref: 'Psalm 104:5–6',
        source: 'bible',
        quote: 'He set the earth on its foundations, so that it should never be moved.'
      }
    ]
  },
  {
    day: 4,
    title: 'Day 4 — Sun, Moon, Stars & Enoch Gates',
    ref: 'Genesis 1:14–19',
    summary: 'The great luminaries and constellations are ignited inside the Firmament, establishing the six Eastern and Western solar portals.',
    visibleLayers: ['tehom', 'pillars', 'earth', 'firmament', 'watersAbove', 'gatesWindows', 'luminaries'],
    citations: [
      {
        ref: 'Genesis 1:14–16',
        source: 'bible',
        quote: 'Let there be lights in the expanse of the heavens to separate the day from the night… for signs and for seasons.'
      },
      {
        ref: '1 Enoch 72:1',
        source: 'enoch',
        quote: 'The book of the courses of the luminaries of the heaven, the relations of each, according to their classes, their dominion and their seasons.'
      }
    ]
  },
  {
    day: 5,
    title: 'Day 5 — Creatures of Sea & Sky',
    ref: 'Genesis 1:20–23',
    summary: 'The seas swarm with living creatures and birds fly across the open expanse of the Firmament.',
    visibleLayers: ['tehom', 'pillars', 'earth', 'firmament', 'watersAbove', 'gatesWindows', 'luminaries'],
    citations: [
      {
        ref: 'Genesis 1:20',
        source: 'bible',
        quote: 'Let the waters swarm with swarms of living creatures, and let birds fly above the earth across the expanse of the heavens.'
      },
      {
        ref: '2 Esdras 6:47–49',
        source: 'apocrypha',
        quote: 'On the fifth day you commanded the seventh part, where the water had been gathered together, to bring forth living creatures, birds, and fishes.'
      }
    ]
  },
  {
    day: 6,
    title: 'Day 6 — Eden, Humanity & the Full Order',
    ref: 'Genesis 1:24–31',
    summary: 'Land life and humanity in the image of God crown the Earth; the Garden of Eden and its four rivers flourish at the heart of the world.',
    visibleLayers: ['sheol', 'tehom', 'pillars', 'earth', 'firmament', 'watersAbove', 'gatesWindows', 'luminaries'],
    citations: [
      {
        ref: 'Genesis 1:27, 31',
        source: 'bible',
        quote: 'So God created man in his own image… And God saw everything that he had made, and behold, it was very good.'
      }
    ]
  },
  {
    day: 7,
    title: 'Day 7 — Sabbath & the Sapphire Throne',
    ref: 'Genesis 2:1–3',
    summary: 'Creation stands complete. Above the Waters Above, the Highest Heaven and Sapphire Throne radiate in eternal Sabbath glory.',
    visibleLayers: ['sheol', 'tehom', 'pillars', 'earth', 'firmament', 'watersAbove', 'gatesWindows', 'luminaries', 'throne'],
    citations: [
      {
        ref: 'Genesis 2:1–3',
        source: 'bible',
        quote: 'Thus the heavens and the earth were finished, and all the host of them. And on the seventh day God rested from all his work.'
      },
      {
        ref: 'Jubilees 2:19–21',
        source: 'apocrypha',
        quote: 'We kept Sabbath in the heavens before it was made known to any flesh to keep Sabbath thereon on the earth.'
      }
    ]
  }
];

export const ENOCH_GATES = [
  { gate: 1, name: 'Gate 1 (Winter Solstice)', dayParts: 6, nightParts: 12, radiusFrac: 0.78 },
  { gate: 2, name: 'Gate 2', dayParts: 7, nightParts: 11, radiusFrac: 0.68 },
  { gate: 3, name: 'Gate 3', dayParts: 8, nightParts: 10, radiusFrac: 0.58 },
  { gate: 4, name: 'Gate 4 (Equinox)', dayParts: 9, nightParts: 9, radiusFrac: 0.48 },
  { gate: 5, name: 'Gate 5', dayParts: 10, nightParts: 8, radiusFrac: 0.39 },
  { gate: 6, name: 'Gate 6 (Summer Solstice)', dayParts: 12, nightParts: 6, radiusFrac: 0.30 },
];

export function getEnochGateForDay(dayOfYear: number): { gate: number; direction: string; radiusFrac: number; monthLabel: string } {
  // 364-day Enoch solar year: Day 80 ~ Spring Equinox (Gate 4 going North), Day 171 ~ Summer Solstice (Gate 6), Day 262 ~ Autumn Equinox (Gate 4 going South), Day 353 ~ Winter Solstice (Gate 1)
  const phase = ((dayOfYear - 80) / 364) * Math.PI * 2;
  const s = Math.sin(phase); // -1 at winter solstice, +1 at summer solstice
  const gateFloat = 3.5 + s * 2.5; // 1.0 to 6.0
  const gate = Math.max(1, Math.min(6, Math.round(gateFloat)));
  const direction = Math.cos(phase) >= 0 ? 'Moving North' : 'Moving South';
  const radiusFrac = 0.54 - s * 0.24; // 0.30 (inner summer) to 0.78 (outer winter)

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = Math.min(11, Math.floor(((dayOfYear - 1) / 364) * 12));
  const dayInMonth = Math.max(1, Math.min(31, Math.floor(((dayOfYear - 1) % 30.33) + 1)));
  return {
    gate,
    direction,
    radiusFrac,
    monthLabel: `${months[monthIdx]} ${dayInMonth}`
  };
}
