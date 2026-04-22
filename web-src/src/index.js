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

  function getCoordinatesFromPincode(pincode) {
    var url = "https://nominatim.openstreetmap.org/search?postalcode=" +
      encodeURIComponent(pincode) +
      "&country=India&format=jsonv2&limit=1";

    return fetch(url, {
      headers: {
        "Accept": "application/json"
      }
    })
      .then(function (res) {
        if (!res.ok) throw new Error("Failed to fetch coordinates");
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.length) {
          throw new Error("No coordinates found for this pincode");
        }

        return {
          latitude: parseFloat(data[0].lat),
          longitude: parseFloat(data[0].lon)
        };
      });
  }

  // NEW: get current location pincode
  function getPincodeFromCurrentLocation() {
    return new Promise(function (resolve, reject) {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by this browser"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        function (position) {
          var lat = position.coords.latitude;
          var lon = position.coords.longitude;

          var url =
            "https://nominatim.openstreetmap.org/reverse?lat=" +
            lat +
            "&lon=" +
            lon +
            "&format=jsonv2";

          fetch(url, {
            headers: {
              "Accept": "application/json"
            }
          })
            .then(function (res) {
              if (!res.ok) throw new Error("Failed to fetch current location pincode");
              return res.json();
            })
            .then(function (data) {
              var postcode = data && data.address && data.address.postcode;
              if (!postcode) {
                throw new Error("Could not find pincode for current location");
              }
              resolve(postcode);
            })
            .catch(reject);
        },
        function () {
          reject(new Error("Location access denied"));
        }
      );
    });
  }

  function getWeather(lat, lon) {
    var url =
      "https://api.open-meteo.com/v1/forecast?latitude=" +
      lat +
      "&longitude=" +
      lon +
      "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto";

    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("Failed to fetch weather");
      return res.json();
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var pincode = pincodeInput.value.trim();

    setMessage("Fetching weather...", "loading");
    showResult(false);

    var pincodePromise = pincode
      ? Promise.resolve(pincode)
      : getPincodeFromCurrentLocation();

    pincodePromise
      .then(function (finalPincode) {
        return getCoordinatesFromPincode(finalPincode);
      })
      .then(function (coords) {
        return getWeather(coords.latitude, coords.longitude).then(function (weatherData) {
          return {
            coords: coords,
            weatherData: weatherData
          };
        });
      })
      .then(function (data) {
        var current = data.weatherData.current;

        tempEl.textContent = current.temperature_2m + "°C";
        feelsLikeEl.textContent = current.apparent_temperature + "°C";
        windEl.textContent = current.wind_speed_10m + " km/h";
        humidityEl.textContent = current.relative_humidity_2m + "%";
        conditionEl.textContent = weatherDescription(current.weather_code);

        setMessage("Weather loaded successfully", "success");
        showResult(true);
      })
      .catch(function (err) {
        setMessage(err.message || "Something went wrong", "error");
        showResult(false);
      });
  });
})();