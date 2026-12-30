import { handleNeonAuth } from '../src/server/neonAuth.ts';

export default async function handler(req: any, res: any) {
  return handleNeonAuth(req, res);
}
