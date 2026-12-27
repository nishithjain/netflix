const path = require('path');
const root = path.join(__dirname, '..', '..');

module.exports = {
  testDir: './specs',
  timeout: 120000,
  use: {
    baseURL: 'http://127.0.0.1:8765',
    viewport: { width: 1920, height: 1080 },
    screenshot: 'on',
    trace: 'off'
  },
  webServer: {
    command: 'python -m http.server 8765',
    cwd: root,
    url: 'http://127.0.0.1:8765',
    reuseExistingServer: true,
    timeout: 120000
  },
  outputDir: path.join(root, 'tests', 'e2e', 'test-results')
};