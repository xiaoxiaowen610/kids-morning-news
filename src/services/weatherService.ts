import type { WeatherCityItem } from '../types/news'
import { smartFetch } from './proxyFetch'

interface CityCoord {
  lat: number
  lon: number
}

// Major Chinese cities pre-indexed so daily weather refresh is fast and accurate without geocoding latency
const CITY_COORDS: Record<string, CityCoord> = {
  北京: { lat: 39.9042, lon: 116.4074 },
  上海: { lat: 31.2304, lon: 121.4737 },
  广州: { lat: 23.1291, lon: 113.2644 },
  深圳: { lat: 22.5431, lon: 114.0579 },
  成都: { lat: 30.5728, lon: 104.0668 },
  杭州: { lat: 30.2741, lon: 120.1551 },
  哈尔滨: { lat: 45.8038, lon: 126.5349 },
  南京: { lat: 32.0603, lon: 118.7969 },
  武汉: { lat: 30.5928, lon: 114.3055 },
  西安: { lat: 34.3416, lon: 108.9398 },
  重庆: { lat: 29.563, lon: 106.5516 },
  天津: { lat: 39.3434, lon: 117.3616 },
  苏州: { lat: 31.2989, lon: 120.5853 },
  长沙: { lat: 28.2282, lon: 112.9388 },
  郑州: { lat: 34.7466, lon: 113.6253 },
  青岛: { lat: 36.0671, lon: 120.3826 },
  厦门: { lat: 24.4798, lon: 118.0894 },
  昆明: { lat: 25.0389, lon: 102.7183 },
  三亚: { lat: 18.2528, lon: 109.5119 },
  沈阳: { lat: 41.8057, lon: 123.4315 },
  大连: { lat: 38.914, lon: 121.6147 },
  济南: { lat: 36.6512, lon: 117.1201 },
  合肥: { lat: 31.8206, lon: 117.2272 },
  福州: { lat: 26.0745, lon: 119.2965 },
  南昌: { lat: 28.6829, lon: 115.8582 },
  石家庄: { lat: 38.0428, lon: 114.5149 },
  太原: { lat: 37.8706, lon: 112.5489 },
  长春: { lat: 43.8171, lon: 125.3235 },
  乌鲁木齐: { lat: 43.8256, lon: 87.6168 },
  兰州: { lat: 36.0611, lon: 103.8343 },
  贵阳: { lat: 26.647, lon: 106.6302 },
  南宁: { lat: 22.817, lon: 108.3665 },
  海口: { lat: 20.044, lon: 110.1999 },
  宁波: { lat: 29.8683, lon: 121.544 },
  无锡: { lat: 31.4912, lon: 120.3119 },
  香港: { lat: 22.3193, lon: 114.1694 },
  澳门: { lat: 22.1987, lon: 113.5439 },
  台北: { lat: 25.033, lon: 121.5654 },
}

function mapWmoToCondition(code: number, windSpeedKmh: number): WeatherCityItem['condition'] {
  if (code >= 71 && code <= 77) return 'snow'
  if (code === 85 || code === 86) return 'snow'
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain'
  if (windSpeedKmh >= 28) return 'wind'
  if (code === 0 || code === 1) return 'sunny'
  return 'cloudy'
}

function buildKidTip(tempC: number, condition: WeatherCityItem['condition']): string {
  if (condition === 'snow') return '穿防滑厚衣'
  if (condition === 'rain') return tempC <= 12 ? '带伞加外套' : '带小雨伞'
  if (condition === 'wind') return '防风小外套'
  if (tempC <= -5) return '穿厚羽绒'
  if (tempC <= 4) return '戴围巾哟'
  if (tempC <= 12) return '穿暖卫衣'
  if (tempC <= 18) return '加件薄外套'
  if (tempC <= 26) return condition === 'sunny' ? '舒服晴天' : '轻便穿搭'
  return '注意防晒'
}

async function resolveCityCoord(cityName: string, useLocalProxy: boolean): Promise<CityCoord | null> {
  const normalized = cityName.trim().replace(/市$/, '')
  if (CITY_COORDS[normalized]) {
    return CITY_COORDS[normalized]
  }

  const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search')
  geoUrl.searchParams.set('name', normalized)
  geoUrl.searchParams.set('count', '1')
  geoUrl.searchParams.set('language', 'zh')
  geoUrl.searchParams.set('format', 'json')

  const res = await smartFetch(geoUrl.toString(), { useLocalProxy })
  if (!res.ok) return null
  const json = (await res.json()) as {
    results?: Array<{ latitude: number; longitude: number }>
  }
  const hit = json.results?.[0]
  if (!hit) return null
  return { lat: hit.latitude, lon: hit.longitude }
}

export interface WeatherRefreshResult {
  cities: WeatherCityItem[]
  updatedCount: number
  failedCities: string[]
  updatedAt: string
}

export async function refreshLiveWeather(
  cities: WeatherCityItem[],
  useLocalProxy: boolean,
): Promise<WeatherRefreshResult> {
  const updated: WeatherCityItem[] = []
  const failedCities: string[] = []
  let updatedCount = 0

  await Promise.all(
    cities.map(async (item, index) => {
      try {
        const coord = await resolveCityCoord(item.city, useLocalProxy)
        if (!coord) {
          failedCities.push(item.city)
          updated[index] = item
          return
        }

        const url = new URL('https://api.open-meteo.com/v1/forecast')
        url.searchParams.set('latitude', String(coord.lat))
        url.searchParams.set('longitude', String(coord.lon))
        url.searchParams.set('current', 'temperature_2m,weather_code,wind_speed_10m')
        url.searchParams.set('timezone', 'Asia/Shanghai')

        const controller = new AbortController()
        const timer = window.setTimeout(() => controller.abort(), 8000)
        try {
          const res = await smartFetch(url.toString(), {
            signal: controller.signal,
            useLocalProxy,
          })
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const json = (await res.json()) as {
            current?: {
              temperature_2m?: number
              weather_code?: number
              wind_speed_10m?: number
            }
          }
          const tempRaw = json.current?.temperature_2m
          const wmo = json.current?.weather_code ?? 1
          const wind = json.current?.wind_speed_10m ?? 0
          if (typeof tempRaw !== 'number') throw new Error('无温度数据')

          const rounded = Math.round(tempRaw)
          const condition = mapWmoToCondition(wmo, wind)
          updated[index] = {
            ...item,
            temp: `${rounded}°C`,
            condition,
            kidTip: buildKidTip(rounded, condition),
          }
          updatedCount += 1
        } finally {
          window.clearTimeout(timer)
        }
      } catch {
        failedCities.push(item.city)
        updated[index] = item
      }
    }),
  )

  const now = new Date()
  const updatedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return {
    cities: updated,
    updatedCount,
    failedCities,
    updatedAt,
  }
}
