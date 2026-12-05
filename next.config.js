/** @type {import('next').NextConfig} */
const path = require('node:path');

const nextConfig = {
  reactStrictMode: true,
  // Pin tracing to this project; a lockfile in the home directory would
  // otherwise be inferred as the workspace root.
  outputFileTracingRoot: path.join(__dirname),
};

module.exports = nextConfig;
