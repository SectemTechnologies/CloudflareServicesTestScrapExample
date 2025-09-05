// Environment interface for Cloudflare Workers bindings
export interface Env {
    DB: D1Database; // D1 database binding
    JOBS: Queue<{ id: string; url: string }>; // Queue producer binding
    CORS_ORIGIN?: string; // CORS origin for cross-origin requests
}


// Helper function to create JSON responses with CORS headers
function json(data: unknown, status = 200, origin = "*") {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "content-type": "application/json",
            "access-control-allow-origin": origin,
            "access-control-allow-methods": "GET,POST,OPTIONS",
            "access-control-allow-headers": "content-type,authorization",
            "access-control-max-age": "86400"
        }
    });
}

// Helper functions for common error responses
function notFound(origin = "*") { return json({ error: "not found" }, 404, origin); }
function badReq(msg: string, origin = "*") { return json({ error: msg }, 400, origin); }


// Main Cloudflare Worker export
export default {
    async fetch(req: Request, env: Env): Promise<Response> {
        const origin = env.CORS_ORIGIN || "*";
        
        // Handle CORS preflight requests
        if (req.method === "OPTIONS") {
            return new Response(null, {
                status: 204,
                headers: {
                    "access-control-allow-origin": origin,
                    "access-control-allow-methods": "GET,POST,OPTIONS",
                    "access-control-allow-headers": "content-type,authorization",
                    "access-control-max-age": "86400"
                }
            });
        }

        const url = new URL(req.url);

        // POST /jobs - Submit a URL for processing
        if (req.method === "POST" && url.pathname === "/jobs") {
            // Parse and validate request body
            let body: any; 
            try { 
                body = await req.json(); 
            } catch { 
                return badReq("invalid JSON", origin); 
            }
            
            if (!body?.url) return badReq("url is required", origin);
            try { 
                new URL(body.url); 
            } catch { 
                return badReq("invalid url", origin); 
            }

            // Generate unique job ID
            const id = crypto.randomUUID();

            // Insert job into database
            await env.DB.batch([
                env.DB.prepare(
                    `INSERT INTO jobs (id, url, status) VALUES (?, ?, 'queued')`
                ).bind(id, body.url)
            ]);

            // Enqueue job for processing (immediate trigger, not polling)
            await env.JOBS.send({ id, url: body.url });

            return json({ id }, 202, origin);
        }


        // GET /status/:id - Check job processing status
        if (req.method === "GET" && url.pathname.startsWith("/status/")) {
            const id = url.pathname.split("/").pop()!;
            const row = await env.DB.prepare(
                `SELECT id, status, url, updated_at FROM jobs WHERE id = ?`
            ).bind(id).first();
            return row ? json(row, 200, origin) : notFound(origin);
        }

        // GET /result/:id - Get job processing results
        if (req.method === "GET" && url.pathname.startsWith("/result/")) {
            const id = url.pathname.split("/").pop()!;
            const row = await env.DB.prepare(
                `SELECT r.job_id as id, r.url, r.is_live, r.http_status, r.error, r.checked_at
                 FROM results r WHERE r.job_id = ?`
            ).bind(id).first();
            return row ? json(row, 200, origin) : notFound(origin);
        }

        // Return 404 for unmatched routes
        return notFound(origin);
    }
} satisfies ExportedHandler<Env>;
