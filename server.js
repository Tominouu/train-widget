const express = require("express");
const fetch = require("node-fetch");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.static(__dirname));

const API_KEY = "02a1e1b1-8220-4457-a378-f31d62a20db3";

async function getStopAreaId(name) {
  const url = `https://api.sncf.com/v1/coverage/sncf/places?q=${encodeURIComponent(name)}`;

  const res = await fetch(url, {
    headers: {
      Authorization:
        "Basic " + Buffer.from(API_KEY + ":").toString("base64"),
    },
  });

  const data = await res.json();

  const place = data.places.find(p => p.embedded_type === "stop_area");

  return place?.id;
}

app.get("/trains", async (req, res) => {
  try {
    // 🔍 on récupère le bon ID automatiquement
    const stopAreaId = await getStopAreaId("Gujan-Mestras");

    if (!stopAreaId) {
      return res.status(404).json({ error: "Gare non trouvée" });
    }

    const url = `https://api.sncf.com/v1/coverage/sncf/stop_areas/${stopAreaId}/departures?count=10`;

    const response = await fetch(url, {
      headers: {
        Authorization:
          "Basic " + Buffer.from(API_KEY + ":").toString("base64"),
      },
    });

    const data = await response.json();

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});