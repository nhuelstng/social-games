import { t } from '../../lang'
import { rich } from '../../lang/rich'
import { POINTS } from '../../game/kart/kart'
import { MAX_FLOWERS } from '../../game/kart/physics'

export function Rules() {
  return (
    <>
      <p>{t('Down from the Alm, around the course, and home before the others. The host picks the course and the number of laps, you pick who drives and in what. Locals take the empty places.')}</p>
      <ol>
        <li>{rich('<b>Drift</b> through the bends: hold it, and a bell rings up to three times. The more often it has rung, the longer the boost when you let go.')}</li>
        <li>{rich('<b>Flying start:</b> go on the gas while it says “Drei”. The later, the longer the boost, but not after the start.')}</li>
        <li>{rich('<b>In the air</b> press drift once, and you get a boost when you land.')}</li>
        <li>{rich('<b>Boxes</b> hold something to throw, drop or eat. The further back you are, the better it gets.')}</li>
        <li>{rich('<b>Flowers</b> go into your wreath and make you faster, up to {n}. If something hits you, you lose up to three of them.', { n: MAX_FLOWERS })}</li>
        <li>{rich('<b>No fence?</b> Then you can fall. An angel fishes you out again, but that takes a moment and costs two flowers.')}</li>
        <li>{rich('<b>Glowing arrows</b> on the road push you. Mud, snow and long grass slow you down, unless you have a boost.')}</li>
      </ol>
      <p>{t('Points for the places: {points}. Bring a full wreath home, and you get one more.', { points: POINTS.join(', ') })}</p>
      <p>{t('Once the first player is home, the others have a limited time to follow: at least 40 seconds, more after a long race. Whoever is still out then is ranked by how far they got.')}</p>
      <p>{rich('<b>Two teams:</b> everybody’s points count for their side, and the side with more of them wins the race. Your own people’s items don’t hit you; only mustard sticks to everyone. If one side has fewer karts, its points are scaled up.')}</p>
      <p>{rich('<b>Touch:</b> push one thumb forward to drive and sideways to steer, hold the other side to drift. Tap the item button to throw, swipe it down to throw backwards.')}</p>
      <p>{rich('<b>Keyboard:</b> arrows or WASD, Shift to drift, Space or Enter for the item. <b>Gamepad:</b> right trigger, stick, shoulder buttons to drift. Up to four people can share one screen.')}</p>
    </>
  )
}
