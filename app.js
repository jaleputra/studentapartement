import 'dotenv/config';
import { createApp } from './src/app.js';
import { supabaseStore } from './src/models/supabaseStore.js';

const app = createApp(supabaseStore);

export default app;
