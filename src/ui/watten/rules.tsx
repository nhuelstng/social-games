import { t } from '../../lang'
import { rich } from '../../lang/rich'
import './watten.css'

export function Rules() {
  return (
    <div className="wt-rules">
      <p>{t('Two against two, partners opposite. Five cards each, and whoever gets three tricks wins the deal. First to 11 points wins the match.')}</p>
      <p>{rich('<b>Naming.</b> The player after the dealer names the Schlag, a rank. Then the dealer names the Farbe, a suit. Only then do the others pick up their cards.')}</p>
      <p>{rich('<b>What beats what,</b> from the top:')}</p>
      <ol>
        <li>{rich('<b>Kritische:</b> Herz-König (Maxi), Schellen-Sieben (Belli), Eichel-Sieben (Spitz). Always, in this order.', { b: (x) => <b className="krit">{x}</b> })}</li>
        <li>{rich('<b>Rechte:</b> the Schlag in the named suit.', { b: (x) => <b className="rechte">{x}</b> })}</li>
        <li>{rich('<b>Schläge:</b> the same rank in the other suits. They are equal, the first one played wins.', { b: (x) => <b className="schlag">{x}</b> })}</li>
        <li>{rich('<b>Trumps:</b> the named suit: Sau, König, Ober, Unter, 10, 9, 8, 7.', { b: (x) => <b className="trump">{x}</b> })}</li>
        <li>{t('Then the suit that was led. Anything else can’t win.')}</li>
      </ol>
      <p>{t('You may play any card you like. One exception: if the very first card is the Rechte, the others need to play a trump or a Kritischer if they have one.')}</p>
      <p>{rich('<b>Bidding.</b> A deal counts 2. At any moment you may bid three, then they may say four, and so on. Whoever folds gives away what was on the table before. No answer means you stay.')}</p>
      <p>{rich('<b>Gespannt.</b> With 2 points to go you can’t bid any more. The others would always bid three, so that happens by itself: play for 3, or fold for 2.')}</p>
      <p>{rich('<b>Signs.</b> Once per trick you may pull a face for your partner. The others see that something twitches, not what. If they tap that face while it lasts, they know as much as your partner. But everyone can look only once per trick. You may lie with a sign. Your partner won’t know either. The computer never lies with one, but it does scratch its nose at times, which means nothing.')}</p>
    </div>
  )
}
