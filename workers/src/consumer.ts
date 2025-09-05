export interface Env {
    DB: D1Database;
}


async function checkUrlLive(target: string): Promise<{ ok: boolean; status?: number; error?: string; }> {
    try {
// Try HEAD first, fallback to GET if not allowed
        let res = await fetch(target, { method: "HEAD" });
        if (!res.ok && (res.status === 405 || res.status === 501)) {
            res = await fetch(target, { method: "GET" });
        }
        return { ok: res.ok, status: res.status };
    } catch (e: any) {
        return { ok: false, error: e?.message || String(e) };
    }
}


export default {
    async queue(batch: MessageBatch, env: Env) {
        for (const msg of batch.messages) {
            const { id, url } = msg.body as { id: string; url: string };
            try {
// Mark processing
                await env.DB.prepare(`UPDATE jobs SET status='processing', updated_at=datetime('now') WHERE id=?`).bind(id).run();


                const result = await checkUrlLive(url);
                const is_live = result.ok ? 1 : 0;
                const http_status = result.status ?? null;
                const error = result.error ?? null;


                await env.DB.batch([
                    env.DB.prepare(
                        `INSERT INTO results (job_id, url, is_live, http_status, error) VALUES (?, ?, ?, ?, ?)
ON CONFLICT(job_id) DO UPDATE SET
url=excluded.url,
is_live=excluded.is_live,
http_status=excluded.http_status,
error=excluded.error,
checked_at=datetime('now')`
                    ).bind(id, url, is_live, http_status, error),
                    env.DB.prepare(
                        `UPDATE jobs SET status=?, updated_at=datetime('now') WHERE id=?`
                    ).bind(result.ok ? 'done' : 'failed', id)
                ]);


                msg.ack();
            } catch (e) {
// Let the platform retry by not acking
                console.error("consumer error", id, e);
            }
        }
    }
} satisfies ExportedHandler<Env>;
