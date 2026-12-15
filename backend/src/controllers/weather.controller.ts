import { Request, Response } from 'express';

function degToCompass(deg: number): string {
  const val = Math.floor(deg / 22.5 + 0.5);
  const arr = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return arr[val % 16] || 'NW';
}

function calculateDriftAssessment(windMph: number, tempF: number, humidityPct: number) {
  const tempC = (tempF - 32) * (5 / 9);
  const deltaT = Math.round(tempC * (1 - humidityPct / 100) * 0.95 * 10) / 10;
  let driftRisk: 'Optimal' | 'Caution' | 'Unsafe' = 'Optimal';
  let advisory = 'Weather conditions are optimal for high-pressure apple canopy wash. Safe droplet deposition.';

  if (windMph > 10) {
    driftRisk = 'Unsafe';
    advisory = 'UNSAFE: Sustained wind exceeds 10 MPH (16 km/h). Pause spray to avoid off-target drift.';
  } else if (windMph > 7) {
    driftRisk = 'Caution';
    advisory = 'CAUTION: Wind 7-10 MPH. Use solid stream ceramic nozzle pattern rather than fine mist.';
  } else if (windMph < 2) {
    driftRisk = 'Caution';
    advisory = 'CAUTION: Stagnant air (<2 MPH). Watch for temperature inversion in low-lying orchard basins.';
  } else if (deltaT > 8) {
    driftRisk = 'Caution';
    advisory = 'CAUTION: Elevated Delta-T (>8°C). Schedule runs in early morning to prevent evaporation.';
  } else if (humidityPct < 35) {
    driftRisk = 'Caution';
    advisory = 'CAUTION: Low ambient humidity (<35%). Chemical droplets may dry before leaf uptake.';
  }

  return { deltaT, driftRisk, advisory };
}

export async function getWeather(req: Request, res: Response) {
  const latRaw = typeof req.query['lat'] === 'string' ? Number(req.query['lat']) : NaN;
  const lonRaw = typeof req.query['lon'] === 'string' ? Number(req.query['lon']) : NaN;
  const lat = Number.isFinite(latRaw) && latRaw >= -90 && latRaw <= 90 ? latRaw : 33.722;
  const lon = Number.isFinite(lonRaw) && lonRaw >= -180 && lonRaw <= 180 ? lonRaw : 74.834;
  const locationLabel = typeof req.query['village'] === 'string' && req.query['village'].trim()
    ? req.query['village'].trim().slice(0, 120)
    : 'Orchard Service Depot';

  const apiKey = process.env['OPENWEATHERMAP_API_KEY'] || process.env['OPENWEATHER_API_KEY'];

  if (apiKey) {
    try {
      const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${encodeURIComponent(apiKey)}&units=metric`;
      const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (response.ok) {
        const data = (await response.json()) as {
          main?: { temp?: number; humidity?: number; pressure?: number };
          wind?: { speed?: number; gust?: number; deg?: number };
          weather?: { description?: string }[];
        };
        const tempC = Math.round(Number(data.main?.temp ?? 16) * 10) / 10;
        const tempF = Math.round((tempC * (9 / 5) + 32) * 10) / 10;
        const humidity = Math.round(Number(data.main?.humidity ?? 60));
        const speedMs = Number(data.wind?.speed ?? 2.2);
        const speedMph = Math.round(speedMs * 2.23694 * 10) / 10;
        const speedKmh = Math.round(speedMs * 3.6 * 10) / 10;
        const windDeg = Number(data.wind?.deg ?? 315);
        const assessment = calculateDriftAssessment(speedMph, tempF, humidity);

        return res.json({
          success: true,
          weather: {
            windSpeedMph: speedMph,
            windSpeedKmh: speedKmh,
            windSpeedMs: speedMs,
            windDirection: degToCompass(windDeg),
            windDeg,
            temperatureF: tempF,
            temperatureC: tempC,
            humidityPercent: humidity,
            pressureHpa: Number(data.main?.pressure ?? 1015),
            deltaT: assessment.deltaT,
            driftRisk: assessment.driftRisk,
            advisory: assessment.advisory,
            isLive: true,
            source: 'openweathermap',
            locationName: locationLabel,
            lastUpdated: new Date().toISOString(),
            weatherDescription: data.weather?.[0]?.description || 'Clear sky',
          },
        });
      }
    } catch (err) {
      console.warn('OpenWeatherMap fetch failed, using local telemetry model:', err);
    }
  }

  const tempC = 16.5;
  const tempF = Math.round((tempC * (9 / 5) + 32) * 10) / 10;
  const humidity = 62;
  const speedMph = 4.6;
  const assessment = calculateDriftAssessment(speedMph, tempF, humidity);

  return res.json({
    success: true,
    weather: {
      windSpeedMph: speedMph,
      windSpeedKmh: Math.round(speedMph * 1.60934 * 10) / 10,
      windSpeedMs: Math.round(speedMph * 0.44704 * 10) / 10,
      windDirection: 'NW',
      windDeg: 315,
      temperatureF: tempF,
      temperatureC: tempC,
      humidityPercent: humidity,
      pressureHpa: 1018,
      deltaT: assessment.deltaT,
      driftRisk: assessment.driftRisk,
      advisory: assessment.advisory,
      isLive: false,
      source: 'meteorological-simulation',
      locationName: locationLabel,
      lastUpdated: new Date().toISOString(),
      weatherDescription: 'Clear mountain valley air',
    },
  });
}
