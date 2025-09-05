// Environment interface for frontend service
export interface Env {
    API_BASE_URL: string; // Required since it's defined in wrangler.frontend.jsonc
}

// Helper function to create HTML responses with CORS headers
function html(content: string, status = 200) {
    return new Response(content, {
        status,
        headers: {
            "content-type": "text/html; charset=utf-8",
            "access-control-allow-origin": "*",
            "access-control-allow-methods": "GET,OPTIONS",
            "access-control-allow-headers": "content-type"
        }
    });
}

// Helper function to create JSON responses
function json(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "content-type": "application/json",
            "access-control-allow-origin": "*",
            "access-control-allow-methods": "GET,OPTIONS",
            "access-control-allow-headers": "content-type"
        }
    });
}

// Main frontend service export
export default {
    async fetch(req: Request, env: Env): Promise<Response> {
        const url = new URL(req.url);
        
        // Handle CORS preflight requests
        if (req.method === "OPTIONS") {
            return new Response(null, { status: 204 });
        }

        // Get API base URL from environment or use default
        const apiBase = env.API_BASE_URL;

        // Route handling
        switch (url.pathname) {
            case "/":
            case "/index.html":
                return html(getIndexPage(apiBase));
            
            case "/status.html":
                return html(getStatusPage(apiBase));
            
            case "/result.html":
                return html(getResultPage(apiBase));
            
            default:
                return html(get404Page(), 404);
        }
    }
} satisfies ExportedHandler<Env>;

// HTML page templates - converted from existing frontend files
function getIndexPage(apiBase: string): string {
    return `<!doctype html>
<html>

<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Submit URL</title>
    <style>
        body {
            font-family: system-ui, sans-serif;
            max-width: 720px;
            margin: 40px auto;
            padding: 0 16px
        }

        input,
        button {
            font-size: 16px;
            padding: 10px
        }

        .row {
            display: flex;
            gap: 8px
        }
        
        .mode {
            background: #e8f5e8;
            padding: 10px;
            margin: 10px 0;
            border-radius: 5px;
            border: 1px solid #4caf50
        }
    </style>
</head>

<body>
    <div class="mode">
        <strong>🌐 Frontend Service</strong><br>
    </div>
    
    <h1>Submit a URL to Check</h1>
    <p>Paste a website URL; the backend will check if it's live and store the result.</p>
    <div class="row">
        <input id="url" type="url" placeholder="https://example.com" style="flex:1" />
        <button id="submit">Submit</button>
    </div>
    <p id="msg"></p>

    <script>
        const API_BASE = '${apiBase}';
        document.getElementById('submit').onclick = async () => {
            const url = document.getElementById('url').value.trim();
            if (!url) return alert('Enter a URL');
            
            document.getElementById('msg').textContent = 'Submitting...';
            
            try {
                const res = await fetch(\`\${API_BASE}/jobs\`, {
                    method: 'POST', 
                    headers: { 'content-type': 'application/json' }, 
                    body: JSON.stringify({ url })
                });
                const data = await res.json();
                if (!res.ok) {
                    document.getElementById('msg').textContent = \`Error: \${data.error || 'Failed'}\`;
                    return;
                }
                
                document.getElementById('msg').textContent = \`Job created: \${data.id}\`;
                // Go to status page
                location.href = \`status.html?id=\${encodeURIComponent(data.id)}\`;
            } catch (error) {
                document.getElementById('msg').textContent = \`Connection error: \${error.message}\`;
            }
        };
    </script>
</body>

</html>`;
}

function getStatusPage(apiBase: string): string {
    return `<!doctype html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Checking Status</title>
    <style>
        body{font-family:system-ui, sans-serif;max-width:720px;margin:40px auto;padding:0 16px}
        .mode {
            background: #e8f5e8;
            padding: 10px;
            margin: 10px 0;
            border-radius: 5px;
            border: 1px solid #4caf50
        }
    </style>
</head>
<body>
    <div class="mode">
        <strong>🌐 Frontend Service</strong><br>
    </div>
    
    <h1>Checking Status…</h1>
    <p id="info">Loading…</p>
    <p><a id="resultLink" href="#" style="display:none">View Result</a></p>
    <p><a href="/">← Back to Submit</a></p>
    
    <script>
        const API_BASE = '${apiBase}';
        const params = new URLSearchParams(location.search);
        const id = params.get('id');
        if (!id) document.getElementById('info').textContent = 'Missing id';

        async function tick(){
            try {
                const res = await fetch(\`\${API_BASE}/status/\${id}\`);
                const data = await res.json();
                if (!res.ok){ 
                    document.getElementById('info').textContent = data.error || 'Error'; 
                    return; 
                }
                document.getElementById('info').textContent = \`Job \${data.id} → \${data.status}\`;
                if (data.status === 'done' || data.status === 'failed'){
                    const link = document.getElementById('resultLink');
                    link.href = \`result.html?id=\${encodeURIComponent(id)}\`;
                    link.style.display = 'inline';
                    return; // stop polling UI
                }
                setTimeout(tick, 1500);
            } catch (error) {
                document.getElementById('info').textContent = \`Connection error: \${error.message}\`;
            }
        }
        tick();
    </script>
</body>
</html>`;
}

function getResultPage(apiBase: string): string {
    return `<!doctype html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Result</title>
    <style>
        body{font-family:system-ui, sans-serif;max-width:720px;margin:40px auto;padding:0 16px}
        .mode {
            background: #e8f5e8;
            padding: 10px;
            margin: 10px 0;
            border-radius: 5px;
            border: 1px solid #4caf50
        }
        pre{background:#f5f5f5;padding:15px;border-radius:5px;overflow-x:auto}
    </style>
</head>
<body>
    <div class="mode">
        <strong>🌐 Frontend Service</strong><br>
    </div>
    
    <h1>Result</h1>
    <pre id="out">Loading…</pre>
    <p><a href="/">Submit another</a></p>
    
    <script>
        const API_BASE = '${apiBase}';
        const params = new URLSearchParams(location.search);
        const id = params.get('id');
        
        async function load(){
            try {
                const res = await fetch(\`\${API_BASE}/result/\${id}\`);
                const data = await res.json();
                const pretty = JSON.stringify(data, null, 2);
                document.getElementById('out').textContent = pretty;
            } catch (error) {
                document.getElementById('out').textContent = \`Connection error: \${error.message}\`;
            }
        }
        load();
    </script>
</body>
</html>`;
}

function get404Page(): string {
    return `<!doctype html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Page Not Found</title>
    <style>
        body{font-family:system-ui, sans-serif;max-width:720px;margin:40px auto;padding:0 16px;text-align:center}
    </style>
</head>
<body>
<h1>404 - Page Not Found</h1>
<p>The page you're looking for doesn't exist.</p>
<p><a href="/">← Go Home</a></p>
</body>
</html>`;
}