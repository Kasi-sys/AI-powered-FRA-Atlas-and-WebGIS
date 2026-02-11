
let map;
let markers = [];
let stateLayers = {}; 
const stateCoords = {
  "Madhya Pradesh": [22.9734, 78.6569],
  Tripura: [23.9408, 91.9882],
  Odisha: [20.9517, 85.0985],
  Telangana: [18.1124, 79.0193],
};

function initMap() {
  map = L.map("map").setView([20.5937, 78.9629], 5);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors",
  }).addTo(map);
  fetch("states.geojson")
    .then((response) => response.json())
    .then((data) => {
      L.geoJSON(data, {
        style: function (feature) {
          const stateName = feature.properties.state_name;
          const displayName = stateName
            .split(" ")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");
          const data = getStateData(displayName);
          let fillColor = "#cccccc"; // default gray
          if (data) {
            fillColor = getRiskColor(data.risk);
          }
          return {
            color: "#333",
            weight: 1,
            fillColor: fillColor,
            fillOpacity: 0.5,
          };
        },
        onEachFeature: (feature, layer) => {
          const stateName = feature.properties.state_name;
          const displayName = stateName
            .split(" ")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");
          stateLayers[displayName] = layer;
        },
      }).addTo(map);
    })
    .catch((error) => console.error("Error loading GeoJSON:", error));
  addStateMarkers();
}

function addStateMarkers() {
  Object.keys(stateCoords).forEach((state) => {
    const data = getStateData(state);
    if (data) {
      const marker = L.circleMarker(stateCoords[state], {
        color: getRiskColor(data.risk),
        fillColor: getRiskColor(data.risk),
        fillOpacity: 0.7,
        radius: 10,
      }).addTo(map);

      marker.bindPopup(
        `<b>${state}</b><br>Risk: ${data.risk}<br>Success Rate: ${data.successRate}%`,
      );
      markers.push(marker);
    }
  });
}

function updateMapForState(stateName) {
  const data = getStateData(stateName);
  if (data && stateCoords[stateName]) {
    map.setView(stateCoords[stateName], 7);
  }
}

function populateStateSelect() {
  const select = document.getElementById("stateSelect");
  const states = getAllStates();
  states.forEach((state) => {
    const option = document.createElement("option");
    option.value = state;
    option.textContent = state;
    select.appendChild(option);
  });

  select.addEventListener("change", (event) => {
    const selectedState = event.target.value;
    const riskResult = document.getElementById("riskResult");
    if (!selectedState) {
      riskResult.innerHTML = "";
      Object.values(stateLayers).forEach((layer) =>
        layer.setStyle({ color: "#333", weight: 1, fillOpacity: 0.1 }),
      );
      return;
    }

    fetch(
      `http://localhost:5000/api/risk?state=${encodeURIComponent(selectedState)}`,
    )
      .then((response) => response.json())
      .then((data) => {
        if (data.error) {
          riskResult.innerHTML = `<p>Error: ${data.error}</p>`;
        } else {
          const risk = data.assessment.replace(" Risk", ""); // "Medium Risk" -> "Medium"
          const total =
            data.raw_counts.low + data.raw_counts.medium + data.raw_counts.high;
          const successRate = Math.round(
            ((data.raw_counts.low + data.raw_counts.medium) / total) * 100,
          );
          riskResult.innerHTML = `<p><strong>${data.state}</strong>: Risk Level - ${risk}, Success Rate - ${successRate}%</p>`;
          updateMapForState(selectedState);
          Object.values(stateLayers).forEach((layer) =>
            layer.setStyle({ color: "#333", weight: 1, fillOpacity: 0.1 }),
          );
          if (stateLayers[selectedState]) {
            stateLayers[selectedState].setStyle({
              color: "#ff0000",
              weight: 3,
              fillOpacity: 0.3,
            });
          }
        }
      })
      .catch((error) => {
        riskResult.innerHTML = `<p>Error fetching data: ${error.message}</p>`;
      });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initMap();
  populateStateSelect();
  document.getElementById("analyzeBtn").addEventListener("click", () => {
    const selectedState = document.getElementById("stateSelect").value;
    const riskResult = document.getElementById("riskResult");

    if (!selectedState) {
      riskResult.innerHTML = `<p style="color: #dc3545;">Please select a state first.</p>`;
      return;
    }

    riskResult.innerHTML = `<p>Analyzing ${selectedState}...</p>`;

    fetch(
      `http://localhost:5000/api/risk?state=${encodeURIComponent(selectedState)}`,
    )
      .then((response) => response.json())
      .then((data) => {
        if (data.error) {
          riskResult.innerHTML = `<p style="color: #dc3545;">Error: ${data.error}</p>`;
        } else {
          const risk = data.assessment.replace(" Risk", "");
          riskResult.innerHTML = `
            <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 10px;">
              <h4 style="margin: 0 0 10px 0; color: #007bff;">AI Analysis Result for ${data.state}</h4>
              <p><strong>Risk Level:</strong> ${risk}</p>
              <div style="margin-top: 10px;">
                <p><strong>Raw Data:</strong></p>
                <ul style="margin: 5px 0; padding-left: 20px;">
                  <li>High Risk: ${data.raw_counts.high}</li>
                  <li>Medium Risk: ${data.raw_counts.medium}</li>
                  <li>Low Risk: ${data.raw_counts.low}</li>
                </ul>
              </div>
            </div>
          `;
        }
      })
      .catch((error) => {
        riskResult.innerHTML = `<p style="color: #dc3545;">Error fetching data: ${error.message}</p>`;
      });
  });
});

function toggleFRA(card) {
  const panel = card.querySelector(".fra-content");

  document.querySelectorAll(".fra-content").forEach((el) => {
    if (el !== panel) el.style.maxHeight = null;
  });

  panel.style.maxHeight
    ? (panel.style.maxHeight = null)
    : (panel.style.maxHeight = panel.scrollHeight + "px");
}
window.addEventListener("load", () => {
  document.querySelectorAll(".fade-up").forEach((el, i) => {
    setTimeout(() => {
      el.classList.add("show");
    }, i * 120);
  });
});
