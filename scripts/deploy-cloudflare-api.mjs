// Deploy CetakUndang ke Cloudflare lewat API (pengganti `wrangler deploy`
// bila token hanya bisa dipakai lewat API). HANYA dijalankan atas perintah
// pemilik; lihat RILIS.md.
//
// Pelajaran 2 Januari 2027: aset yang di-upload tanpa tipe MIME tersimpan
// sebagai application/octet-stream. Browser menolak stylesheet dan modul
// JavaScript bertipe itu, jadi halaman tampil tanpa gaya dan berhenti di
// "Memuat proyek…". Skrip ini memberi tipe MIME yang benar per ekstensi,
// sama seperti Wrangler, dan memeriksa tipe aset sesudah deploy.
//
// Pakai:
//   pnpm build
//   npx wrangler deploy --dry-run --outdir .wrangler-bundle
//   CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... \
//     node scripts/deploy-cloudflare-api.mjs
//   node scripts/deploy-cloudflare-api.mjs --dry-run   (tanpa jaringan)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.map': 'application/json',
};

/** Tipe MIME aset dari ekstensinya; tidak dikenal -> application/null. */
export function contentTypeFor(filePath) {
  return MIME[path.extname(filePath).toLowerCase()] ?? 'application/null';
}

/**
 * Hash manifest aset. Tipe MIME ikut di-hash supaya aset lama yang
 * tersimpan dengan tipe salah (application/octet-stream) tidak dianggap
 * sudah ter-upload; Cloudflare akan meminta upload ulang dengan tipe benar.
 */
export function assetHash(filePath, content) {
  const ext = path.extname(filePath).slice(1);
  return createHash('sha256')
    .update(content.toString('base64'))
    .update(ext)
    .update(`|${contentTypeFor(filePath)}`)
    .digest('hex')
    .slice(0, 32);
}

function listFiles(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(full, base));
    else out.push(path.relative(base, full));
  }
  return out.sort();
}

export function buildManifest(clientDir) {
  const manifest = {};
  const byHash = new Map();
  for (const rel of listFiles(clientDir)) {
    const full = path.join(clientDir, rel);
    const content = readFileSync(full);
    const hash = assetHash(rel, content);
    manifest[`/${rel.split(path.sep).join('/')}`] = {
      hash,
      size: content.length,
    };
    byHash.set(hash, { rel, full, content });
  }
  return { manifest, byHash };
}

async function api(token, method, urlPath, init = {}) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${urlPath}`, {
    method,
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.success === false) {
    throw new Error(
      `Cloudflare API ${method} ${urlPath} gagal (${res.status}): ` +
        JSON.stringify(body?.errors ?? body),
    );
  }
  return body.result;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const clientDir = path.join(root, 'dist/client');
  const bundleDir = path.join(root, '.wrangler-bundle');
  const workerName = process.env.WORKER_NAME ?? 'cetak-undang';
  const workerUrl =
    process.env.WORKER_URL ??
    'https://cetak-undang.laodeaksarr.workers.dev';

  if (!existsSync(clientDir)) {
    throw new Error('dist/client tidak ada. Jalankan pnpm build dulu.');
  }
  const { manifest, byHash } = buildManifest(clientDir);
  const perType = {};
  for (const { rel } of byHash.values()) {
    const type = contentTypeFor(rel);
    perType[type] = (perType[type] ?? 0) + 1;
  }
  console.log(
    `${Object.keys(manifest).length} aset, tipe MIME:`,
    JSON.stringify(perType),
  );
  if (dryRun) {
    console.log('Dry-run: tidak ada jaringan, tidak ada deploy.');
    return;
  }

  const token = process.env.CLOUDFLARE_API_TOKEN;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !accountId) {
    throw new Error(
      'Isi CLOUDFLARE_API_TOKEN dan CLOUDFLARE_ACCOUNT_ID di lingkungan.',
    );
  }
  const serverJs = path.join(bundleDir, 'server.js');
  if (!existsSync(serverJs)) {
    throw new Error(
      '.wrangler-bundle/server.js tidak ada. Jalankan: ' +
        'npx wrangler deploy --dry-run --outdir .wrangler-bundle',
    );
  }

  const session = await api(
    token,
    'POST',
    `/accounts/${accountId}/workers/scripts/${workerName}/assets-upload-session`,
    {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ manifest }),
    },
  );
  let completionJwt = session.jwt;
  for (const bucket of session.buckets ?? []) {
    const form = new FormData();
    for (const hash of bucket) {
      const asset = byHash.get(hash);
      if (!asset) throw new Error(`Hash diminta tidak dikenal: ${hash}`);
      // Tipe berkas di bagian multipart inilah yang disimpan Cloudflare
      // sebagai Content-Type aset. Jangan diganti octet-stream.
      form.append(
        hash,
        new File([asset.content.toString('base64')], hash, {
          type: contentTypeFor(asset.rel),
        }),
        hash,
      );
    }
    const uploaded = await api(
      token,
      'POST',
      `/accounts/${accountId}/workers/assets/upload?base64=true`,
      {
        headers: { Authorization: `Bearer ${session.jwt}` },
        body: form,
      },
    );
    if (uploaded?.jwt) completionJwt = uploaded.jwt;
  }
  if (!completionJwt) throw new Error('JWT penyelesaian aset tidak diterima.');

  const metadata = {
    main_module: 'server.js',
    compatibility_date: '2026-01-01',
    compatibility_flags: ['nodejs_compat'],
    assets: {
      jwt: completionJwt,
      config: {
        html_handling: 'auto-trailing-slash',
        not_found_handling: 'none',
      },
    },
    observability: { enabled: true },
  };
  const form = new FormData();
  form.append(
    'metadata',
    new File([JSON.stringify(metadata)], 'metadata.json', {
      type: 'application/json',
    }),
  );
  form.append(
    'server.js',
    new File([readFileSync(serverJs)], 'server.js', {
      type: 'application/javascript+module',
    }),
    'server.js',
  );
  await api(
    token,
    'PUT',
    `/accounts/${accountId}/workers/scripts/${workerName}`,
    { body: form },
  );
  console.log(`Worker ${workerName} ter-deploy.`);

  // Verifikasi wajib: aset CSS/JS yang dirujuk halaman utama harus
  // bertipe benar, bukan hanya berstatus 200.
  const html = await (await fetch(`${workerUrl}/`)).text();
  const assetPaths = [
    ...new Set(
      [...html.matchAll(/(?:href|src)="(\/assets\/[^"]+\.(?:css|js))"/g)].map(
        (m) => m[1],
      ),
    ),
  ];
  if (assetPaths.length === 0) {
    throw new Error('Halaman utama tidak merujuk aset CSS/JS apa pun.');
  }
  for (const assetPath of assetPaths) {
    const res = await fetch(`${workerUrl}${assetPath}`, { method: 'HEAD' });
    const type = res.headers.get('content-type') ?? '';
    const expected = assetPath.endsWith('.css') ? 'text/css' : 'javascript';
    console.log(`${assetPath} -> ${res.status} ${type}`);
    if (!res.ok || !type.includes(expected)) {
      throw new Error(
        `Aset ${assetPath} bertipe salah (${type}); halaman akan tampil ` +
          'tanpa gaya. Deploy dianggap gagal.',
      );
    }
  }
  console.log('Verifikasi tipe aset lulus.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
