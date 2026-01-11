// src/index.js
const express = require("express");

const { initDb } = require("./db");
const portalRoutes = require("./routes/portal");
// const v1Routes = require("./routes/v1"); // optional kalau ada

const app = express();
const PORT = process.env.PORT || 3000;

initDb();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => res.redirect("/portal"));
app.use("/portal", portalRoutes);

// app.use("/v1", v1Routes);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
