import { t } from '../../lang'

export function Rules() {
  return (
    <>
      <p>{t('Some of you are Perchten. They know each other, nobody else does. The village wins when all Perchten are gone, or when the sun comes up. The Perchten win when nobody else is left.')}</p>
      <h4>{t('Everybody')}</h4>
      <ol>
        <li>{t('You see only what is near you and not behind a house. Hazel bushes hide whoever stands in them.')}</li>
        <li>{t('Smoke balls drive the cold into people. After three hits they turn to straw, whoever they are. So be sure.')}</li>
        <li>{t('Look at a straw doll to find out who it was, and what. Then everybody knows.')}</li>
        <li>{t('Light the fire bowls. Each one brings dawn closer, and no Percht can touch whoever stands beside a burning one.')}</li>
        <li>{t('Hit your own side, and you start the next night colder: two hits instead of three.')}</li>
        <li>{t('Whoever has turned to straw walks on as a ghost, sees everything, and keeps quiet.')}</li>
      </ol>
      <h4>{t('Perchten')}</h4>
      <ol>
        <li>{t('Get very close and hold the button: one touch, and they are straw. Nobody hears it from far away, but whoever is near can see it. Then your hands need 40 seconds.')}</li>
        <li>{t('Every villager who falls holds back the dawn for a while. You may light fires too, it just doesn’t help anybody.')}</li>
      </ol>
      <h4>{t('The Gendarm')}</h4>
      <ol>
        <li>{t('Everybody knows who that is. If the Gendarm looks at a doll, the tracks of whoever did it glow for a short time. Snow covers them soon.')}</li>
      </ol>
      <p>{t('Keyboard: arrows or WASD to walk, Space to throw, hold E for everything else. Gamepads work too.')}</p>
    </>
  )
}
