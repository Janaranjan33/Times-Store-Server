import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

const serverEnvPath = fileURLToPath(new URL('../../.env', import.meta.url));
const result = dotenv.config({ path: serverEnvPath });

if (result.error && result.error.code !== 'ENOENT') throw result.error;
