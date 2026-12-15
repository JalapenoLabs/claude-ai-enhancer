// Core
import { describe, expect, it } from 'vitest'

// Misc
import { describeReset, getUsageLevel, readUsageWindow } from './usageWindows'

describe('describeReset', () => {
  // Every instant below is UTC; each test names the zone it reads it in, so results never depend on the machine's.
  it('names the weekday and a lowercase 12-hour time in the given time zone', () => {
    // 20:00 UTC on Thursday 2026-12-17 is 1:00pm in Denver (UTC-7).
    expect(describeReset(new Date('2026-12-17T20:00:00Z'), 'America/Denver')).toBe('Resets Thursday at 1:00pm')
  })

  it('rounds to the nearest minute, since resets are stamped a few milliseconds off', () => {
    expect(describeReset(new Date('2026-12-17T19:59:59.980Z'), 'America/Denver')).toBe('Resets Thursday at 1:00pm')
    expect(describeReset(new Date('2026-12-17T20:00:00.020Z'), 'America/Denver')).toBe('Resets Thursday at 1:00pm')
  })

  it('uses the weekday of the reset in that zone, not in UTC', () => {
    // 07:05 UTC on Wednesday is still 12:05am Wednesday in Denver, but 4:05pm Wednesday in Tokyo (UTC+9).
    expect(describeReset(new Date('2026-12-16T07:05:00Z'), 'America/Denver')).toBe('Resets Wednesday at 12:05am')
    expect(describeReset(new Date('2026-12-16T07:05:00Z'), 'Asia/Tokyo')).toBe('Resets Wednesday at 4:05pm')
    // 03:30 UTC on Wednesday is 8:30pm Tuesday in Denver.
    expect(describeReset(new Date('2026-12-16T03:30:00Z'), 'America/Denver')).toBe('Resets Tuesday at 8:30pm')
  })
})

describe('getUsageLevel', () => {
  it('is normal below 75%, a warning from 75%, and danger from 90%', () => {
    expect(getUsageLevel(0)).toBe('normal')
    expect(getUsageLevel(74.9)).toBe('normal')
    expect(getUsageLevel(75)).toBe('warning')
    expect(getUsageLevel(89.9)).toBe('warning')
    expect(getUsageLevel(90)).toBe('danger')
    expect(getUsageLevel(100)).toBe('danger')
  })
})

describe('readUsageWindow', () => {
  it('reads the percent and reset time of a window', () => {
    const reading = readUsageWindow({
      five_hour: { utilization: 37, resets_at: '2026-12-17T20:00:00Z' },
    }, 'five_hour')

    expect(reading).toEqual({ percent: 37, resetsAt: new Date('2026-12-17T20:00:00Z') })
  })

  it('parses the endpoint\'s microsecond timestamps', () => {
    // The exact shape claude.ai returned on 2026-12-15.
    const reading = readUsageWindow({
      seven_day: { utilization: 77, resets_at: '2026-12-20T07:00:00.118199+00:00' },
    }, 'seven_day')

    expect(reading?.resetsAt?.toISOString()).toBe('2026-12-20T07:00:00.118Z')
    // 07:00 UTC on Sunday is midnight in Denver.
    expect(describeReset(new Date('2026-12-20T07:00:00.118199+00:00'), 'America/Denver')).toBe('Resets Sunday at 12:00am')
  })

  it('has no reset time while the window has not started', () => {
    const reading = readUsageWindow({ seven_day: { utilization: 0, resets_at: null } }, 'seven_day')
    expect(reading).toEqual({ percent: 0, resetsAt: null })
  })

  it('is undefined when the window is missing or null', () => {
    expect(readUsageWindow({}, 'five_hour')).toBeUndefined()
    expect(readUsageWindow({ five_hour: null }, 'five_hour')).toBeUndefined()
  })
})
