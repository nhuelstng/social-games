import { DO, ROLE, TODO } from '../../ui/rauhnacht/words'

export const texts: string[] = [...Object.values(ROLE), ...Object.values(DO), ...Object.values(TODO).flat()]
