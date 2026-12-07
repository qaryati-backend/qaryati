import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { OpenMeteoElevationProvider } from './elevation.provider';

describe('OpenMeteoElevationProvider', () => {
  afterEach(() => jest.restoreAllMocks());

  it('shares concurrent lookups and caches zero as a valid elevation', async () => {
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ elevation: [0] }));
    const provider = new OpenMeteoElevationProvider();
    const results = await Promise.all([
      provider.lookup(31, 35),
      provider.lookup(31, 35),
    ]);
    expect(results[0]).toMatchObject({ elevationMeters: 0 });
    expect(results[1]).toEqual(results[0]);
    expect(await provider.lookup(31, 35)).toEqual(results[0]);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('honors Retry-After and allows a fresh lookup after the cooldown', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(100000);
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(null, { status: 429, headers: { 'Retry-After': '90' } }),
      )
      .mockResolvedValueOnce(Response.json({ elevation: [-20] }));
    const provider = new OpenMeteoElevationProvider();
    await expect(provider.lookup(31, 35)).rejects.toMatchObject({
      status: 503,
    });
    now.mockReturnValue(189999);
    await expect(provider.lookup(32, 35)).rejects.toMatchObject({
      status: 503,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    now.mockReturnValue(190000);
    await expect(provider.lookup(32, 35)).resolves.toMatchObject({
      elevationMeters: -20,
    });
  });

  it('maps network errors and invalid provider responses to 503', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(100000);
    jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError'))
      .mockResolvedValueOnce(Response.json({ elevation: [null] }));
    const provider = new OpenMeteoElevationProvider();
    await expect(provider.lookup(31, 35)).rejects.toMatchObject({
      status: 503,
    });
    now.mockReturnValue(110000);
    await expect(provider.lookup(31, 35)).rejects.toMatchObject({
      status: 503,
    });
  });
});
