import express from "express";
import path from "path";
import fs from "fs/promises";

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "..", "public")));

// Save endpoint: erwartet den kompletten Datensatz als JSON im Body
app.post("/save", async (req, res) => {
  try {
    const dataset = req.body;
    const now = new Date();
    const safeTimestamp = now.toISOString().replace(/:/g, "-");
    await fs.mkdir(path.join(__dirname, "..", "data"), { recursive: true });
    const filename = `dataset-${safeTimestamp}.json`;
    const filepath = path.join(__dirname, "..", "data", filename);
    await fs.writeFile(filepath, JSON.stringify(dataset, null, 2), "utf8");
    console.log(`Saved dataset to ${filepath}`);
    res.status(201).json({ ok: true, file: filename });
  } catch (err) {
    console.error("Error saving dataset:", err);
    res.status(500).json({ ok: false, error: String(err) });
  }
});

// Fallback to index (static serving already handles it)
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});