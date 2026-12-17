**Live site:** https://ssanthosh2965-create.github.io/weather-dashboard/

# Weather Dashboard with a Public API

A responsive weather dashboard that fetches live data from the free [Open-Meteo](https://open-meteo.com/) forecast and geocoding APIs (no API key needed).

## Features

- Search for any city and see the current temperature (°C), wind speed (km/h) and conditions
- 5-day forecast shown as responsive cards
- Data fetched with `fetch` and `async/await`, with a loading message while waiting
- Friendly error messages for a city that is not found, no internet connection and server problems
- Last 5 searched cities saved in `localStorage` and shown as quick buttons (they stay after a page refresh)
- Page colours change with the weather (sunny, cloudy, rain, storm, snow, night)
- Mobile-first layout, keyboard friendly, respects the "reduce motion" setting

## Files

- `index.html` - page structure
- `style.css` - mobile-first styles, weather themes and animations
- `script.js` - API requests, error handling, recent searches and rendering

## APIs used

- Geocoding: `https://geocoding-api.open-meteo.com/v1/search`
- Forecast: `https://api.open-meteo.com/v1/forecast`

## Published with

GitHub Pages (Settings, Pages, Deploy from branch, `main`, `/ (root)`).
