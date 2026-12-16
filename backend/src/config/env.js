const path = require('node:path');

// Resolve the backend environment independently of the current working directory.
// Existing process variables keep precedence over the local file.
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
