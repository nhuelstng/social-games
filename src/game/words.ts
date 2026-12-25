// Secret words. The Bavarian ones come with a line that says what they are, so
// that somebody from Hamburg or Osaka can sit at the Stammtisch too.
const BAVARIAN: Record<string, { about: string; words: Record<string, string> }> = {
  Wirtshaus: {
    about: 'food and drink',
    words: {
      Weißwurst: 'veal sausage, eaten before noon',
      Brezn: 'the big soft pretzel',
      Obatzda: 'Camembert mashed with butter, onions and paprika',
      Schweinshaxn: 'roast pork knuckle with crackling',
      Leberkas: 'a meat loaf with neither liver nor cheese in it',
      Knödel: 'dumplings made of potatoes or old bread',
      Radler: 'half beer, half lemonade',
      Weißbier: 'cloudy wheat beer in a tall glass',
      Kaiserschmarrn: 'a pancake torn to pieces, with plum compote',
      Radi: 'white radish, cut into a spiral and salted',
      'Süßer Senf': 'the sweet mustard that goes with Weißwurst',
      Dampfnudel: 'a steamed yeast bun in vanilla sauce',
      Hendl: 'roast chicken',
      Schnupftabak: 'snuff, taken from the back of the hand',
      Schnitzel: 'meat in breadcrumbs, bigger than the plate',
      Bierdeckel: 'the beer mat your bill is kept on',
      Sauerkraut: 'sour cabbage from the barrel',
      Schnaps: 'a small strong one after the meal',
      Biergarten: 'benches and beer under chestnut trees',
      Zwetschgendatschi: 'flat plum cake from the tray',
    },
  },
  Wiesn: {
    about: 'the Oktoberfest',
    words: {
      Maßkrug: 'the glass that holds a litre of beer',
      Lebkuchenherz: 'a gingerbread heart to wear round your neck',
      Riesenrad: 'the Ferris wheel',
      Bierzelt: 'a tent with ten thousand people on benches',
      Dirndl: 'the dress, and the bow tells if you are taken',
      Lederhosn: 'leather shorts with braces',
      'Gebrannte Mandeln': 'hot sugared almonds in a paper cone',
      Blaskapelle: 'the brass band on the platform',
      'Ochs am Spieß': 'a whole ox on the spit',
      Flohzirkus: 'the flea circus, with real fleas',
      Teufelsrad: 'a spinning disc that throws everybody off',
      Geisterbahn: 'the ghost train',
      Autoscooter: 'the bumper cars',
      Schießbude: 'the shooting gallery with plastic roses',
      Bierleiche: 'a “beer corpse”, asleep before six',
      Kotzhügel: 'the hill behind the tents where nobody should sit',
      Fassanstich: 'the mayor taps the first barrel',
      Kettenkarussell: 'the swings that fly round on chains',
      Zuckerwatte: 'candy floss',
      Trachtenumzug: 'the parade in costume',
    },
  },
  Berg: {
    about: 'up in the mountains',
    words: {
      Almhütte: 'the hut on the high pasture',
      Gipfelkreuz: 'the cross on the summit',
      Kuhglocke: 'the bell round a cow’s neck',
      Edelweiß: 'the furry white flower you must not pick',
      Alphorn: 'a wooden horn, longer than its player',
      Skilift: 'it pulls you up so you can fall down',
      Gondel: 'the cable car',
      Lawine: 'an avalanche',
      Zugspitze: 'the highest mountain in Germany',
      Jodler: 'singing that jumps from low to high',
      Almabtrieb: 'the cows come down in autumn, with flowers on',
      Wanderstock: 'a walking stick covered in little badges',
      Klettersteig: 'a climbing route with steel cables',
      Schlitten: 'a sledge',
      Bergwacht: 'they fetch tourists in sandals',
      Schneekanone: 'makes snow when there is none',
      Föhn: 'the warm wind everybody blames for a headache',
      Brotzeit: 'bread, cheese and sausage on a wooden board',
      Kuhfladen: 'what a cow leaves on the path',
      Neuschwanstein: 'the fairy-tale castle of the king',
    },
  },
  Minga: {
    about: 'Munich and its sights',
    words: {
      Marienplatz: 'the main square',
      Hofbräuhaus: 'the beer hall every tourist goes to',
      'Englischer Garten': 'the huge park, partly without clothes',
      Eisbachwelle: 'the wave in the river where people surf',
      Frauenkirche: 'the church with two round towers',
      Viktualienmarkt: 'the food market in the old town',
      'Allianz Arena': 'the stadium that glows like a rubber boat',
      Olympiastadion: 'the stadium under a tent of glass, from 1972',
      'S-Bahn': 'the suburban train, delayed today',
      Hellabrunn: 'the zoo',
      'BMW-Vierzylinder': 'the tower that looks like four cylinders',
      'Deutsches Museum': 'the museum full of machines and planes',
      Glockenspiel: 'the little figures that dance in the town hall tower',
      Isar: 'the cold green river',
      Flughafen: 'the airport, nearly in another country',
      Residenz: 'the palace of the kings in the middle of town',
      Hauptbahnhof: 'the main station, a building site for ever',
      Kocherlball: 'a folk dance in the park at six in the morning',
      Schickeria: 'the people who are only there to be seen',
      'Schloss Nymphenburg': 'the summer palace with the swans',
    },
  },
  Viecher: {
    about: 'animals',
    words: {
      Dackel: 'the sausage dog, and the boss of the house',
      Kuh: 'a cow',
      Wildsau: 'a wild boar, or a certain way of driving',
      Gams: 'the chamois, a goat that can climb anything',
      Murmeltier: 'the marmot: whistles, sleeps half the year',
      Steinbock: 'the ibex with the enormous horns',
      Hirsch: 'a stag',
      Wolpertinger: 'a hare with antlers and wings. It exists.',
      Gockl: 'the cockerel on the dung heap',
      Karpfen: 'carp, fried whole in Franconia',
      Goaßbock: 'a billy goat',
      Bierross: 'the heavy horse that pulls the beer cart',
      Auerhahn: 'the capercaillie, a black bird in a bad mood',
      Bremse: 'a horsefly, and also a brake',
      Zeck: 'a tick',
      Biber: 'the beaver, who fells the trees',
      Kater: 'a tomcat, and also a hangover',
      Igel: 'a hedgehog',
      Mistkäfer: 'the dung beetle',
      Forelle: 'trout, grilled or in the brook',
    },
  },
  Leit: {
    about: 'people and jobs',
    words: {
      Wirt: 'the landlord',
      Bedienung: 'she carries twelve litres at once',
      Bürgermeister: 'the mayor',
      Pfarrer: 'the priest',
      'König Ludwig': 'built the castles, drowned in the lake',
      Jager: 'the hunter',
      Sennerin: 'she looks after the cows all summer',
      Metzger: 'the butcher',
      Polizist: 'a policeman',
      Braumeister: 'the one who makes the beer',
      Kapellmeister: 'conducts the brass band',
      Kaminkehrer: 'the chimney sweep, who brings luck',
      Skilehrer: 'the ski instructor, tanned all winter',
      Feuerwehrler: 'a volunteer fireman, mostly thirsty',
      Christkindl: 'brings the presents, not Santa',
      Krampus: 'the horned one who comes along with St Nicholas',
      Hausmeister: 'the caretaker who sees everything',
      Grantler: 'somebody in a bad mood as a way of life',
      Schuhplattler: 'the dancer who slaps his own shoes',
      Ministrant: 'an altar boy',
    },
  },
  Dahoam: {
    about: 'things around the house and the village',
    words: {
      Maibaum: 'the maypole, which the next village tries to steal',
      Kachelofen: 'the tiled stove with the warm bench',
      Herrgottswinkel: 'the corner with the cross, over the table',
      Gartenzwerg: 'a garden gnome',
      Geranien: 'the red flowers on every balcony',
      Gamsbart: 'the brush of hair on a hat',
      Bierbank: 'the folding bench nobody can sit on alone',
      Traktor: 'in front of you when you are late',
      Misthaufen: 'the dung heap',
      Kirchturm: 'the church tower that rings at six',
      Haferlschuh: 'the leather shoe that goes with Lederhosn',
      Wärmflasche: 'a hot-water bottle',
      Adventskranz: 'the wreath with four candles',
      Nudelholz: 'a rolling pin',
      Freibad: 'the open-air pool, with chips',
      Rasenmäher: 'the lawnmower. Never on a Sunday.',
      Holzstapel: 'firewood, stacked with great pride',
      Radl: 'a bicycle',
      Schneeschaufel: 'the snow shovel, before seven in the morning',
      Krippe: 'the nativity scene',
    },
  },
}

/** For a table that has never been to Bavaria. The round picks one of these. */
const ELSEWHERE: Record<string, string[]> = {
  Places: [
    'Lighthouse', 'Airport', 'Hospital', 'Library', 'Beach', 'Cinema', 'Prison', 'Zoo',
    'Bakery', 'Castle', 'Submarine', 'Campsite', 'Museum', 'Gym', 'Train station', 'Church',
    'Casino', 'Farm', 'Ski resort', 'Space station',
  ],
  Food: [
    'Pizza', 'Sushi', 'Pancakes', 'Burrito', 'Ice cream', 'Spaghetti', 'Popcorn', 'Curry',
    'Croissant', 'Waffles', 'Soup', 'Steak', 'Salad', 'Doughnut', 'Pretzel', 'Dumplings',
    'Lasagna', 'Omelette', 'Hot dog', 'Chocolate',
  ],
  Animals: [
    'Penguin', 'Giraffe', 'Octopus', 'Owl', 'Kangaroo', 'Snail', 'Shark', 'Fox',
    'Elephant', 'Bat', 'Flamingo', 'Hedgehog', 'Crocodile', 'Bee', 'Horse', 'Moth',
    'Wolf', 'Tortoise', 'Parrot', 'Jellyfish',
  ],
  Jobs: [
    'Firefighter', 'Dentist', 'Pilot', 'Chef', 'Teacher', 'Astronaut', 'Magician', 'Farmer',
    'Detective', 'Plumber', 'Librarian', 'Surgeon', 'Barista', 'Lifeguard', 'Tattoo artist', 'Judge',
    'Gardener', 'Taxi driver', 'Photographer', 'Beekeeper',
  ],
  Things: [
    'Umbrella', 'Toothbrush', 'Candle', 'Ladder', 'Mirror', 'Backpack', 'Guitar', 'Clock',
    'Scissors', 'Pillow', 'Bicycle', 'Telescope', 'Kite', 'Hammer', 'Compass', 'Balloon',
    'Lantern', 'Key', 'Map', 'Camera',
  ],
}

export const CATEGORIES: Record<string, string[]> = {
  ...Object.fromEntries(Object.entries(BAVARIAN).map(([k, v]) => [k, Object.keys(v.words)])),
  ...ELSEWHERE,
}

/** A bit of everything, but from here. */
export const MIXED = 'Mixed'
/** Everything that isn't from here. */
export const AUSWAERTS = 'Auswärts'

/** What the host can choose from, and the categories a round then draws one of. */
export const CHOICES: Record<string, string[]> = {
  [MIXED]: Object.keys(BAVARIAN),
  ...Object.fromEntries(Object.keys(BAVARIAN).map((k) => [k, [k]])),
  [AUSWAERTS]: Object.keys(ELSEWHERE),
}

const GLOSS: Record<string, string> = Object.assign({}, ...Object.values(BAVARIAN).map((c) => c.words))
/** What a Bavarian word means, or undefined if it needs no explaining. */
export const gloss = (word: string | null): string | undefined => (word && Object.hasOwn(GLOSS, word) ? GLOSS[word] : undefined)

/** What is in a category or choice, in plain English. */
export const about = (category: string): string | undefined =>
  category === MIXED
    ? 'a bit of everything Bavarian'
    : category === AUSWAERTS
      ? 'ordinary words from the rest of the world'
      : Object.hasOwn(BAVARIAN, category)
        ? BAVARIAN[category].about
        : undefined
