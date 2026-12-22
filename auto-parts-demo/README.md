# Partly — parts request demo

Standalone demo project. It uses Vercel static pages and serverless API functions with Supabase Postgres and Supabase Auth. Customer requests are written through a narrowly scoped insert policy. Admin access requires both a valid Supabase Auth login and a matching row in `admin_users`; database row policies protect the queue.

## Setup

1. Apply `supabase/schema.sql` to the dedicated Supabase project.
2. Configure `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Vercel Production and Preview environments. Never use a service-role key in this project.
3. Create an Auth user in Supabase. Add that user's UUID to `public.admin_users` using the SQL editor. Until allowlisted, the user cannot read or update requests.
4. Deploy this directory as the Vercel project root. `/` is the customer page and `/admin.html` is the request queue.
5. For the Render backup, create a Node web service from `zojamz/project-swahili-plate`, branch `main`, root directory `auto-parts-demo`, build command `true`, start command `node server.js`, and health check `/`. Set the same two Supabase variables there.

All catalog data and request responses are illustrative. This demo does not claim OEM accuracy, supplier availability, or real-world pricing. Do not use it for real purchases until a trusted catalog and supplier verification flow is integrated.
