import { parseOpeningHours, visitMinutesFor } from './opening-hours';

describe('parseOpeningHours', () => {
  it('reads a daily time range', () => {
    const hours = parseOpeningHours('Open all days · 07:00 AM - 05:30 PM', []);
    expect(hours).toMatchObject({
      open: 7 * 60,
      close: 17 * 60 + 30,
      allDay: false,
      closedDays: [],
      assumed: false,
    });
    expect(hours.label).toBe('07:00–17:30');
  });

  it('reads open days and works out the closed ones', () => {
    const hours = parseOpeningHours(
      'Mon, Tue, Wed, Thu, Fri · 09:00 AM - 05:00 PM',
      [],
    );
    expect(hours.closedDays).toEqual([0, 6]);
    expect(hours.label).toContain('closed Sun, Sat');
  });

  it('reads places open all day', () => {
    expect(parseOpeningHours('Open all days · Open 24 hours', []).allDay).toBe(
      true,
    );
    expect(
      parseOpeningHours('Pilgrimage season December to May · Open 24 hours', [])
        .allDay,
    ).toBe(true);
  });

  it('handles hours that run past midnight', () => {
    const hours = parseOpeningHours('Open all days · 05:00 PM - 01:00 AM', []);
    expect(hours.close).toBe(25 * 60);
  });

  it('assumes 8 AM to 6 PM without hours, and all day for beaches', () => {
    expect(parseOpeningHours(null, ['Heritage Places'])).toMatchObject({
      open: 480,
      close: 1080,
      assumed: true,
    });
    expect(parseOpeningHours('', ['Beach Places'])).toMatchObject({
      allDay: true,
      assumed: true,
    });
  });
});

describe('visitMinutesFor', () => {
  it("prefers the place's own visit length", () => {
    expect(visitMinutesFor(45, ['Wild and Nature'])).toBe(45);
  });

  it('falls back to the longest typical visit of its categories', () => {
    expect(visitMinutesFor(null, ['Religious Places', 'Heritage Places'])).toBe(
      120,
    );
    expect(visitMinutesFor(null, [])).toBe(120);
  });
});
