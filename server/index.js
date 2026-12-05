import 'dotenv/config';
import { initDb } from './db.js';
import { createApp } from './app.js';
import { restartScheduler } from './services/scheduler.js';

const PORT = Number(process.env.PORT || 3001);

initDb();
const app = createApp();
restartScheduler();

app.listen(PORT, () => {
  console.log(`LeadPulse AI API running at http://localhost:${PORT}`);
});
