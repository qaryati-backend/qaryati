import { Injectable, ServiceUnavailableException } from '@nestjs/common';

export abstract class ElevationProvider {
  abstract lookup(
    latitude: number,
    longitude: number,
  ): Promise<{
    elevationMeters: number;
    source: string;
    sourceUrl: string;
  }>;
}

@Injectable()
export class OpenMeteoElevationProvider extends ElevationProvider {
  private readonly cache = new Map<
    string,
    { value: number; expires: number }
  >();
  private readonly pending = new Map<string, Promise<number>>();
  private nextRequest = 0;

  async lookup(latitude: number, longitude: number) {
    const key = `${latitude},${longitude}`;
    const cached = this.cache.get(key);
    let value =
      cached && cached.expires > Date.now() ? cached.value : undefined;
    if (value === undefined) {
      let request = this.pending.get(key);
      if (!request) {
        if (Date.now() < this.nextRequest) {
          throw new ServiceUnavailableException(
            'Elevation provider is temporarily busy',
          );
        }
        this.nextRequest = Date.now() + 10000;
        request = this.fetchElevation(latitude, longitude)
          .then((elevation) => {
            this.cache.delete(key);
            const oldest = this.cache.keys().next().value;
            if (this.cache.size >= 500 && oldest !== undefined)
              this.cache.delete(oldest);
            this.cache.set(key, {
              value: elevation,
              expires: Date.now() + 86400000,
            });
            return elevation;
          })
          .finally(() => this.pending.delete(key));
        this.pending.set(key, request);
      }
      value = await request;
    }
    return {
      elevationMeters: value,
      source: 'Open-Meteo / Copernicus DEM GLO-90',
      sourceUrl: 'https://open-meteo.com/en/docs/elevation-api',
    };
  }

  private async fetchElevation(latitude: number, longitude: number) {
    const url = new URL('https://api.open-meteo.com/v1/elevation');
    url.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
    }).toString();
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(2500),
        redirect: 'error',
      });
      if (response.status === 429) {
        const header = response.headers.get('retry-after');
        const delay =
          header && /^\d+$/.test(header)
            ? Number(header) * 1000
            : header
              ? Date.parse(header) - Date.now()
              : NaN;
        this.nextRequest =
          Date.now() + Math.max(60000, Number.isFinite(delay) ? delay : 0);
      }
      if (!response.ok) throw new Error('Provider returned an error');
      const result: unknown = await response.json();
      if (
        !result ||
        typeof result !== 'object' ||
        !('elevation' in result) ||
        !Array.isArray(result.elevation) ||
        result.elevation.length !== 1
      ) {
        throw new Error('Unexpected elevation response');
      }
      const value: unknown = result.elevation[0];
      if (typeof value !== 'number' || !Number.isFinite(value))
        throw new Error('Invalid elevation');
      return value;
    } catch {
      throw new ServiceUnavailableException(
        'Elevation provider is temporarily unavailable',
      );
    }
  }
}
