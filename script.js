(function () {
  "use strict";

  var GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
  var WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
  var STORAGE_KEY = "weather-dashboard-recent";
  var MAX_RECENT = 5;

  // Page elements
  var form = document.getElementById("search-form");
  var cityInput = document.getElementById("city-input");
  var recentSection = document.getElementById("recent-section");
  var recentList = document.getElementById("recent-list");
  var statusBox = document.getElementById("status");
  var currentSection = document.getElementById("current-section");
  var forecastSection = document.getElementById("forecast-section");
  var placeName = document.getElementById("place-name");
  var tempEl = document.getElementById("temp");
  var windEl = document.getElementById("wind");
  var conditionsEl = document.getElementById("conditions");
  var currentIcon = document.getElementById("current-icon");
  var forecastList = document.getElementById("forecast-list");

  var latestRequest = 0;

  // Emoji icons (written as escapes so the file works with any encoding)
  var SUN = "\u2600\uFE0F";
  var MOON = "\uD83C\uDF19";
  var MOSTLY_SUN = "\uD83C\uDF24\uFE0F";
  var PARTLY = "\u26C5";
  var CLOUD = "\u2601\uFE0F";
  var FOG = "\uD83C\uDF2B\uFE0F";
  var SHOWER = "\uD83C\uDF26\uFE0F";
  var RAIN = "\uD83C\uDF27\uFE0F";
  var SNOW = "\uD83C\uDF28\uFE0F";
  var STORM = "\u26C8\uFE0F";
  var WARNING = "\u26A0 ";

  // Open-Meteo weather codes: [icon, description, colour theme]
  var CODES = {
    0: [SUN, "Clear sky", "sunny"],
    1: [MOSTLY_SUN, "Mainly clear", "sunny"],
    2: [PARTLY, "Partly cloudy", "cloudy"],
    3: [CLOUD, "Overcast", "cloudy"],
    45: [FOG, "Fog", "cloudy"],
    48: [FOG, "Freezing fog", "cloudy"],
    51: [SHOWER, "Light drizzle", "rain"],
    53: [SHOWER, "Drizzle", "rain"],
    55: [SHOWER, "Heavy drizzle", "rain"],
    56: [RAIN, "Freezing drizzle", "rain"],
    57: [RAIN, "Heavy freezing drizzle", "rain"],
    61: [RAIN, "Light rain", "rain"],
    63: [RAIN, "Rain", "rain"],
    65: [RAIN, "Heavy rain", "rain"],
    66: [RAIN, "Freezing rain", "rain"],
    67: [RAIN, "Heavy freezing rain", "rain"],
    71: [SNOW, "Light snow", "snow"],
    73: [SNOW, "Snow", "snow"],
    75: [SNOW, "Heavy snow", "snow"],
    77: [SNOW, "Snow grains", "snow"],
    80: [SHOWER, "Light rain showers", "rain"],
    81: [RAIN, "Rain showers", "rain"],
    82: [RAIN, "Violent rain showers", "rain"],
    85: [SNOW, "Light snow showers", "snow"],
    86: [SNOW, "Heavy snow showers", "snow"],
    95: [STORM, "Thunderstorm", "storm"],
    96: [STORM, "Thunderstorm with hail", "storm"],
    99: [STORM, "Thunderstorm with heavy hail", "storm"]
  };

  function describe(code, isDay) {
    var entry = CODES[code] || [CLOUD, "Unknown conditions", "default"];
    var result = { icon: entry[0], text: entry[1], theme: entry[2] };
    // At night, clear skies get a moon and the dark theme
    if (isDay === 0) {
      if (code === 0 || code === 1) {
        result.icon = MOON;
        result.text = code === 0 ? "Clear night" : "Mainly clear night";
      }
      if (result.theme === "sunny" || result.theme === "cloudy") {
        result.theme = "night";
      }
    }
    return result;
  }

  // ---------- Status messages ----------
  function showStatus(message, type) {
    statusBox.className = "status status--" + type;
    statusBox.textContent = message;
    statusBox.hidden = false;
  }

  function hideStatus() {
    statusBox.hidden = true;
    statusBox.textContent = "";
  }

  function hideResults() {
    currentSection.hidden = true;
    forecastSection.hidden = true;
  }

  // ---------- Recent searches (localStorage) ----------
  function loadRecent() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      return list
        .filter(function (item) {
          return typeof item === "string" && item.length > 0;
        })
        .slice(0, MAX_RECENT);
    } catch (err) {
      return [];
    }
  }

  function saveRecent(name) {
    var list = loadRecent().filter(function (item) {
      return item.toLowerCase() !== name.toLowerCase();
    });
    list.unshift(name);
    list = list.slice(0, MAX_RECENT);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (err) {
      // Storage may be blocked; the app still works without it.
    }
  }

  function renderRecent() {
    var list = loadRecent();
    recentList.textContent = "";
    list.forEach(function (name) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "recent-btn";
      button.textContent = name;
      recentList.appendChild(button);
    });
    recentSection.hidden = list.length === 0;
  }

  // ---------- Fetching ----------
  async function getJson(url) {
    var response = await fetch(url);
    if (!response.ok) {
      var error = new Error("HTTP " + response.status);
      error.code = "http";
      throw error;
    }
    return response.json();
  }

  function friendlyError(err, query) {
    if (err && err.code === "notfound") {
      return WARNING + "We could not find \"" + query + "\". Please check the spelling and try again.";
    }
    if (!navigator.onLine || (err && err.name === "TypeError")) {
      return WARNING + "No internet connection. Please check your network and try again.";
    }
    return WARNING + "The weather service is not responding right now. Please try again later.";
  }

  async function searchCity(query) {
    latestRequest += 1;
    var requestId = latestRequest;

    hideResults();
    showStatus("Loading weather...", "loading");

    try {
      var geo = await getJson(
        GEO_URL + "?name=" + encodeURIComponent(query) + "&count=1&language=en&format=json"
      );
      if (requestId !== latestRequest) return;

      if (!geo.results || geo.results.length === 0) {
        var notFound = new Error("City not found");
        notFound.code = "notfound";
        throw notFound;
      }

      var place = geo.results[0];
      var data = await getJson(
        WEATHER_URL +
          "?latitude=" + place.latitude +
          "&longitude=" + place.longitude +
          "&current=temperature_2m,wind_speed_10m,weather_code,is_day" +
          "&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max" +
          "&timezone=auto&forecast_days=5&temperature_unit=celsius&wind_speed_unit=kmh"
      );
      if (requestId !== latestRequest) return;

      render(place, data);
      saveRecent(place.name);
      renderRecent();
      showStatus("Showing weather for " + placeLabel(place) + ".", "info");
    } catch (err) {
      if (requestId !== latestRequest) return;
      showStatus(friendlyError(err, query), "error");
    }
  }

  // ---------- Rendering ----------
  function placeLabel(place) {
    return place.country ? place.name + ", " + place.country : place.name;
  }

  function makeEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function dayLabels(dateString, index) {
    var date = new Date(dateString + "T00:00:00");
    var weekday = date.toLocaleDateString("en-US", { weekday: "short" });
    var short = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    return { day: index === 0 ? "Today" : weekday, date: short };
  }

  function render(place, data) {
    var current = data.current;
    var info = describe(current.weather_code, current.is_day);

    placeName.textContent = placeLabel(place);
    tempEl.textContent = Math.round(current.temperature_2m);
    windEl.textContent = Math.round(current.wind_speed_10m);
    conditionsEl.textContent = info.text;
    currentIcon.textContent = info.icon;
    document.body.setAttribute("data-theme", info.theme);

    forecastList.textContent = "";
    var daily = data.daily;
    for (var i = 0; i < daily.time.length && i < 5; i += 1) {
      var dayInfo = describe(daily.weather_code[i], 1);
      var labels = dayLabels(daily.time[i], i);

      var card = makeEl("li", "card");
      card.appendChild(makeEl("p", "card-day", labels.day));
      card.appendChild(makeEl("p", "card-date", labels.date));

      var icon = makeEl("p", "card-icon", dayInfo.icon);
      icon.setAttribute("aria-hidden", "true");
      card.appendChild(icon);

      card.appendChild(makeEl("p", "card-desc", dayInfo.text));
      card.appendChild(makeEl("p", "card-temp", "High " + Math.round(daily.temperature_2m_max[i]) + " \u00B0C"));
      card.appendChild(makeEl("p", "card-temp", "Low " + Math.round(daily.temperature_2m_min[i]) + " \u00B0C"));
      card.appendChild(makeEl("p", "card-wind", "Wind " + Math.round(daily.wind_speed_10m_max[i]) + " km/h"));

      forecastList.appendChild(card);
    }

    currentSection.hidden = false;
    forecastSection.hidden = false;
  }

  // ---------- Events ----------
  cityInput.setAttribute("aria-describedby", "status");

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var query = cityInput.value.trim().replace(/\s+/g, " ").slice(0, 100);

    if (query === "") {
      hideResults();
      cityInput.setAttribute("aria-invalid", "true");
      showStatus(WARNING + "Please type a city name.", "error");
      cityInput.focus();
      return;
    }

    cityInput.removeAttribute("aria-invalid");
    searchCity(query);
  });

  cityInput.addEventListener("input", function () {
    cityInput.removeAttribute("aria-invalid");
  });

  recentList.addEventListener("click", function (event) {
    var button = event.target.closest("button");
    if (!button) return;
    cityInput.value = button.textContent;
    cityInput.removeAttribute("aria-invalid");
    searchCity(button.textContent);
  });

  renderRecent();
})();
