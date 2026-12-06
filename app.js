// State Management
const state = {
  unit: 'celsius', // 'celsius' | 'fahrenheit'
  lastWeatherPayload: null,
  lastGeoPayload: null,
};

// WMO Weather Interpretation Code Mapping
const WMO_CODES = {
  0: { label: 'Clear Sky', icon: '☀️', theme: 'theme-clear' },
  1: { label: 'Mainly Clear', icon: '🌤️', theme: 'theme-clear' },
  2: { label: 'Partly Cloudy', icon: '⛅', theme: 'theme-cloudy' },
  3: { label: 'Overcast', icon: '☁️', theme: 'theme-cloudy' },
  45: { label: 'Foggy', icon: '🌫️', theme: 'theme-cloudy' },
  48: { label: 'Depositing Rime Fog', icon: '🌫️', theme: 'theme-cloudy' },
  51: { label: 'Light Drizzle', icon: '🌦️', theme: 'theme-rain' },
  53: { label: 'Moderate Drizzle', icon: '🌦️', theme: 'theme-rain' },
  55: { label: 'Dense Drizzle', icon: '🌧️', theme: 'theme-rain' },
  61: { label: 'Slight Rain', icon: '🌧️', theme: 'theme-rain' },
  63: { label: 'Moderate Rain', icon: '🌧️', theme: 'theme-rain' },
  65: { label: 'Heavy Rain', icon: '⛈️', theme: 'theme-rain' },
  71: { label: 'Slight Snowfall', icon: '🌨️', theme: 'theme-snow' },
  73: { label: 'Moderate Snowfall', icon: '❄️', theme: 'theme-snow' },
  75: { label: 'Heavy Snowfall', icon: '❄️', theme: 'theme-snow' },
  80: { label: 'Rain Showers', icon: '🌦️', theme: 'theme-rain' },
  81: { label: 'Moderate Rain Showers', icon: '🌧️', theme: 'theme-rain' },
  82: { label: 'Violent Rain Showers', icon: '⛈️', theme: 'theme-storm' },
  95: { label: 'Thunderstorm', icon: '⛈️', theme: 'theme-storm' },
  96: { label: 'Thunderstorm with Hail', icon: '⛈️', theme: 'theme-storm' },
  99: { label: 'Heavy Hail Thunderstorm', icon: '⛈️', theme: 'theme-storm' },
};

// DOM References
const elements = {
  body: document.getElementById('app-body'),
  searchForm: document.getElementById('search-form'),
  cityInput: document.getElementById('city-input'),
  errorBanner: document.getElementById('error-banner'),
  errorTitle: document.getElementById('error-title'),
  errorMessage: document.getElementById('error-message'),
  dismissError: document.getElementById('dismiss-error'),
  loadingSkeleton: document.getElementById('loading-skeleton'),
  dashboardContent: document.getElementById('dashboard-content'),
  cityName: document.getElementById('city-name'),
  locationCoords: document.getElementById('location-coords'),
  localTime: document.getElementById('local-time'),
  weatherIcon: document.getElementById('weather-icon-container'),
  currentTemp: document.getElementById('current-temp'),
  tempUnitLabel: document.getElementById('temp-unit-label'),
  weatherCondition: document.getElementById('weather-condition'),
  apparentTemp: document.getElementById('apparent-temp'),
  humidityVal: document.getElementById('humidity-val'),
  windSpeed: document.getElementById('wind-speed'),
  windCompass: document.getElementById('wind-compass'),
  pressureVal: document.getElementById('pressure-val'),
  forecastGrid: document.getElementById('forecast-grid'),
  unitCBtn: document.getElementById('unit-c'),
  unitFBtn: document.getElementById('unit-f'),
  jsonViewer: document.getElementById('json-viewer'),
  toggleJsonBtn: document.getElementById('toggle-json-btn'),
  copyJsonBtn: document.getElementById('copy-json-btn'),
};

// Helper: Convert Celsius to Fahrenheit if needed
function formatTemp(celsiusValue) {
  if (state.unit === 'fahrenheit') {
    return Math.round((celsiusValue * 9) / 5 + 32);
  }
  return Math.round(celsiusValue);
}

// Helper: Toggle UI Loading State
function setLoading(isLoading) {
  if (isLoading) {
    elements.loadingSkeleton.classList.remove('hidden');
    elements.dashboardContent.classList.add('opacity-40', 'pointer-events-none');
  } else {
    elements.loadingSkeleton.classList.add('hidden');
    elements.dashboardContent.classList.remove('opacity-40', 'pointer-events-none');
  }
}

// Helper: Display Error Banner
function showError(title, message) {
  elements.errorTitle.textContent = title;
  elements.errorMessage.textContent = message;
  elements.errorBanner.classList.remove('hidden');
}

function hideError() {
  elements.errorBanner.classList.add('hidden');
}

// Stage 1: Fetch Coordinates from Open-Meteo Geocoding REST API
async function fetchCityCoordinates(cityName) {
  const endpoint = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`;
  const response = await fetch(endpoint);

  if (!response.ok) {
    throw new Error(`Geocoding API HTTP Error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error(`No matching location found for "${cityName}". Please check spelling and try again.`);
  }

  return data.results[0];
}

// Stage 2: Fetch Live Telemetry & 5-Day Forecast from Open-Meteo Forecast API
async function fetchWeatherTelemetry(latitude, longitude) {
  const params = new URLSearchParams({
    latitude: latitude.toString(),
    longitude: longitude.toString(),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    timezone: 'auto',
    forecast_days: '5',
  });

  const endpoint = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const response = await fetch(endpoint);

  if (!response.ok) {
    throw new Error(`Weather Telemetry HTTP Error: ${response.status} ${response.statusText}`);
  }

  return await response.json();
}

// Render Weather UI from Parsed JSON Objects
function renderDashboard() {
  const geo = state.lastGeoPayload;
  const weather = state.lastWeatherPayload;
  if (!geo || !weather) return;

  const current = weather.current;
  const daily = weather.daily;
  const weatherMeta = WMO_CODES[current.weather_code] || { label: 'Variable Conditions', icon: '🌡️', theme: 'theme-clear' };

  // Update Background Theme
  elements.body.className = `text-slate-100 min-h-screen transition-colors duration-700 ${weatherMeta.theme}`;

  // Location & Metadata
  const regionParts = [geo.name, geo.admin1, geo.country].filter(Boolean);
  elements.cityName.textContent = regionParts.join(', ');
  elements.locationCoords.textContent = `${Math.abs(geo.latitude).toFixed(2)}°${geo.latitude >= 0 ? 'N' : 'S'}, ${Math.abs(geo.longitude).toFixed(2)}°${geo.longitude >= 0 ? 'E' : 'W'}`;
  elements.localTime.textContent = `Timezone: ${weather.timezone} • Last Observation: ${current.time.replace('T', ' ')}`;

  // Primary Telemetry
  elements.weatherIcon.textContent = weatherMeta.icon;
  elements.currentTemp.textContent = formatTemp(current.temperature_2m);
  elements.tempUnitLabel.textContent = state.unit === 'celsius' ? '°C' : '°F';
  elements.weatherCondition.textContent = weatherMeta.label;

  // Secondary Metrics
  elements.apparentTemp.textContent = `${formatTemp(current.apparent_temperature)}°`;
  elements.humidityVal.textContent = `${current.relative_humidity_2m}%`;
  elements.windSpeed.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  elements.windCompass.style.transform = `rotate(${current.wind_direction_10m}deg)`;
  elements.pressureVal.textContent = `${Math.round(current.surface_pressure)} hPa`;

  // Render 5-Day Forecast Cards
  elements.forecastGrid.innerHTML = '';
  for (let i = 0; i < daily.time.length; i++) {
    const dateObj = new Date(daily.time[i] + 'T00:00:00');
    const dayLabel = i === 0 ? 'Today' : dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const dayMeta = WMO_CODES[daily.weather_code[i]] || { label: 'Clear', icon: '🌤️' };
    const maxTemp = formatTemp(daily.temperature_2m_max[i]);
    const minTemp = formatTemp(daily.temperature_2m_min[i]);

    const card = document.createElement('div');
    card.className = 'p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center text-center hover:bg-white/10 transition';
    card.innerHTML = `
      <span class="text-xs font-semibold text-slate-300">${dayLabel}</span>
      <span class="text-3xl my-2">${dayMeta.icon}</span>
      <span class="text-xs text-slate-400 mb-2 line-clamp-1">${dayMeta.label}</span>
      <div class="flex items-center gap-2 text-sm font-bold">
        <span class="text-white">${maxTemp}°</span>
        <span class="text-slate-400 font-normal">${minTemp}°</span>
      </div>
    `;
    elements.forecastGrid.appendChild(card);
  }

  // Update Raw JSON Inspector
  const combinedPayload = {
    geocoding_response: geo,
    forecast_response: weather,
  };
  elements.jsonViewer.textContent = JSON.stringify(combinedPayload, null, 2);
}

// Orchestrate Async Pipeline
async function loadCityWeather(cityName) {
  if (!cityName || !cityName.trim()) {
    showError('Invalid Input', 'Please enter a valid city name to search.');
    return;
  }

  hideError();
  setLoading(true);

  try {
    const geoData = await fetchCityCoordinates(cityName.trim());
    const weatherData = await fetchWeatherTelemetry(geoData.latitude, geoData.longitude);

    state.lastGeoPayload = geoData;
    state.lastWeatherPayload = weatherData;
    renderDashboard();
  } catch (error) {
    console.error('Weather Pipeline Error:', error);
    showError('Failed to Retrieve Weather Data', error.message || 'A network error occurred while contacting Open-Meteo.');
  } finally {
    setLoading(false);
  }
}

// Event Listeners
elements.searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  loadCityWeather(elements.cityInput.value);
});

document.querySelectorAll('.quick-city').forEach((btn) => {
  btn.addEventListener('click', () => {
    const city = btn.getAttribute('data-city');
    elements.cityInput.value = city;
    loadCityWeather(city);
  });
});

elements.unitCBtn.addEventListener('click', () => {
  if (state.unit === 'celsius') return;
  state.unit = 'celsius';
  elements.unitCBtn.className = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 transition cursor-pointer';
  elements.unitFBtn.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white transition cursor-pointer';
  renderDashboard();
});

elements.unitFBtn.addEventListener('click', () => {
  if (state.unit === 'fahrenheit') return;
  state.unit = 'fahrenheit';
  elements.unitFBtn.className = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 transition cursor-pointer';
  elements.unitCBtn.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white transition cursor-pointer';
  renderDashboard();
});

elements.dismissError.addEventListener('click', hideError);

elements.toggleJsonBtn.addEventListener('click', () => {
  const isHidden = elements.jsonViewer.classList.contains('hidden');
  elements.jsonViewer.classList.toggle('hidden');
  elements.toggleJsonBtn.textContent = isHidden ? 'Hide Payload' : 'Show Payload';
});

elements.copyJsonBtn.addEventListener('click', async () => {
  if (!elements.jsonViewer.textContent) return;
  try {
    await navigator.clipboard.writeText(elements.jsonViewer.textContent);
    const originalText = elements.copyJsonBtn.textContent;
    elements.copyJsonBtn.textContent = 'Copied!';
    setTimeout(() => {
      elements.copyJsonBtn.textContent = originalText;
    }, 1500);
  } catch (err) {
    showError('Clipboard Error', 'Unable to copy JSON payload to clipboard.');
  }
});

// Initialize Default City on Load
document.addEventListener('DOMContentLoaded', () => {
  loadCityWeather('Kolkata');
});
