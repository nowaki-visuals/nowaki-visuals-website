// POST /api/enquiry: the Contact form posts here; the enquiry is emailed through Resend.
// All logic lives in lib/enquiry.ts. Other methods get 405 from Next.js automatically.
import { handleEnquiry } from '@/lib/enquiry';

export async function POST(req: Request) {
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {}
  const { status, body: out } = await handleEnquiry(body, {
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    ENQUIRY_TO: process.env.ENQUIRY_TO,
    ENQUIRY_FROM: process.env.ENQUIRY_FROM,
  });
  return Response.json(out, { status });
}
