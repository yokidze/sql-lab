const path = require('path');

const express = require('express');

const app = require('./app');

const PORT = Number(process.env.PORT || 3001);
const buildPath = path.join(__dirname, '..', 'build');

app.use(express.static(buildPath));

app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(buildPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`SQL Database Lab backend is running at http://localhost:${PORT}`);
  console.log(`Serving build assets from ${buildPath}`);
});
