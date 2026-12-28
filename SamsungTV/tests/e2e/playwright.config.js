const path = require('path');
const root = path.join(__dirname, '..', '..');

module.exports = {
  testDir: './specs',
  timeout: 120000,
  use: {
    baseURL: 'http://127.0.0.1:8765',
    viewport: { width: 1920, height: 1080 },
    launchOptions: process.env.TV_CHROME ? { executablePath: process.env.TV_CHROME, args: ['--disable-dev-shm-usage'] } : {},
    screenshot: 'only-on-failure',
    trace: 'off'
  },
  webServer: {
    command: 'node tests/e2e/server.cjs',
    cwd: root,
    url: 'http://127.0.0.1:8765',
    reuseExistingServer: false,
    timeout: 120000
  },
  outputDir: path.join(root, 'tests', 'e2e', 'test-results')
};