import { describe, it, expect } from 'vitest'
import { createGame } from './engine'

describe('createGame', () => {
  it('returns a ready game', () => {
    expect(createGame().status).toBe('ready')
  })
})
