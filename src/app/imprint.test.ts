import { describe, expect, it } from 'vitest'
import { pack, readImprint, unpack } from './imprint'

const env = { IMPRESSUM_NAME: ' Jörg Müßig ', IMPRESSUM_ADDRESS: 'Musterstraße 18\r\n12345 Musterstadt\n', IMPRESSUM_MAIL: 'post@example.org' }
const whole = { name: 'Jörg Müßig', address: ['Musterstraße 18', '12345 Musterstadt'], mail: 'post@example.org' }

describe('imprint', () => {
  it('reads what was typed into the settings', () => {
    expect(readImprint(env)).toEqual(whole)
    expect(readImprint({ ...env, IMPRESSUM_ADDRESS: 'Musterstraße 18\\n12345 Musterstadt' })).toEqual(whole)
    expect(readImprint({ ...env, IMPRESSUM_MAIL: undefined })).toEqual({ ...whole, mail: '' })
  })
  it('doesn’t pass off half an address as one', () => {
    for (const x of [{}, { ...env, IMPRESSUM_NAME: '' }, { ...env, IMPRESSUM_ADDRESS: 'Musterstraße 18' }, { ...env, IMPRESSUM_ADDRESS: 'Musterstraße 18\nMusterstadt' }])
      expect(readImprint(x)).toBeNull()
  })
  it('comes out of the package as it went in, and can’t be read in it', () => {
    const p = pack(whole)
    expect(unpack(p)).toEqual(whole)
    expect(unpack('')).toBeNull()
    for (const text of [p, atob(p)]) for (const word of ['rg M', 'Muster', '12345', 'example', '@example', 'name', 'address']) expect(text).not.toContain(word)
    expect(pack(whole)).not.toBe(p)
  })
})
