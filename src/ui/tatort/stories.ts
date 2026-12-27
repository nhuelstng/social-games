// What happened. Each story has a victim everybody was cross with, and the nine
// quarrels are about that one person. In the texts {I}, {me} and {my} stand for whoever
// had the quarrel: it is "you" on their own card and "I" when they confess.
import type { Story } from '../../game/tatort/data'

interface Quarrel {
  /** For the notebook, as short as can be. */
  short: string
  /** "was angry about …" */
  about: string
  line: string
}
interface StoryText {
  head: string
  /** Under the headline. */
  sub: string
  /** What everybody knows. */
  text: string
  /** Why nobody knows where it was. */
  where: string
  victim: string
  /** Where the mud or the crumbs were found that say something about the place. */
  dirt: string
  /** What has the dent. */
  dent: string
  /** The confession: {who} meets the victim {at} … and then {with}. */
  scene: string
  deed: string
  after: string
  got: string
  away: string
  quarrels: Quarrel[]
}
const q = (short: string, about: string, line: string): Quarrel => ({ short, about, line })

export const STORY: Record<Story, StoryText> = {
  landlord: {
    head: 'Landlord dead, beer still cold',
    sub: 'Xaver Dimpfl found in his own cold store. The Stammtisch is shocked: who will pour now?',
    text: 'Xaver Dimpfl, landlord of the Post, lies between the radishes and the wheat beer, dead, with a bump on his head and his apron neatly folded.',
    where: 'He was carried there afterwards. There is no trace of a fight in the inn.',
    victim: 'Xaver', dirt: 'the wheels of the beer trolley he was moved on', dent: 'the bump on his head',
    scene: 'Xaver Dimpfl had gone out for some air and to hide the good schnapps.',
    deed: 'Xaver never poured short again.',
    after: 'Then the beer trolley, the back door, the cold store. The apron was folded out of decency.',
    got: 'The inn opens again on Friday. Everybody pours their own.',
    away: 'The inn stays closed. Somebody at this table has the key.',
    quarrels: [
      q('Short beers', 'the short beers', 'For thirty years he poured {me} seven tenths and charged {me} for a litre.'),
      q('Pineapple', 'the pineapple in the goulash', 'He put pineapple in the goulash and told everybody it was {my} recipe.'),
      q('The seat', 'the regular seat', 'He sold {my} regular seat on the internet. With {my} cushion.'),
      q('Bill of 1998', 'the bill from 1998', 'He hung {my} unpaid bill from 1998 over the bar. In a gold frame.'),
      q('Last orders', 'the last orders', 'He called last orders at twenty to nine, always the moment {I} walked in.'),
      q('Karaoke', 'the karaoke video', 'He filmed {me} singing karaoke and shows it before every football match.'),
      q('Love letter', 'the love letter', '{I} left a love letter on the bar. He read it out at New Year. With voices.'),
      q('Birthday', 'the birthday', 'He forgot {my} birthday six times, and remembered it the year {I} turned an age {I} keep quiet about.'),
      q('Bowling cup', 'the bowling cup', 'He keeps the toilet brush in {my} bowling cup.'),
    ],
  },
  mayor: {
    head: 'Mayor wakes up without moustache',
    sub: 'Forty-one centimetres, thirty-eight years, gone in one night. State of emergency in the town hall.',
    text: 'Mayor Balthasar Knoll was knocked out cold. When he woke up on the bench by the fountain, the pride of the valley was no longer under his nose. He remembers nothing.',
    where: 'Whoever it was wheeled him to the fountain in a barrow. He has no idea where he had been.',
    victim: 'the mayor', dirt: 'the wheelbarrow', dent: 'the bump on the mayor\'s head',
    scene: 'Mayor Knoll was on his evening round, looking for something to name after himself.',
    deed: 'After that, it only took nail scissors and a steady hand.',
    after: 'Then the wheelbarrow, the bench, a blanket. It was a cool night, and nobody wanted him to catch cold on the upper lip.',
    got: 'The moustache is back. It is in the museum now, and it looks better there.',
    away: 'The moustache was never found. A paintbrush in the valley is said to be remarkably soft.',
    quarrels: [
      q('Roundabout', 'the roundabout', 'He built a roundabout in front of {my} house and named it after himself.'),
      q('The bench', 'the bench', 'He sold the bench of {my} first kiss. To a golf club.'),
      q('Long speech', 'the long speech', 'He gave a speech at {my} birthday. The cake went off.'),
      q('Speed camera', 'the speed camera', 'His speed camera has photographed {me} nineteen times. On foot.'),
      q('Snow plough', 'the snow plough', 'His snow plough puts the whole street in front of {my} gate. Every time. And he waves.'),
      q('The medal', 'the medal', 'He gave {my} medal for forty years of service to his brother-in-law, who moved here in March.'),
      q('Street lamp', 'the street lamp', 'He put the brightest street lamp in the district outside {my} bedroom.'),
      q('Bus to Italy', 'the bus to Italy', 'He told {me} that the bus to the twin town in Italy was full. It came home with eleven empty seats.'),
      q('The statue', 'the statue', 'The statue on the square was meant to look like {me}. He had the nose changed to his.'),
    ],
  },
  pumpkin: {
    head: 'Rosl is soup',
    sub: 'Prize pumpkin of 214 kilos smashed on the eve of the big show. Owner speaks of murder.',
    text: 'Rosl was the pumpkin of Notburga Stemmer, nine times champion of the valley. On the morning of the show she was found in the village fountain. In pieces. With croutons.',
    where: 'Notburga moved Rosl to a different hiding place every night, for fear of the neighbours. She won\'t say which it was. She is too upset.',
    victim: 'Notburga', dirt: 'the biggest piece of Rosl', dent: 'the dent in the biggest piece',
    scene: 'Rosl was sitting there in the dark under her woollen blanket, round and pleased with herself.',
    deed: 'It sounded, they say, like a barrel falling into a tuba.',
    after: 'Then the pieces, the handcart, the fountain. The croutons were meant as an apology.',
    got: 'Notburga has forgiven, but only in writing. The soup was excellent.',
    away: 'First prize went to a courgette. Somebody clapped a little too long.',
    quarrels: [
      q('Stolen dung', 'the stolen dung', 'She fetched her prize dung from {my} heap. At night, with a ladder.'),
      q('Second place', 'the nine second places', 'She came first nine times with that hosepipe marrow, and nine times {I} came second. With honest vegetables.'),
      q('The hedge', 'the hedge', 'She cut {my} hedge into the shape of her pumpkin.'),
      q('The recipe', 'the stolen recipe', 'She sent {my} grandmother\'s pumpkin soup to a magazine and won a food mixer.'),
      q('Scarecrow', 'the scarecrow', 'Her scarecrow looks exactly like {me}. The birds like it.'),
      q('Water bill', 'the water bill', 'She watered Rosl from {my} tap all summer. {I} got the bill, and a thank-you card from Rosl.'),
      q('The shade', 'the shade', 'Since June her pumpkin has kept the sun off {my} whole vegetable patch.'),
      q('The raffle', 'the raffle', 'She runs the parish raffle. Three years in a row {I} won a photo of her pumpkin.'),
      q('Whistling', 'the whistling', 'She whistles to her pumpkin at five in the morning, always the same song, always under {my} window.'),
    ],
  },
  butter: {
    head: 'King Ludwig II melts, this time for good',
    sub: 'Life-size butter king destroyed three days before the jubilee. The artist is beside himself.',
    text: 'Ferdl Zirbel carved King Ludwig II out of 180 kilos of butter, crown and all. In the morning he was a flat, shiny patch on the village square, and only the boots could be recognised.',
    where: 'The king was kept somewhere cool and secret until the jubilee. Even Ferdl was led there blindfolded, he says, for the art.',
    victim: 'Ferdl', dirt: 'the king\'s left boot', dent: 'the dent in the crown',
    scene: 'The king stood there in the half-dark and looked down at everybody, as kings do.',
    deed: 'His Majesty took it without a word and leaned slowly to the left.',
    after: 'Then a sledge, the square, and a warm wind from the south. The Föhn is an accomplice and has not been caught.',
    got: 'Ferdl is working on a new king. In dripping. There is a guard.',
    away: 'The whole village had buttered bread for a week, and one person did not touch it.',
    quarrels: [
      q('Portrait', 'the butter portrait', 'He made a portrait of {me} in butter for the summer fête, and stood it in the sun.'),
      q('The nose', 'the wooden nose', 'He carved {my} face over his stable door. Tourists hang their coats on the nose.'),
      q('Margarine', 'the margarine', 'He borrowed forty kilos of butter from {me} and gave back margarine.'),
      q('Chainsaw', 'the chainsaw', 'He is an artist from four in the morning, with a chainsaw, under {my} window.'),
      q('Walnut tree', 'the walnut tree', 'He took {my} walnut tree for raw material. It is now a group of otters.'),
      q('The donkey', 'the nativity play', 'He cast {me} as the back half of the donkey. For eleven years.'),
      q('The invoice', 'the invoice', 'He sent {me} an invoice for looking at his art. Over the fence.'),
      q('Garden shed', 'the garden shed', 'He showed {my} garden shed in Munich as a work of art. It sold. They came to collect it.'),
      q('TV interview', 'the TV interview', 'He said on television that {I} taught him everything. Then they showed his worst piece.'),
    ],
  },
  band: {
    head: 'Bandmaster silenced',
    sub: 'Quirin Blasl dead behind the stage. The brass band plays on, for the first time in time.',
    text: 'Quirin Blasl, bandmaster for twenty-six years, was found behind the stage in the crate for the big drum, dead, with a bump on his head and one hand still counting.',
    where: 'The crate was pushed there on wheels. It was somewhere else before, and nobody in the band noticed, because nobody in the band looks at Quirin.',
    victim: 'Quirin', dirt: 'the wheels of the crate', dent: 'the bump on his head',
    scene: 'Quirin Blasl was walking up and down and conducting somebody who was not there.',
    deed: 'He came in one beat too late. For the first time in his life.',
    after: 'Then the crate, the wheels, the stage. The band struck up a polka and covered every sound.',
    got: 'The new bandmaster counts to four. People are dancing again.',
    away: 'The band is looking for a new master. One person has already applied, twice.',
    quarrels: [
      q('The solo', 'the lost solo', 'After twenty years of rehearsals he gave {my} solo to his nephew. {I} got the triangle.'),
      q('Counting in', 'the counting-in', 'He counts to three and starts at two. {I} have never once come in right.'),
      q('Trousers', 'the band trousers', 'He ordered {my} band trousers two sizes too small, and said it helps with the high notes.'),
      q('Rehearsals', 'the midnight rehearsals', 'He rehearsed until midnight. Every night. In the garden next to {mine}.'),
      q('The march', 'the stolen march', '{I} wrote the march the band is famous for. On the sheet it says "Quirin Blasl".'),
      q('Bus trip', 'the bus trip', 'On the band trip to Rome he left {me} at a motorway services near Bologna. He says he counted.'),
      q('Band kitty', 'the band kitty', '{I} paid into the band kitty for a new drum. He came back with a convertible.'),
      q('The record', 'the record', 'The band made a record. The one wrong note on it is {mine}, and he named the album after it.'),
      q('Sandwiches', 'the sandwiches', 'After every concert there are sandwiches for the whole band, except for {me}. He calls it discipline.'),
    ],
  },
  tax: {
    head: 'Tax inspector closed',
    sub: 'Edeltraud Streng found dead in a laundry basket. Half the valley has an alibi ready, the other half two.',
    text: 'Edeltraud Streng of the tax office came for one day and stayed for three weeks. She was found behind the town hall in a laundry basket, dead, with a bump on her head and a form in her hand.',
    where: 'The basket was put there in the night. The form says where she was last, in field 14. Field 14 is smudged.',
    victim: 'Edeltraud', dirt: 'the bottom of the laundry basket', dent: 'the bump on her head',
    scene: 'Edeltraud Streng was there on duty, counting something that had never been counted before.',
    deed: 'She did not get as far as the total.',
    after: 'Then the laundry basket, the handcart, the town hall. The form was left in her hand. It would not come out.',
    got: 'The tax office sends its thanks, and Form 81, which is for thanks.',
    away: 'The file is closed. Somebody closed it with a very big stapler.',
    quarrels: [
      q('Chickens', 'the counted chickens', 'She counted {my} chickens. Then the eggs. Then the eggs they might still lay.'),
      q('Marble cake', 'the marble cake', 'She fined {me} at the parish cake sale. Marble cake is two cakes, she says.'),
      q('The receipt', 'the lost receipt', 'She wanted a receipt from {me} for a beer in 1989. {I} found it. It was for the wrong beer.'),
      q('Piggy bank', 'the piggy bank', 'She had {my} piggy bank opened by two officers and a locksmith.'),
      q('The tip', 'the tip', 'She made {me} pay tax on a tip that she had given {me} herself. Twenty cents.'),
      q('The "hobby"', 'the word "hobby"', 'She looked at {my} life\'s work and wrote "hobby" in the file. In pencil.'),
      q('Flower bed', 'the flower bed', 'She measured {my} flower bed and put it down as agriculture.'),
      q('Form 27b', 'Form 27b', 'She sent {me} Form 27b. It is the form for asking for Form 27b.'),
      q('The cat', 'the cat', 'She entered {my} cat as an employee and wants contributions back to 2016.'),
    ],
  },
  cards: {
    head: 'Champion dead with eight trumps in hand',
    sub: 'Wiggerl Scheck will never be able to play it out. Experts speak of a tragedy, and mean the cards.',
    text: 'Wiggerl Scheck, Schafkopf champion of the valley for nineteen years, was found sitting upright in the bus shelter. Dead, with a bump on his head, and the best hand anybody has ever seen.',
    where: 'He did not walk there: his slippers are clean. Somebody carried him, chair and all.',
    victim: 'Wiggerl', dirt: 'the legs of his chair', dent: 'the bump on his head',
    scene: 'Wiggerl Scheck had set up his chair there, to practise his winning face.',
    deed: 'He had just said "tout". It was his last word, and he would have made it.',
    after: 'Then the chair, the lane, the bus shelter. The cards were left in his hand. There are limits.',
    got: 'The hand has been framed. It hangs above the table, and new players bow to it.',
    away: 'On Thursday there was one player short. Somebody brought their own chair.',
    quarrels: [
      q('Game of 2004', 'the game of 2004', 'In 2004 {I} lost a game that nobody can lose. He has told it every Thursday since. With sound effects.'),
      q('The tractor', 'the tractor', 'He won {my} tractor with a card that had a little bend in it. {I} saw the bend afterwards.'),
      q('The goat', 'the goat', '{I} owe him one goat, from 1999. He brings it up at christenings.'),
      q('Breathing', 'the breathing', 'He stood behind {me} at every game, and breathed in whenever {I} touched the wrong card.'),
      q('Lucky socks', 'the lucky socks', 'He wore the same lucky socks for nineteen years. {My} place is next to his.'),
      q('Latin rules', 'the Latin rules', 'Whenever {I} had a good hand, he remembered an old rule. It always had a Latin name.'),
      q('Nickname', 'the nickname', 'He gave {me} a nickname in 1992. It is on {my} letterbox now. The post insists on it.'),
      q('Majorca', 'the plane to Majorca', 'He talked {me} into one more round. The plane to Majorca left without {me}.'),
      q('Village cup', 'the village cup', 'He won the village cup with {my} cards, while {I} fetched him a beer.'),
    ],
  },
  maypole: {
    head: 'Maypole in three pieces, guard in one',
    sub: 'Thirty-two metres of spruce felled on the last night of April. The neighbouring village is laughing.',
    text: 'Kaspar Lugauer was guarding the new maypole, as he does every year. He was knocked out cold, and in the morning the pole lay in three pieces, sawn very neatly. Kaspar lay tucked in beside them.',
    where: 'He had left his post for "five minutes, just to stretch his legs". He cannot remember where he stretched them.',
    victim: 'Kaspar', dirt: 'Kaspar\'s boots', dent: 'the bump on Kaspar\'s head',
    scene: 'Kaspar Lugauer had only gone to stretch his legs, and was blowing his whistle at a moth.',
    deed: 'Kaspar sat down, said "good night" and meant it.',
    after: 'Then there was all night to saw. The pieces were sanded at the ends. One does have standards.',
    got: 'The three pieces are now three small maypoles. The neighbours have only one.',
    away: 'There is a new pole, and a new guard. Nobody has asked the new guard any questions.',
    quarrels: [
      q('Night of 2009', 'the night of 2009', 'In 2009 the neighbours stole the pole, and he swore {I} had been asleep. He was the one who snored.'),
      q('Blue paint', 'the blue paint', 'He painted the pole blue and white, and with the rest he painted {my} front door. And the letterbox. And the cat flap.'),
      q('The ladder', 'the ladder', 'He borrowed {my} ladder in spring and gave it back as firewood.'),
      q('The ransom', 'the ransom', 'When the pole was stolen, he paid the ransom in beer. {My} beer.'),
      q('First dance', 'the first dance', 'He promised {me} the first dance under the maypole. He danced it with the microphone stand.'),
      q('Lederhosen', 'the lederhosen', 'He lent {my} good lederhosen to a stag party. They came back with a zip.'),
      q('Searchlight', 'the searchlight', 'He does his rounds with a searchlight, and it always finds {my} bathroom.'),
      q('The whistle', 'the whistle', 'He blows his whistle whenever {I} cross the square. He says he needs the practice.'),
      q('The wreath', 'the wreath', 'Every year {I} tie the wreath for the pole. Every year he says it is from the garden centre.'),
    ],
  },
}

const YOU: Record<string, string> = { I: 'you', me: 'you', my: 'your', mine: 'yours', My: 'Your' }
const ME: Record<string, string> = { I: 'I', me: 'me', my: 'my', mine: 'mine', My: 'My' }
const tell = (line: string, words: Record<string, string>) => {
  const s = line.replace(/\{(\w+)\}/g, (_, w: string) => words[w] ?? w)
  return s.replace(/(^|[.!?]\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
}
export const toYou = (line: string) => tell(line, YOU)
export const fromMe = (line: string) => tell(line, ME)
