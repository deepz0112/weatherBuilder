(function () {
  var form = document.getElementById("weatherForm");
  var pincodeInput = document.getElementById("pincode");
  var messageEl = document.getElementById("message");
  var resultEl = document.getElementById("result");

  var tempEl = document.getElementById("temp");
  var feelsLikeEl = document.getElementById("feelsLike");
  var windEl = document.getElementById("wind");
  var humidityEl = document.getElementById("humidity");
  var conditionEl = document.getElementById("condition");
  var placeNameEl = document.getElementById("placeName");
  var placeMetaEl = document.getElementById("placeMeta");

  function setMessage(text, type) {
    messageEl.textContent = text;
    messageEl.className = "message " + (type || "");
  }

  function showResult(show) {
    resultEl.classList.toggle("hidden", !show);
  }

  function weatherDescription(code) {
    var map = {
      0: "Clear sky",
      1: "Mainly clear",
      2: "Partly cloudy",
      3: "Overcast",
      45: "Fog",
      48: "Fog",
      51: "Light drizzle",
      53: "Moderate drizzle",
      55: "Dense drizzle",
      56: "Freezing drizzle",
      57: "Dense freezing drizzle",
      61: "Slight rain",
      63: "Moderate rain",
      65: "Heavy rain",
      66: "Freezing rain",
      67: "Heavy freezing rain",
      71: "Slight snow fall",
      73: "Moderate snow fall",
      75: "Heavy snow fall",
      77: "Snow grains",
      80: "Slight rain showers",
      81: "Moderate rain showers",
      82: "Violent rain showers",
      85: "Slight snow showers",
      86: "Heavy snow showers",
      95: "Thunderstorm",
      96: "Thunderstorm with slight hail",
      99: "Thunderstorm with heavy hail"
    };
    return map[code] || "Unknown";
  }

  function getWeather(lat, lon) {
    var url =
      "https://api.open-meteo.com/v1/forecast" +
      "?latitude=" + lat +
      "&longitude=" + lon +
      "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code" +
      "&timezone=auto";

    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("Weather API failed");
      return res.json();
    });
  }

  function reverseGeocode(lat, lon) {
    var url =
      "https://nominatim.openstreetmap.org/reverse?format=jsonv2" +
      "&lat=" + encodeURIComponent(lat) +
      "&lon=" + encodeURIComponent(lon) +
      "&addressdetails=1";

    return fetch(url, {
      headers: {
        "Accept": "application/json"
      }
    }).then(function (res) {
      if (!res.ok) throw new Error("Reverse geocoding failed");
      return res.json();
    });
  }

  function getPincodeCoordinates(pincode) {
    return fetch("https://api.postalpincode.in/pincode/" + encodeURIComponent(pincode))
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        if (!data[0] || data[0].Status !== "Success" || !data[0].PostOffice || !data[0].PostOffice.length) {
          throw new Error("Invalid pincode");
        }

        var place = data[0].PostOffice[0];
        var query = place.District + ", " + place.State + ", India";

        return fetch(
          "https://geocoding-api.open-meteo.com/v1/search?name=" +
            encodeURIComponent(query) +
            "&count=1&language=en&format=json"
        ).then(function (res) {
          if (!res.ok) throw new Error("Geocoding failed");
          return res.json();
        }).then(function (geo) {
          if (!geo.results || !geo.results.length) {
            throw new Error("Coordinates not found");
          }

          return {
            latitude: geo.results[0].latitude,
            longitude: geo.results[0].longitude,
            placeLabel: place.Name || geo.results[0].name,
            metaLabel: (place.District || geo.results[0].admin2 || "") + ", " + (place.State || geo.results[0].admin1 || "")
          };
        });
      });
  }

  function getDeviceLocation() {
    return new Promise(function (resolve, reject) {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported in this browser"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        function (position) {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
        },
        function () {
          reject(new Error("Location permission denied"));
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  }

  function updateUI(placeLabel, metaLabel, weatherData) {
    var current = weatherData.current;

    placeNameEl.textContent = placeLabel || "Current location";
    placeMetaEl.textContent = metaLabel || "";

    tempEl.textContent = current.temperature_2m + "°C";
    feelsLikeEl.textContent = current.apparent_temperature + "°C";
    windEl.textContent = current.wind_speed_10m + " km/h";
    humidityEl.textContent = current.relative_humidity_2m + "%";
    conditionEl.textContent = weatherDescription(current.weather_code);

    setMessage("Weather loaded successfully", "success");
    showResult(true);
  }

  function loadWeatherByCoords(coords, placeLabel, metaLabel) {
    return getWeather(coords.latitude, coords.longitude).then(function (weatherData) {
      updateUI(placeLabel, metaLabel, weatherData);
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var pincode = pincodeInput.value.trim();

    showResult(false);
    setMessage("Fetching weather...", "loading");

    if (pincode) {
      if (!/^\d{6}$/.test(pincode)) {
        setMessage("Enter a valid 6-digit pincode", "error");
        return;
      }

      getPincodeCoordinates(pincode)
        .then(function (data) {
          return loadWeatherByCoords(
            { latitude: data.latitude, longitude: data.longitude },
            data.placeLabel,
            data.metaLabel
          );
        })
        .catch(function (err) {
          setMessage(err.message || "Something went wrong", "error");
        });

      return;
    }

    getDeviceLocation()
      .then(function (coords) {
        return reverseGeocode(coords.latitude, coords.longitude).then(function (geo) {
          var address = geo.address || {};
          var pincodeText = address.postcode ? "Pincode: " + address.postcode : "Current location";
          var metaText = [
            address.city || address.town || address.village || address.suburb || "",
            address.state || "",
            address.country || ""
          ].filter(Boolean).join(", ");

          return loadWeatherByCoords(coords, pincodeText, metaText);
        });
      })
      .catch(function (err) {
        setMessage(err.message || "Could not get device location", "error");
      });
  });
})();