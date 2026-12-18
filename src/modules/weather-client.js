// =============================================================================
// MeNotch: Live Weather Service (Open-Meteo API & Windows System Device Location)
// =============================================================================
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const { exec, execFile } = require('child_process');

const CITIES = {
  'New Delhi': { lat: 28.6139, lon: 77.2090, label: 'New Delhi, India' },
  'Bengaluru': { lat: 12.9716, lon: 77.5946, label: 'Bengaluru, India' },
  'Mumbai': { lat: 19.0760, lon: 72.8777, label: 'Mumbai, India' },
  'London': { lat: 51.5074, lon: -0.1278, label: 'London, UK' },
  'New York': { lat: 40.7128, lon: -74.0060, label: 'New York, USA' },
  'San Francisco': { lat: 37.7749, lon: -122.4194, label: 'San Francisco, USA' },
  'Tokyo': { lat: 35.6762, lon: 139.6503, label: 'Tokyo, Japan' },
  'Paris': { lat: 48.8566, lon: 2.3522, label: 'Paris, France' },
  'Dubai': { lat: 25.2048, lon: 55.2708, label: 'Dubai, UAE' },
  'Singapore': { lat: 1.3521, lon: 103.8198, label: 'Singapore' },
  'Sydney': { lat: -33.8688, lon: 151.2093, label: 'Sydney, Australia' }
};

class WeatherClient {
  constructor() {
    this.currentCity = 'auto';
    this.cachedData = null;
    this.lastFetch = 0;
    this.cacheDuration = 10 * 60 * 1000; // 10 mins cache
    this.detectedLocation = null;
    this.lastLocationDetect = 0;
    this.locationDetectDuration = 20 * 60 * 1000; // 20 mins cache for device location
    this.cachedSystemCoords = null;
    this.warmUpDeviceLocation();
  }

  warmUpDeviceLocation() {
    // Attempt native geocoordinate lookup early so real device location is ready on first tab switch
    setTimeout(() => {
      if (this.detectedLocation && this.detectedLocation.source === 'device') return;
      this.getSystemDeviceLocation().then(coords => {
        if (coords && coords.lat && coords.lon) {
          this.cachedSystemCoords = coords;
          this.reverseGeocode(coords.lat, coords.lon).then(geo => {
            this.detectedLocation = {
              city: geo.city,
              region: geo.region,
              country: geo.country,
              displayName: geo.displayName,
              lat: coords.lat,
              lon: coords.lon,
              timezone: 'auto',
              source: 'device'
            };
            this.lastLocationDetect = Date.now();
          }).catch(() => {});
        }
      }).catch(() => {});
    }, 600);
  }

  async setDeviceCoordinates(lat, lon) {
    if (!lat || !lon) return;
    this.cachedSystemCoords = { lat: Number(lat), lon: Number(lon) };
    try {
      const geo = await this.reverseGeocode(this.cachedSystemCoords.lat, this.cachedSystemCoords.lon);
      this.detectedLocation = {
        city: geo.city,
        region: geo.region,
        country: geo.country,
        displayName: geo.displayName,
        lat: this.cachedSystemCoords.lat,
        lon: this.cachedSystemCoords.lon,
        timezone: 'auto',
        source: 'device'
      };
      this.lastLocationDetect = Date.now();
    } catch {}
  }

  fetchJson(url) {
    const client = url.startsWith('https:') ? https : http;
    return new Promise((resolve, reject) => {
      const req = client.get(url, {
        headers: {
          'User-Agent': 'MeNotch-Desktop/1.0 (Windows; https://github.com/MeNotch; contact: support@menotch.local)'
        }
      }, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode}`));
          res.resume();
          return;
        }
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(e);
          }
        });
      });

      req.setTimeout(8000, () => {
        req.destroy(new Error('Weather API request timeout'));
      });

      req.on('error', reject);
    });
  }

  // Windows Native Device Location via System.Device.Location.GeoCoordinateWatcher & WinRT
  getSystemDeviceLocation() {
    return new Promise((resolve) => {
      if (this.cachedSystemCoords) {
        resolve(this.cachedSystemCoords);
        return;
      }
      const cachePath = (() => {
        try { return path.join(app.getPath('userData'), 'weather_coords_cache.json'); } catch (_) { return ''; }
      })();
      try {
        if (cachePath && fs.existsSync(cachePath)) {
          const stat = fs.statSync(cachePath);
          if ((Date.now() - stat.mtimeMs) < 6 * 60 * 60 * 1000) {
            const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
            if (cached && typeof cached.lat === 'number' && typeof cached.lon === 'number' && (cached.lat !== 0 || cached.lon !== 0)) {
              this.cachedSystemCoords = { lat: cached.lat, lon: cached.lon };
              resolve(this.cachedSystemCoords);
              return;
            }
          }
        }
      } catch (_) { }
      if (process.platform !== 'win32') {
        resolve(this.cachedSystemCoords || null);
        return;
      }
      const psScript = `
        Add-Type -AssemblyName System.Device;
        $w = New-Object System.Device.Location.GeoCoordinateWatcher([System.Device.Location.GeoPositionAccuracy]::High);
        $w.Start();
        for ($i = 0; $i -lt 35; $i++) {
          if ($w.Status -eq [System.Device.Location.GeoPositionStatus]::Ready) { break };
          Start-Sleep -Milliseconds 100;
        };
        $p = $w.Position.Location;
        if ($p -and -not $p.IsUnknown -and ($p.Latitude -ne 0 -or $p.Longitude -ne 0)) {
          Write-Output ($p.Latitude.ToString() + ',' + $p.Longitude.ToString());
        } else {
          try {
            [Windows.Devices.Geolocation.Geolocator, Windows.Devices.Geolocation, ContentType = WindowsRuntime] | Out-Null;
            $gl = New-Object Windows.Devices.Geolocation.Geolocator;
            $op = $gl.GetGeopositionAsync();
            $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' };
            $task = $asTask[0].MakeGenericMethod([Windows.Devices.Geolocation.Geoposition]).Invoke($null, @($op));
            $task.Wait(2500);
            if ($task.Result) {
              $c = $task.Result.Coordinate.Point.Position;
              Write-Output ($c.Latitude.ToString() + ',' + $c.Longitude.ToString());
            }
          } catch {}
        }
        $w.Stop();
      `.replace(/\r?\n\s*/g, ' ');

      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { timeout: 5000, windowsHide: true }, (err, stdout) => {
        if (err || !stdout || !stdout.trim()) {
          resolve(this.cachedSystemCoords || null);
          return;
        }
        const parts = stdout.trim().split(/[\r\n,]+/).map(s => s.trim()).filter(Boolean);
        if (parts.length >= 2) {
          const lat = parseFloat(parts[0]);
          const lon = parseFloat(parts[1]);
          if (!isNaN(lat) && !isNaN(lon) && (lat !== 0 || lon !== 0)) {
            this.cachedSystemCoords = { lat, lon };
            if (cachePath) {
              try { fs.writeFileSync(cachePath, JSON.stringify(this.cachedSystemCoords), 'utf8'); } catch (_) { }
            }
            resolve({ lat, lon });
            return;
          }
        }
        resolve(this.cachedSystemCoords || null);
      });
    });
  }

  // High-accuracy reverse geocoding from lat/lon to human readable city
  async reverseGeocode(lat, lon) {
    // 1. BigDataCloud free client reverse geocoding (fast, accurate, no auth)
    try {
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
      const res = await this.fetchJson(url);
      if (res && (res.city || res.locality || res.principalSubdivision)) {
        const city = res.city || res.locality || res.principalSubdivision;
        const code = res.countryCode || res.countryName || '';
        return {
          city,
          region: res.principalSubdivision || '',
          country: res.countryName || 'India',
          displayName: `${city}, ${code}`.trim()
        };
      }
    } catch {}

    // 2. OpenStreetMap Nominatim reverse geocode fallback
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
      const res = await this.fetchJson(url);
      if (res && res.address) {
        const addr = res.address;
        const city = addr.city || addr.town || addr.village || addr.suburb || addr.state_district || addr.state || 'Local Area';
        const code = (addr.country_code ? addr.country_code.toUpperCase() : '') || addr.country || '';
        return {
          city,
          region: addr.state || '',
          country: addr.country || 'India',
          displayName: `${city}, ${code}`.trim()
        };
      }
    } catch {}

    return {
      city: 'Local Area',
      region: '',
      country: '',
      displayName: `GPS (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`
    };
  }

  async detectUserLocation(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && this.detectedLocation && (this.detectedLocation.source === 'device' || (now - this.lastLocationDetect < this.locationDetectDuration))) {
      return this.detectedLocation;
    }

    // Priority 1: Windows Native Device Location (Hardware GPS / Wi-Fi Triangulation)
    try {
      const sysCoords = await this.getSystemDeviceLocation();
      if (sysCoords && sysCoords.lat && sysCoords.lon) {
        const geo = await this.reverseGeocode(sysCoords.lat, sysCoords.lon);
        this.detectedLocation = {
          city: geo.city,
          region: geo.region,
          country: geo.country,
          displayName: geo.displayName,
          lat: sysCoords.lat,
          lon: sysCoords.lon,
          timezone: 'auto',
          source: 'device'
        };
        this.lastLocationDetect = now;
        return this.detectedLocation;
      }
    } catch (e) {
      console.warn('[WeatherClient] Device location lookup failed:', e.message);
    }

    // Priority 2: ipwho.is (fast, high-accuracy IP location fallback)
    try {
      const res = await this.fetchJson('https://ipwho.is/');
      if (res && res.success !== false && res.latitude && res.longitude) {
        this.detectedLocation = {
          city: res.city || 'Local Area',
          region: res.region || '',
          country: res.country || 'India',
          displayName: res.city ? `${res.city}, ${res.country_code || res.country || ''}`.trim() : 'Current Location',
          lat: Number(res.latitude),
          lon: Number(res.longitude),
          timezone: res.timezone?.id || 'auto',
          source: 'ip'
        };
        this.lastLocationDetect = now;
        return this.detectedLocation;
      }
    } catch (e) {
      console.warn('[WeatherClient] ipwho.is lookup failed:', e.message);
    }

    // Priority 3: ipapi.co
    try {
      const res = await this.fetchJson('https://ipapi.co/json/');
      if (res && res.latitude && res.longitude) {
        this.detectedLocation = {
          city: res.city || 'Local Area',
          region: res.region || '',
          country: res.country_name || 'India',
          displayName: res.city ? `${res.city}, ${res.country_code || res.country_name || ''}`.trim() : 'Current Location',
          lat: Number(res.latitude),
          lon: Number(res.longitude),
          timezone: res.timezone || 'auto',
          source: 'ip'
        };
        this.lastLocationDetect = now;
        return this.detectedLocation;
      }
    } catch (e) {
      console.warn('[WeatherClient] ipapi.co lookup failed:', e.message);
    }

    // Priority 4: ip-api.com
    try {
      const res = await this.fetchJson('http://ip-api.com/json/');
      if (res && res.status === 'success' && res.lat && res.lon) {
        this.detectedLocation = {
          city: res.city || 'Local Area',
          region: res.regionName || '',
          country: res.country || 'India',
          displayName: res.city ? `${res.city}, ${res.countryCode || res.country || ''}`.trim() : 'Current Location',
          lat: Number(res.lat),
          lon: Number(res.lon),
          timezone: res.timezone || 'auto',
          source: 'ip'
        };
        this.lastLocationDetect = now;
        return this.detectedLocation;
      }
    } catch (e) {
      console.warn('[WeatherClient] ip-api.com lookup failed:', e.message);
    }

    // Priority 5: Fallback default
    this.detectedLocation = {
      city: 'New Delhi',
      region: 'Delhi',
      country: 'India',
      displayName: 'New Delhi, India',
      lat: 28.6139,
      lon: 77.2090,
      timezone: 'Asia/Kolkata',
      source: 'fallback'
    };
    this.lastLocationDetect = now;
    return this.detectedLocation;
  }

  async fetchAirQuality(lat, lon) {
    try {
      const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=european_aqi,us_aqi,pm2_5`;
      const res = await this.fetchJson(url);
      const aqi = res?.current?.us_aqi ?? res?.current?.european_aqi;
      if (aqi != null) {
        let label = 'Good';
        if (aqi > 200) label = 'Very Unhealthy';
        else if (aqi > 150) label = 'Unhealthy';
        else if (aqi > 100) label = 'Poor';
        else if (aqi > 50) label = 'Moderate';
        return `${aqi} ${label}`;
      }
    } catch {}
    return null;
  }

  getConditionFromCode(code) {
    if (code === 0) return { text: 'Clear Sky', icon: 'sun' };
    if (code === 1 || code === 2) return { text: 'Partly Cloudy', icon: 'cloud-sun' };
    if (code === 3) return { text: 'Overcast', icon: 'cloud' };
    if ([45, 48].includes(code)) return { text: 'Foggy', icon: 'fog' };
    if ([51, 53, 55, 61, 63, 65].includes(code)) return { text: 'Rain', icon: 'rain' };
    if ([71, 73, 75, 77].includes(code)) return { text: 'Snow', icon: 'snow' };
    if ([80, 81, 82].includes(code)) return { text: 'Showers', icon: 'rain-heavy' };
    if ([95, 96, 99].includes(code)) return { text: 'Thunderstorm', icon: 'lightning' };
    return { text: 'Clear', icon: 'sun' };
  }

  async getWeather(query) {
    let targetCity = 'Current Location';
    let displayName = 'Current Location';
    let lat = null;
    let lon = null;
    let isAuto = false;
    let forceRefresh = false;
    let locationSource = 'auto';

    if (query && typeof query === 'object' && query.forceRefresh) {
      forceRefresh = true;
    }

    // 1. Direct GPS / coordinate input passed from renderer
    if (query && typeof query === 'object' && query.lat && query.lon) {
      lat = Number(query.lat);
      lon = Number(query.lon);
      if (!query.city || query.city === 'Current Location') {
        const geo = await this.reverseGeocode(lat, lon);
        targetCity = geo.city;
        displayName = geo.displayName;
      } else {
        targetCity = query.city;
        displayName = query.displayName || targetCity;
      }
      isAuto = true;
      locationSource = 'device';
    } else if (!query || query === 'auto' || query === 'current' || query === 'Current Location' || (query && typeof query === 'object' && (query.city === 'auto' || query.type === 'auto'))) {
      // 2. Real user system device location / IP auto-detection
      const loc = await this.detectUserLocation(forceRefresh);
      lat = loc.lat;
      lon = loc.lon;
      targetCity = loc.city;
      displayName = loc.displayName;
      locationSource = loc.source || 'device';
      isAuto = true;
    } else if (typeof query === 'string' || (query && typeof query === 'object' && query.city)) {
      const cityStr = typeof query === 'string' ? query : query.city;
      const trimmed = cityStr.trim();
      if (trimmed === 'auto' || trimmed === 'current') {
        const loc = await this.detectUserLocation(forceRefresh);
        lat = loc.lat;
        lon = loc.lon;
        targetCity = loc.city;
        displayName = loc.displayName;
        locationSource = loc.source || 'device';
        isAuto = true;
      } else if (CITIES[trimmed]) {
        lat = CITIES[trimmed].lat;
        lon = CITIES[trimmed].lon;
        targetCity = trimmed;
        displayName = CITIES[trimmed].label || trimmed;
        locationSource = 'preset';
      } else {
        // Geocode city string via Open-Meteo
        try {
          const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=1&language=en&format=json`;
          const geoRes = await this.fetchJson(geoUrl);
          if (geoRes?.results?.[0]) {
            lat = geoRes.results[0].latitude;
            lon = geoRes.results[0].longitude;
            targetCity = geoRes.results[0].name;
            displayName = `${geoRes.results[0].name}, ${geoRes.results[0].country || ''}`.trim();
            locationSource = 'geocoded';
          }
        } catch {}

        if (!lat || !lon) {
          const loc = await this.detectUserLocation(forceRefresh);
          lat = loc.lat;
          lon = loc.lon;
          targetCity = loc.city;
          displayName = loc.displayName;
          locationSource = loc.source || 'device';
          isAuto = true;
        }
      }
    }

    const now = Date.now();
    const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}`;
    if (!forceRefresh && this.cachedData && this.cachedData.cacheKey === cacheKey && (now - this.lastFetch < this.cacheDuration)) {
      return this.cachedData;
    }

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max&timezone=auto`;

    try {
      const [raw, aqiStr] = await Promise.all([
        this.fetchJson(weatherUrl),
        this.fetchAirQuality(lat, lon)
      ]);

      const current = raw.current || {};
      const daily = raw.daily || {};
      const hourly = raw.hourly || {};
      const cond = this.getConditionFromCode(current.weather_code || 0);

      // Parse Hourly Forecast (Next 8-10 hours in local timezone)
      const hourlyList = [];
      if (Array.isArray(hourly.time) && Array.isArray(hourly.temperature_2m)) {
        let startIdx = 0;
        if (current.time) {
          const curHourStr = String(current.time).slice(0, 13);
          const idx = hourly.time.findIndex(t => String(t).startsWith(curHourStr));
          if (idx !== -1) startIdx = idx;
        }

        for (let i = startIdx; i < Math.min(startIdx + 8, hourly.time.length); i++) {
          const tIso = hourly.time[i];
          const d = new Date(tIso);
          const hourNum = d.getHours();
          const ampm = hourNum >= 12 ? 'PM' : 'AM';
          const h12 = (hourNum % 12) || 12;
          const timeLabel = (i === startIdx) ? 'Now' : `${h12} ${ampm}`;
          const hCond = this.getConditionFromCode(hourly.weather_code?.[i] || 0);

          hourlyList.push({
            time: timeLabel,
            tempC: Math.round(hourly.temperature_2m[i]),
            conditionText: hCond.text,
            conditionIcon: hCond.icon
          });
        }
      }

      // Parse 5-Day Forecast
      const dailyList = [];
      if (Array.isArray(daily.time)) {
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        for (let i = 0; i < Math.min(5, daily.time.length); i++) {
          const d = new Date(daily.time[i] + 'T00:00:00');
          const dayLabel = i === 0 ? 'Today' : (i === 1 ? 'Tomorrow' : dayNames[d.getDay()]);
          const dCond = this.getConditionFromCode(daily.weather_code?.[i] || 0);

          const highVal = daily.temperature_2m_max?.[i];
          const lowVal = daily.temperature_2m_min?.[i];
          dailyList.push({
            day: dayLabel,
            date: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
            highC: highVal != null ? Math.round(highVal) : null,
            lowC: lowVal != null ? Math.round(lowVal) : null,
            conditionText: dCond.text,
            conditionIcon: dCond.icon,
            precipProb: daily.precipitation_probability_max?.[i] ?? 0
          });
        }
      }

      const hasTemp = current.temperature_2m != null;
      const tempC = hasTemp ? Math.round(current.temperature_2m) : null;
      const tempF = hasTemp ? Math.round((current.temperature_2m * 9/5) + 32) : null;
      const feelsLikeC = current.apparent_temperature != null ? Math.round(current.apparent_temperature) : tempC;
      const humidity = current.relative_humidity_2m != null ? current.relative_humidity_2m : null;
      const windKmh = current.wind_speed_10m != null ? Math.round(current.wind_speed_10m) : null;
      const uvMax = daily.uv_index_max?.[0];
      const uvIndex = uvMax != null ? Math.round(uvMax) : null;
      const highVal0 = daily.temperature_2m_max?.[0];
      const lowVal0 = daily.temperature_2m_min?.[0];
      const highC = highVal0 != null ? Math.round(highVal0) : null;
      const lowC = lowVal0 != null ? Math.round(lowVal0) : null;

      const result = {
        city: targetCity,
        displayName: displayName,
        source: locationSource,
        lat,
        lon,
        isAuto,
        tempC,
        tempF,
        feelsLikeC,
        humidity,
        windKmh,
        uvIndex,
        conditionText: cond.text,
        conditionIcon: cond.icon,
        highC,
        lowC,
        hourly: hourlyList,
        daily: dailyList,
        aqi: aqiStr || null,
        timestamp: now,
        cacheKey
      };

      this.currentCity = targetCity;
      this.cachedData = result;
      this.lastFetch = now;
      return result;
    } catch (err) {
      console.warn('[WeatherClient] Failed to fetch live weather:', err.message);
      if (this.cachedData && this.cachedData.cacheKey === cacheKey) {
        return { ...this.cachedData, offline: true };
      }
      return {
        city: targetCity,
        displayName,
        lat,
        lon,
        isAuto,
        tempC: null,
        tempF: null,
        feelsLikeC: null,
        humidity: null,
        windKmh: null,
        uvIndex: null,
        conditionText: 'Offline',
        conditionIcon: 'cloud',
        highC: null,
        lowC: null,
        hourly: [],
        daily: [],
        aqi: null,
        timestamp: now,
        offline: true
      };
    }
  }

  // Open-Meteo Geocoding Search (Identical to NotchPixel WeatherService.SearchAsync)
  async searchCity(name, count = 8) {
    if (!name || typeof name !== 'string') return [];
    // NotchPixel: text.Split(',')[0].Trim()
    const cleanName = name.split(',')[0].trim();
    if (cleanName.length < 2) return [];

    const lang = (Intl.DateTimeFormat().resolvedOptions().locale || 'en').slice(0, 2);
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanName)}&count=${count}&language=${lang}&format=json`;

    try {
      const data = await this.fetchJson(url);
      if (!data || !Array.isArray(data.results)) return [];
      return data.results.map(r => ({
        id: r.id,
        name: r.name,
        latitude: r.latitude,
        longitude: r.longitude,
        elevation: r.elevation || 0,
        country: r.country || '',
        countryCode: r.country_code || '',
        admin1: r.admin1 || '',
        displayName: [r.name, r.admin1, r.country].filter(Boolean).join(', ')
      }));
    } catch (err) {
      console.warn('[WeatherClient] City geocoding search failed:', err.message);
      return [];
    }
  }

  getCities() {
    return Object.keys(CITIES).map(k => ({
      name: k,
      label: CITIES[k].label || k,
      lat: CITIES[k].lat,
      lon: CITIES[k].lon
    }));
  }
}

module.exports = WeatherClient;
