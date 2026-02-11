let riskChart = null; // Global variable to track the chart instance

// 1. Enhanced Map Initialization with Layer Toggles
function initMap() {
  const street = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    { attribution: "© OSM" },
  );
  const satellite = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      attribution: "Tiles &copy; Esri",
    },
  );

  map = L.map("map", {
    center: [20.5937, 78.9629],
    zoom: 5,
    layers: [street],
  });

  const baseMaps = { "Street View": street, "Satellite View": satellite };
  L.control.layers(baseMaps).addTo(map);

  addStateMarkers();
}

// 2. Function to Render Visual Charts
function renderChart(counts, national) {
  const ctx = document.getElementById("riskChart").getContext("2d");
  document.getElementById("chartContainer").style.display = "block";

  if (riskChart) riskChart.destroy(); // Clear old chart

  riskChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["High", "Medium", "Low"],
      datasets: [
        {
          label: "State Counts",
          data: [counts.high, counts.medium, counts.low],
          backgroundColor: ["#ff4d4d", "#ffa500", "#2f8f5b"],
        },
        {
          label: "National Avg",
          data: [national.avg_high, national.avg_med, national.avg_low],
          type: "line",
          borderColor: "#333",
          fill: false,
        },
      ],
    },
    options: { responsive: true, plugins: { legend: { position: "bottom" } } },
  });
}

// 3. Search functionality for the dropdown
document.getElementById("stateSearch").addEventListener("input", (e) => {
  const filter = e.target.value.toLowerCase();
  const select = document.getElementById("stateSelect");
  Array.from(select.options).forEach((option) => {
    option.style.display = option.text.toLowerCase().includes(filter)
      ? ""
      : "none";
  });
});

// 4. Update the Analyze Button click logic
document.getElementById("analyzeBtn").addEventListener("click", () => {
  const selectedState = document.getElementById("stateSelect").value;
  if (!selectedState) return;

  fetch(
    `http://localhost:5000/api/risk?state=${encodeURIComponent(selectedState)}`,
  )
    .then((res) => res.json())
    .then((data) => {
      // Display AI recommendation and textual data
      document.getElementById("riskResult").innerHTML = `
                <div style="background:white; padding:15px; border-radius:10px; margin-top:15px; box-shadow:0 4px 6px rgba(0,0,0,0.1);">
                    <h4 style="color:var(--primary)">${data.state} Analysis</h4>
                    <p><strong>Status:</strong> ${data.assessment}</p>
                    <p style="font-size:0.85em; color:#666;"><strong>DSS Suggestion:</strong> ${data.recommendation}</p>
                </div>
            `;

      // Pan Map to state
      updateMapForState(selectedState);

      // Render Chart
      renderChart(data.raw_counts, data.national_avg);
    });
});

// 5. Sync State Cards to Map
document.querySelectorAll(".state-card").forEach((card) => {
  card.addEventListener("click", () => {
    const stateName = card.querySelector("h3").innerText;
    document.getElementById("stateSelect").value = stateName;
    document.getElementById("analyzeBtn").click();
  });
});
