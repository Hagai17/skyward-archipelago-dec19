// Weather over the coast: a prevailing wind with slow gusts, drifting cloud
// decks, harbour haze, storm rain and lightning. All motion derives from
// the sortie clock and a fixed seed, never the wall clock, so staged
// screenshot scenes render identically every time.
import { createRandom } from './random.js';

export function createWeather(level) {
  const rng = createRandom(level.seed * 7 + 3);
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: rng.range(-1300, 1500), y: rng.range(250, 430), z: rng.range(-900, 1600),
      size: rng.range(65, 175), puffs: rng.int(4, 8), seed: rng.range(0, 99),
      dark: level.storm ? rng.range(0.5, 1) : rng.range(0, 0.35),
    });
  }
  return {
    level, clouds,
    windBase: level.wind,
    windDirection: rng.range(0, Math.PI * 2),
    lightningClock: rng.range(3, 7), flash: 0,
  };
}

/** Wind vector + gust for a moment in the sortie (deterministic in t). */
export function windAt(weather, t) {
  const gustWave = Math.sin(t * 0.7) * 0.5 + Math.sin(t * 1.9 + 1.3) * 0.32 + Math.sin(t * 4.1) * 0.18;
  const strength = weather.windBase * (1 + gustWave * (weather.level.storm ? 0.9 : 0.45));
  return {
    x: Math.sin(weather.windDirection) * strength,
    z: Math.cos(weather.windDirection) * strength,
    gust: gustWave * weather.windBase * 0.55,
    strength,
    direction: weather.windDirection,
  };
}

export function stepWeather(weather, t, dt) {
  const wind = windAt(weather, t);
  for (const cloud of weather.clouds) {
    cloud.x += wind.x * dt * 0.55;
    cloud.z += wind.z * dt * 0.55;
    if (cloud.x > 1800) cloud.x = -1500;
    if (cloud.x < -1700) cloud.x = 1700;
    if (cloud.z > 1900) cloud.z = -1100;
    if (cloud.z < -1200) cloud.z = 1800;
  }
  if (weather.level.storm) {
    weather.lightningClock -= dt;
    if (weather.lightningClock <= 0) {
      weather.flash = 1;
      weather.lightningClock = 2.6 + ((Math.sin(t * 12.9898) * 43758.5453) % 1 + 1) * 2.4;
    }
  }
  weather.flash = Math.max(0, weather.flash - dt * 5.5);
  return wind;
}
