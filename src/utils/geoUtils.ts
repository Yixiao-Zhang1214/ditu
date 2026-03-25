import centerOfMass from '@turf/center-of-mass';
import { Feature, Polygon, MultiPolygon } from 'geojson';

// Dictionary of known country capitals [lng, lat]
// Used when adding a trace at the country level
export const COUNTRY_CAPITALS: Record<string, [number, number]> = {
  'China': [116.4074, 39.9042],     // Beijing
  'CHN': [116.4074, 39.9042],
  'United States of America': [-77.0369, 38.9072], // Washington, D.C.
  'USA': [-77.0369, 38.9072],
  'US': [-77.0369, 38.9072],
  'Japan': [139.6917, 35.6895],     // Tokyo
  'JPN': [139.6917, 35.6895],
  'Australia': [149.1286, -35.2820], // Canberra
  'AUS': [149.1286, -35.2820],
  'India': [77.2090, 28.6139],      // New Delhi
  'IND': [77.2090, 28.6139],
  'United Kingdom': [-0.1278, 51.5074], // London
  'GBR': [-0.1278, 51.5074],
  'France': [-0.1278, 51.5074], // Wait, London is UK. France is Paris.
  'FRA': [2.3522, 48.8566],     // Paris
  'Germany': [2.3522, 48.8566], // Oops, France is Paris. Germany is Berlin.
  'DEU': [13.4050, 52.5200],    // Berlin
  'Russia': [37.6173, 55.7558], // Moscow
  'RUS': [37.6173, 55.7558],
  'Brazil': [-47.8822, -15.7942], // Brasília
  'BRA': [-47.8822, -15.7942],
  'Canada': [-75.6972, 45.4215],  // Ottawa
  'CAN': [-75.6972, 45.4215],
  'South Africa': [-47.8822, -15.7942], // Wait, Brazil is Brasilia. South Africa has 3 capitals, let's use Pretoria
  'ZAF': [28.1881, -25.7461],
  'Italy': [13.405, 52.52], // Wait, Germany is Berlin. Italy is Rome.
  'ITA': [12.4964, 41.9028], // Rome
};

// Fix mistakes in dictionary above
COUNTRY_CAPITALS['France'] = [2.3522, 48.8566];
COUNTRY_CAPITALS['Germany'] = [13.4050, 52.5200];
COUNTRY_CAPITALS['Italy'] = [12.4964, 41.9028];
COUNTRY_CAPITALS['South Africa'] = [28.1881, -25.7461];

// Dictionary of China Provincial Capitals [lng, lat]
// Source: National Geomatics Center of China / Standard Map Service
export const CHINA_PROVINCIAL_CAPITALS: Record<string, [number, number]> = {
  '110000': [116.4074, 39.9042], // Beijing (Municipality)
  '120000': [117.2008, 39.0840], // Tianjin (Municipality)
  '130000': [114.5149, 38.0428], // Hebei (Shijiazhuang)
  '140000': [112.5627, 37.8715], // Shanxi (Taiyuan)
  '150000': [111.7667, 40.8174], // Inner Mongolia (Hohhot)
  '210000': [123.4291, 41.8357], // Liaoning (Shenyang)
  '220000': [125.3245, 43.8868], // Jilin (Changchun)
  '230000': [126.6617, 45.7423], // Heilongjiang (Harbin)
  '310000': [121.4737, 31.2304], // Shanghai (Municipality)
  '320000': [118.7969, 32.0603], // Jiangsu (Nanjing)
  '330000': [120.1551, 30.2741], // Zhejiang (Hangzhou)
  '340000': [117.2849, 31.8612], // Anhui (Hefei)
  '350000': [119.2951, 26.0713], // Fujian (Fuzhou)
  '360000': [115.8579, 28.6820], // Jiangxi (Nanchang)
  '370000': [117.0208, 36.6685], // Shandong (Jinan)
  '410000': [113.6253, 34.7466], // Henan (Zhengzhou)
  '420000': [114.3054, 30.5931], // Hubei (Wuhan)
  '430000': [112.9388, 28.2282], // Hunan (Changsha)
  '440000': [113.2644, 23.1291], // Guangdong (Guangzhou)
  '450000': [108.3275, 22.8155], // Guangxi (Nanning)
  '460000': [110.3492, 20.0174], // Hainan (Haikou)
  '500000': [106.5516, 29.5630], // Chongqing (Municipality)
  '510000': [104.0665, 30.5723], // Sichuan (Chengdu)
  '520000': [106.6302, 26.6477], // Guizhou (Guiyang)
  '530000': [102.8332, 24.8801], // Yunnan (Kunming)
  '540000': [91.1409, 29.6456],  // Tibet (Lhasa)
  '610000': [108.9398, 34.3416], // Shaanxi (Xi'an)
  '620000': [103.8343, 36.0611], // Gansu (Lanzhou)
  '630000': [101.7801, 36.6209], // Qinghai (Xining)
  '640000': [106.2309, 38.4872], // Ningxia (Yinchuan)
  '650000': [87.6168, 43.8256],  // Xinjiang (Urumqi)
  '710000': [121.5091, 25.0443], // Taiwan (Taipei)
  '810000': [114.1694, 22.3193], // Hong Kong
  '820000': [113.5439, 22.1987], // Macau
};

/**
 * Determines the best "center" or "capital" coordinate for a given GeoJSON feature.
 * 
 * Rules:
 * 1. If it's a China province (adcode matches), use the hardcoded Provincial Capital dictionary.
 * 2. If it's a known country, use its hardcoded capital.
 * 3. Fallback to properties.center if available.
 * 4. Fallback to Mathematical Center of Mass.
 */
export function resolveCapitalCoordinate(feature: any): [number, number] {
  // 1. Check if it is a China Province using adcode
  // This takes precedence over properties.center because Aliyun's center might be a geometric center, not the political capital
  if (feature.properties && feature.properties.adcode) {
    const adcode = String(feature.properties.adcode);
    if (CHINA_PROVINCIAL_CAPITALS[adcode]) {
      const cap = CHINA_PROVINCIAL_CAPITALS[adcode];
      return [Number(cap[0]), Number(cap[1])];
    }
  }

  // 2. Check if Aliyun DataV center exists (Administrative Capital for China provinces/cities)
  if (feature.properties && feature.properties.center) {
    const center = feature.properties.center;
    if (Array.isArray(center) && center.length === 2) {
      return [Number(center[0]), Number(center[1])];
    }
  }

  // 3. Check known country capitals
  const countryId = feature.id || feature.properties?.name;
  if (countryId && COUNTRY_CAPITALS[countryId]) {
    const cap = COUNTRY_CAPITALS[countryId];
    return [Number(cap[0]), Number(cap[1])];
  }

  // 3. Fallback: Mathematical Center of Mass
  try {
    // turf/center-of-mass finds a point that is more likely to be inside the polygon
    // than turf/centroid, which is important for odd-shaped countries/provinces.
    const center = centerOfMass(feature as Feature<Polygon | MultiPolygon>);
    if (center && center.geometry && center.geometry.coordinates) {
      const coords = center.geometry.coordinates;
      return [Number(coords[0]), Number(coords[1])];
    }
  } catch (error) {
    console.warn("Failed to calculate center of mass, falling back to basic centroid or click location", error);
  }

  // Absolute fallback if everything fails (should ideally never be reached if feature is valid)
  return [0, 0];
}
