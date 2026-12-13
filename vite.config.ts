import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";
import { createRequire } from 'module';
// @ts-ignore
import whatsappHandler from "./api/whatsapp.js";
// @ts-ignore
import whatsappWebhookHandler from "./api/whatsapp-webhook.js";

const require = createRequire(import.meta.url);

// Populate server-only env vars from .env in local dev (never bundled into client)
const devEnv = loadEnv("development", process.cwd(), "");
for (const key of [
  "ITPL_WHATSAPP_BASE_URL",
  "ITPL_WHATSAPP_API_KEY",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_API_KEY",
]) {
  if (!process.env[key] && devEnv[key]) {
    process.env[key] = devEnv[key];
  }
}

// SPA build — no nitro/SSR, produces dist/client with _shell.html → index.html
export default defineConfig({
  cloudflare: false,
  tanstackStart: {
    spa: {
      enabled: true,
    },
    prerender: {
      enabled: false,
    },
    tsr: {
      autoCodeSplitting: false,
    },
  },
  vite: {
    build: {
      minify: 'esbuild',
      sourcemap: false,
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('pdfjs-dist') || id.includes('jspdf') || id.includes('pdfkit') || id.includes('html2canvas') || id.includes('html2pdf')) {
                return 'vendor-pdf';
              }
              if (id.includes('xlsx') || id.includes('mammoth')) {
                return 'vendor-office';
              }
              if (id.includes('recharts') || id.includes('chart.js') || id.includes('framer-motion')) {
                return 'vendor-charts';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
            }
          }
        }
      }
    },
    resolve: {
      alias: {
        html2canvas: require.resolve('html2canvas-pro'),
      },
    },
    plugins: [
      {
        name: 'razorpay-dev-order-api',
        configureServer(server: any) {
          server.middlewares.use('/api/create_razorpay_order', (req: any, res: any) => {
            if (req.method === 'POST') {
              let body = '';
              req.on('data', (chunk: any) => body += chunk);
              req.on('end', () => {
                try {
                  const data = JSON.parse(body || '{}');
                  const amount = data.amount ? Math.round(Number(data.amount) * 100) : 5000;
                  const moduleId = data.moduleId || 'module_unlock';
                  const moduleTitle = data.moduleTitle || 'Module Unlock';

                  const https = require('https');
                  const keyId = 'rzp_test_TdQJUNjMtn0i6U';
                  const keySecret = 'IlSDsGMynxPJ1xdzOIlOHVz5';
                  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

                  const postData = JSON.stringify({
                    amount: amount,
                    currency: 'INR',
                    receipt: 'rcpt_' + Date.now(),
                    payment_capture: 1,
                    notes: { moduleId, moduleTitle }
                  });

                  const razorpayReq = https.request('https://api.razorpay.com/v1/orders', {
                    method: 'POST',
                    headers: {
                      'Authorization': 'Basic ' + auth,
                      'Content-Type': 'application/json',
                      'Content-Length': Buffer.byteLength(postData)
                    }
                  }, (razorpayRes: any) => {
                    let resBody = '';
                    razorpayRes.on('data', (chunk: any) => resBody += chunk);
                    razorpayRes.on('end', () => {
                      try {
                        const parsed = JSON.parse(resBody);
                        parsed.key_id = keyId;
                        res.setHeader('Content-Type', 'application/json');
                        res.statusCode = razorpayRes.statusCode;
                        res.end(JSON.stringify(parsed));
                      } catch (e) {
                        res.statusCode = 500;
                        res.end(JSON.stringify({ error: 'Failed parsing Razorpay response' }));
                      }
                    });
                  });

                  razorpayReq.on('error', (err: any) => {
                    res.statusCode = 500;
                    res.end(JSON.stringify({ error: err.message }));
                  });

                  razorpayReq.write(postData);
                  razorpayReq.end();
                } catch (err: any) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: 'Invalid JSON body' }));
                }
              });
            } else {
              res.statusCode = 405;
              res.end();
            }
          });

          // Fetch captured Razorpay payments for Admin panel (keeps secret on server)
          server.middlewares.use('/api/get_razorpay_payments', async (req: any, res: any) => {
            res.setHeader('Content-Type', 'application/json');
            if (req.method === 'OPTIONS') {
              res.statusCode = 200;
              res.end();
              return;
            }
            if (req.method !== 'GET') {
              res.statusCode = 405;
              res.end(JSON.stringify({ error: 'Method Not Allowed' }));
              return;
            }
            const expectedToken = process.env.ADMIN_PAYMENT_TOKEN || 'sgk_admin_rzp_2026_lock';
            const providedToken = String(req.headers['x-admin-token'] || '');
            if (!providedToken || providedToken !== expectedToken) {
              res.statusCode = 403;
              res.end(JSON.stringify({ error: 'Unauthorized: Admin access required' }));
              return;
            }
            try {
              const keyId = process.env.RAZORPAY_LIVE_KEY_ID || 'rzp_live_TRgZXfPjk5xEuo';
              const keySecret = process.env.RAZORPAY_LIVE_KEY_SECRET || 'jYgzCW21ajQTQMbbk9YWYIlK';
              const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
              const urlObj = new URL(req.url || '/', 'http://localhost');
              const count = Math.min(100, Math.max(1, Number(urlObj.searchParams.get('count') || 100)));
              let skip = Math.max(0, Number(urlObj.searchParams.get('skip') || 0));
              const fetchAll = !urlObj.searchParams.has('skip');

              const captured: any[] = [];
              for (let page = 0; page < 10; page++) {
                const rzpRes = await fetch(`https://api.razorpay.com/v1/payments?count=${count}&skip=${skip}`, {
                  method: 'GET',
                  headers: { Authorization: `Basic ${authHeader}` },
                });
                const data: any = await rzpRes.json().catch(() => ({}));
                if (!rzpRes.ok) {
                  res.statusCode = rzpRes.status || 502;
                  res.end(JSON.stringify({ error: data?.error?.description || 'Failed to fetch Razorpay payments' }));
                  return;
                }
                const items = Array.isArray(data?.items) ? data.items : [];
                for (const p of items) {
                  if (p && p.status === 'captured') {
                    captured.push({
                      id: p.id || '',
                      order_id: p.order_id || '',
                      amount: Number(p.amount) || 0,
                      currency: p.currency || 'INR',
                      status: 'captured',
                      method: p.method || 'upi',
                      email: p.email || '',
                      contact: p.contact || '',
                      description: p.description || '',
                      created_at: Number(p.created_at) || 0,
                      notes: p.notes || {},
                    });
                  }
                }
                if (!fetchAll || items.length < count) break;
                skip += count;
              }
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, items: captured, total: captured.length }));
            } catch (err: any) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: err?.message || 'Internal Server Error' }));
            }
          });

          server.middlewares.use('/api/whatsapp-webhook', (req: any, res: any) => {
            whatsappWebhookHandler(req, res);
          });

          server.middlewares.use('/api/whatsapp', (req: any, res: any) => {
            whatsappHandler(req, res);
          });

          // Dev proxy for /api/pdf-proxy and /pdf-proxy.php
          server.middlewares.use((req: any, res: any, next: any) => {
            if (req.url && (req.url.startsWith('/api/pdf-proxy') || req.url.startsWith('/pdf-proxy.php'))) {
              try {
                const parsedUrl = new URL(req.url, 'http://localhost');
                const targetUrl = parsedUrl.searchParams.get('url') || parsedUrl.searchParams.get('path');
                if (!targetUrl) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: 'Missing url or path' }));
                  return;
                }
                const urlObj = new URL(decodeURIComponent(targetUrl));
                const zone = process.env.VITE_BUNNY_STORAGE_ZONE || 'sgkbrainova';
                const apiKey = process.env.VITE_BUNNY_STORAGE_API_KEY || 'bc06a0c2-aad1-436c-b88a1c197eca-d74a-44e8';
                const rawPath = decodeURIComponent(urlObj.pathname).replace(/^\//, '');
                const cleanPath = rawPath.startsWith(zone + '/') ? rawPath.slice(zone.length + 1) : rawPath;
                const encodedSegments = cleanPath.split('/').map(encodeURIComponent).join('/');
                const fetchUrl = `https://storage.bunnycdn.com/${zone}/${encodedSegments}`;

                const https = require('https');
                https.get(fetchUrl, {
                  headers: {
                    'AccessKey': apiKey,
                    'Accept': '*/*'
                  }
                }, (bunnyRes: any) => {
                  res.statusCode = bunnyRes.statusCode;
                  res.setHeader('Access-Control-Allow-Origin', '*');
                  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
                  res.setHeader('Access-Control-Allow-Headers', '*');
                  if (targetUrl.endsWith('.docx')) {
                    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
                  } else if (bunnyRes.headers['content-type']) {
                    res.setHeader('Content-Type', bunnyRes.headers['content-type']);
                  }
                  bunnyRes.pipe(res);
                }).on('error', (err: any) => {
                  res.statusCode = 502;
                  res.end(JSON.stringify({ error: err.message }));
                });
              } catch (e: any) {
                res.statusCode = 500;
                res.end(JSON.stringify({ error: e.message }));
              }
              return;
            }
            next();
          });
        }
      }
    ],
    server: {
      port: 8080,
      host: true,
      strictPort: false,
      cors: true,
      proxy: {
        '/api/anthropic': {
          target: 'https://api.anthropic.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/anthropic/, ''),
          headers: {
            'Referer': 'https://api.anthropic.com',
            'Origin': 'https://api.anthropic.com'
          }
        },
        '/api/bunny-stream': {
          target: 'https://video.bunnycdn.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/bunny-stream/, ''),
          headers: {
            'Referer': 'https://video.bunnycdn.com',
            'Origin': 'https://video.bunnycdn.com'
          }
        },
        '/api/bunny-storage': {
          target: 'https://storage.bunnycdn.com',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/bunny-storage/, ''),
          headers: {
            'AccessKey': process.env.VITE_BUNNY_STORAGE_API_KEY || 'bc06a0c2-aad1-436c-b88a1c197eca-d74a-44e8',
            'Referer': 'https://storage.bunnycdn.com',
            'Origin': 'https://storage.bunnycdn.com'
          }
        },
        '/api/bunny-cdn': {
          target: 'https://sgkbrainova.b-cdn.net',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/bunny-cdn/, ''),
          headers: {
            'Referer': 'https://sgkbrainova.b-cdn.net',
            'Origin': 'https://sgkbrainova.b-cdn.net'
          }
        },
        '/v0/b': {
          target: 'https://firebasestorage.googleapis.com',
          changeOrigin: true,
          headers: {
            'Origin': 'https://firebasestorage.googleapis.com'
          }
        }
      }
    },
  },
});
