import 'dotenv/config';
import { createApp } from './src/app.js';
import { supabaseStore } from './src/models/supabaseStore.js';

const PORT = process.env.PORT || 3000;

async function start() {
  await supabaseStore.init();
  const app = createApp(supabaseStore);

  app.listen(PORT, () => {
    console.log(`Student Apartment App berjalan di http://localhost:${PORT}`);
  });
}

start();
