const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8000;
const ROOT = __dirname;
const PROJECT_ROOT = path.resolve(ROOT, '..');
const FRONTEND_ROOT = path.join(PROJECT_ROOT, 'frontend');
const DATA_FILE = path.join(PROJECT_ROOT, 'data', 'products.json');
const clients = new Set();

if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '[]', 'utf8');
}

function readProducts() {
    try {
        return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch (error) {
        console.error('No se pudo leer products.json:', error.message);
        return [];
    }
}

function writeProducts(products) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(products, null, 2), 'utf8');
}

function sendJson(response, statusCode, data) {
    const body = JSON.stringify(data);
    response.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body)
    });
    response.end(body);
}

function broadcast(products) {
    const message = `data: ${JSON.stringify(products)}\n\n`;
    for (const client of clients) {
        client.write(message);
    }
}

function readRequestBody(request) {
    return new Promise((resolve, reject) => {
        let body = '';
        request.on('data', chunk => {
            body += chunk;
            if (body.length > 10 * 1024 * 1024) {
                reject(new Error('El archivo enviado es demasiado grande'));
                request.destroy();
            }
        });
        request.on('end', () => {
            try {
                resolve(JSON.parse(body || '{}'));
            } catch (error) {
                reject(new Error('JSON inválido'));
            }
        });
        request.on('error', reject);
    });
}

function contentType(filePath) {
    const extension = path.extname(filePath).toLowerCase();
    return {
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp'
    }[extension] || 'application/octet-stream';
}

async function handleApi(request, response, url) {
    if (url.pathname === '/api/products' && request.method === 'GET') {
        return sendJson(response, 200, readProducts());
    }

    if (url.pathname === '/api/events' && request.method === 'GET') {
        response.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive'
        });
        response.write(`data: ${JSON.stringify(readProducts())}\n\n`);
        clients.add(response);
        request.on('close', () => clients.delete(response));
        return;
    }

    const productMatch = url.pathname.match(/^\/api\/products\/([^/]+)$/);
    if (productMatch && ['POST', 'PUT', 'DELETE'].includes(request.method)) {
        const products = readProducts();
        const id = productMatch[1];
        const index = products.findIndex(product => product.id === id);

        if (request.method === 'DELETE') {
            if (index === -1) return sendJson(response, 404, { error: 'Producto no encontrado' });
            products.splice(index, 1);
        } else {
            const data = await readRequestBody(request);
            if (request.method === 'PUT') {
                if (index === -1) return sendJson(response, 404, { error: 'Producto no encontrado' });
                products[index] = { ...products[index], ...data, id };
            } else {
                products.push({ ...data, id });
            }
        }

        writeProducts(products);
        broadcast(products);
        return sendJson(response, 200, products);
    }

    if (url.pathname === '/api/products' && request.method === 'POST') {
        const products = readProducts();
        const data = await readRequestBody(request);
        const product = { ...data, id: data.id || Date.now().toString() };
        products.unshift(product);
        writeProducts(products);
        broadcast(products);
        return sendJson(response, 201, product);
    }

    return false;
}

const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

    try {
        if (url.pathname.startsWith('/api/')) {
            const handled = await handleApi(request, response, url);
            if (handled === false) sendJson(response, 404, { error: 'Ruta no encontrada' });
            return;
        }

        const requestedPath = decodeURIComponent(url.pathname === '/' ? '/stock_panetone.html' : url.pathname);
        const filePath = path.resolve(FRONTEND_ROOT, `.${requestedPath}`);
        if (!filePath.startsWith(FRONTEND_ROOT) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
            response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            response.end('404 - Archivo no encontrado');
            return;
        }

        response.writeHead(200, {
            'Content-Type': contentType(filePath),
            'Cache-Control': 'no-store'
        });
        fs.createReadStream(filePath).pipe(response);
    } catch (error) {
        console.error(error.message);
        sendJson(response, 500, { error: 'Error interno del servidor' });
    }
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Stock Panetone disponible en http://localhost:${PORT}/stock_panetone.html`);
    console.log(`Red local: http://192.168.1.5:${PORT}/stock_panetone.html`);
});
