import './watten.css'

export function Rules() {
  return (
    <div className="wt-rules">
      <p>Two against two, partners opposite. Five cards each, and whoever gets three tricks wins the deal. First to 11 points wins the match.</p>
      <p><b>Naming.</b> The player after the dealer names the Schlag, a rank. Then the dealer names the Farbe, a suit. Only then do the others pick up their cards.</p>
      <p><b>What beats what,</b> from the top:</p>
      <ol>
        <li><b className="krit">Kritische:</b> Herz-König (Maxi), Schellen-Sieben (Belli), Eichel-Sieben (Spitz). Always, in this order.</li>
        <li><b className="rechte">Rechte:</b> the Schlag in the named suit.</li>
        <li><b className="schlag">Schläge:</b> the same rank in the other suits. They are equal, the first one played wins.</li>
        <li><b className="trump">Trumps:</b> the named suit: Sau, König, Ober, Unter, 10, 9, 8, 7.</li>
        <li>Then the suit that was led. Anything else can’t win.</li>
      </ol>
      <p>You may play any card you like. One exception: if the very first card is the Rechte, the others need to play a trump or a Kritischer if they have one.</p>
      <p><b>Bidding.</b> A deal counts 2. At any moment you may bid three, then they may say four, and so on. Whoever folds gives away what was on the table before. No answer means you stay.</p>
      <p><b>Gespannt.</b> With 2 points to go you can’t bid any more. The others would always bid three, so that happens by itself: play for 3, or fold for 2.</p>
      <p><b>Signs.</b> Once per trick you may pull a face for your partner. The others see that something twitches, not what. If they tap that face while it lasts, they know as much as your partner. But everyone can look only once per trick. You may lie with a sign. Your partner won’t know either. The computer never lies with one, but it does scratch its nose at times, which means nothing.</p>
    </div>
  )
}
