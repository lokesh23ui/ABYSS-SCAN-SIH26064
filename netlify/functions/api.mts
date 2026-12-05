/**
 * ABYSS-SCAN (SIH26064) — Netlify Functions Production API
 * Backed by @netlify/database (Managed Neon PostgreSQL) with bcryptjs + JWT RBAC,
 * real CAD/KiCad/BOM/Wiring/ZIP/PDF file downloads, and deterministic numerical physics engines.
 */

import fs from 'node:fs';
import path from 'node:path';
import type { Config, Context } from '@netlify/functions';
import { getDatabase } from '@netlify/database';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import JSZip from 'jszip';
import PDFDocument from 'pdfkit';
import {
  computeEmResponse,
  computeMagneticProfile,
  simulateElectronicsBench,
  CIRCUIT_PRESETS,
  runSignalProcessing,
  interpretMineralTarget,
  SCENARIO_LIBRARY,
  generateSurveyMissionData,
  calculatePowerBudget,
  calculatePressureEnvelope,
} from '../lib/sim_engines';

const JWT_SECRET = new TextEncoder().encode(
  Netlify.env.get('ABYSS_JWT_SECRET') || 'abyss-scan-sih26064-prod-signing-key-2026',
);

const ROLES = [
  'Administrator',
  'Hardware Design Engineer',
  'Survey Operator',
  'Geophysical Analyst',
  'Viewer',
];

const DEFAULT_USERS = [
  ['admin', 'admin@abyss-scan.org', 'Dr. Lokesh A (Lead Architect)', 'Administrator', 'AbyssAdmin!2026'],
  ['hw_eng', 'hw@abyss-scan.org', 'Suseendhar S (Hardware Lead)', 'Hardware Design Engineer', 'AbyssHw!2026'],
  ['operator', 'ops@abyss-scan.org', 'R/V Sagar Kanya Operator', 'Survey Operator', 'AbyssOps!2026'],
  ['geophys', 'geo@abyss-scan.org', 'MoES Geophysical Analyst', 'Geophysical Analyst', 'AbyssGeo!2026'],
  ['viewer', 'viewer@abyss-scan.org', 'SIH26064 Jury Reviewer', 'Viewer', 'AbyssView!2026'],
];

function resolveProjectRoot(): string {
  const candidates = [
    process.cwd(),
    path.resolve(import.meta.dirname || process.cwd(), '../..'),
    '/var/task',
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'hardware', 'bom', 'ABYSS_SCAN_BOM.json'))) {
      return c;
    }
  }
  return process.cwd();
}

const ROOT_DIR = resolveProjectRoot();
const HARDWARE_DIR = path.join(ROOT_DIR, 'hardware');
const DOCS_DIR = path.join(ROOT_DIR, 'documentation');

const CAD_FILE_MAP: Record<string, { rel: string; mime: string; status: string; note: string }> = {
  'ABYSS_SCAN_Assembly.FCStd': { rel: 'cad/ABYSS_SCAN_Assembly.FCStd', mime: 'application/octet-stream', status: 'Validated', note: 'Generated & exported via FreeCAD 1.1.4' },
  'ABYSS_SCAN_Assembly.step': { rel: 'cad/ABYSS_SCAN_Assembly.step', mime: 'application/step', status: 'Validated', note: 'Exported via FreeCAD 1.1.4 (5,230 STEP entities)' },
  'ABYSS_SCAN_Assembly.stl': { rel: 'cad/ABYSS_SCAN_Assembly.stl', mime: 'model/stl', status: 'Validated', note: 'Tessellated 3D print/mesh assembly via FreeCAD 1.1.4' },
  'ABYSS_SCAN_Assembly.glb': { rel: 'cad/ABYSS_SCAN_Assembly.glb', mime: 'model/gltf-binary', status: 'Validated', note: 'Color-coded multi-node glTF binary via trimesh' },
  'ABYSS_SCAN_Mechanical_Drawing.svg': { rel: 'drawings/ABYSS_SCAN_Mechanical_Drawing.svg', mime: 'image/svg+xml', status: 'Available', note: 'Dimensioned cross-section & callout drawing' },
  'ABYSS_SCAN.kicad_pro': { rel: 'kicad/ABYSS_SCAN.kicad_pro', mime: 'application/json', status: 'Needs Review', note: 'KiCad 8 project settings (checked structurally; open in KiCad GUI before fab)' },
  'ABYSS_SCAN.kicad_sch': { rel: 'kicad/ABYSS_SCAN.kicad_sch', mime: 'application/x-kicad-schematic', status: 'Needs Review', note: '31 symbols, 160/160 pins mapped (PASS_STRUCTURAL)' },
  'ABYSS_SCAN.kicad_pcb': { rel: 'kicad/ABYSS_SCAN.kicad_pcb', mime: 'application/x-kicad-pcb', status: 'Needs Review', note: '4-layer 120x95mm PCB, 35 footprints, 178 segments (PASS_STRUCTURAL)' },
  'ABYSS_SCAN_Pin_Mapping.csv': { rel: 'wiring/ABYSS_SCAN_Pin_Mapping.csv', mime: 'text/csv', status: 'Available', note: '51 color-coded pin-to-pin wiring connections' },
  'ABYSS_SCAN_BOM.csv': { rel: 'bom/ABYSS_SCAN_BOM.csv', mime: 'text/csv', status: 'Available', note: '24-item datasheet-referenced BOM with indicative budget estimates' },
};

function readJsonFile(absPath: string) {
  return JSON.parse(fs.readFileSync(absPath, 'utf-8'));
}

let dbInstance: ReturnType<typeof getDatabase> | null = null;
function getDbClient() {
  if (!dbInstance) {
    dbInstance = getDatabase();
  }
  return dbInstance;
}

let seedPromise: Promise<void> | null = null;
async function ensureSeeded() {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const db = getDbClient();
    const existingUsers = await db.sql<{ cnt: string }>`SELECT COUNT(*)::text AS cnt FROM users`;
    if (Number(existingUsers[0]?.cnt ?? 0) === 0) {
      for (const [uname, email, fname, role, pwd] of DEFAULT_USERS) {
        const hash = await bcrypt.hash(pwd, 8);
        await db.sql`
          INSERT INTO users (username, email, full_name, role, hashed_password, is_active)
          VALUES (${uname}, ${email}, ${fname}, ${role}, ${hash}, true)
          ON CONFLICT (username) DO NOTHING
        `;
      }
    }

    const existingCfg = await db.sql<{ cnt: string }>`SELECT COUNT(*)::text AS cnt FROM hardware_configs`;
    if (Number(existingCfg[0]?.cnt ?? 0) === 0) {
      await db.sql`
        INSERT INTO hardware_configs (
          name, tx_frequency_hz, tx_current_a, tx_turns, tx_radius_m,
          rx_turns, rx_radius_m, rx_gain_total, sensor_altitude_m,
          operating_depth_m, pressure_sensor_type, battery_capacity_wh, updated_by
        ) VALUES (
          'ABYSS-SCAN Rev1.0 Baseline', 500.0, 1.8, 120, 0.074,
          280, 0.050, 1000.0, 1.2,
          250.0, 'Keller 7LD-100bar', 76.8, 'system'
        )
        ON CONFLICT (name) DO NOTHING
      `;
    }

    const existingMissions = await db.sql<{ cnt: string }>`SELECT COUNT(*)::text AS cnt FROM missions`;
    if (Number(existingMissions[0]?.cnt ?? 0) === 0) {
      const starters = [
        ['CIOB-SYNTH-01: Massive Sulphide Vent', 'massive_sulphide', 'Central Indian Ridge (Synthetic)'],
        ['CIOB-SYNTH-02: Polymetallic Nodule Field', 'polymetallic_nodules', 'Central Indian Ocean Basin (Synthetic)'],
        ['SEAMOUNT-SYNTH-03: Cobalt-Rich Crust', 'cobalt_crust_seamount', 'Afanasy-Nikitin Seamount (Synthetic)'],
      ];
      for (const [mName, scId, region] of starters) {
        const sim = generateSurveyMissionData({ scenario_id: scId, survey_width_m: 100, survey_length_m: 100, grid_spacing_m: 16.6 });
        const summaryJson = JSON.stringify({ ...sim.summary, anomalies: sim.anomalies, terrain_grid: sim.terrain_grid });
        const inserted = await db.sql<{ id: number }>`
          INSERT INTO missions (name, scenario_id, status, region_name, target_depth_m, grid_spacing_m, survey_width_m, survey_length_m, seed, created_by, summary_json)
          VALUES (${mName}, ${scId}, 'COMPLETED', ${region}, ${sim.scenario.depth_m}, 16.6, 100.0, 100.0, ${sim.scenario.seed}, 'system', ${summaryJson}::jsonb)
          RETURNING id
        `;
        const mid = inserted[0].id;
        for (const r of sim.records) {
          await db.sql`
            INSERT INTO telemetry_records (
              mission_id, sample_idx, timestamp_utc, x_m, y_m, depth_m, altitude_m, heading_deg,
              em_inphase_mv, em_quad_mv, em_apparent_cond, mag_x_nt, mag_y_nt, mag_z_nt, mag_total_nt,
              water_temp_c, battery_v, power_w, position_uncertainty_m, sensor_state, anomaly_score
            ) VALUES (
              ${mid}, ${r.sample_idx}, ${r.timestamp_utc}, ${r.x_m}, ${r.y_m}, ${r.depth_m}, ${r.altitude_m}, ${r.heading_deg},
              ${r.em_inphase_mv}, ${r.em_quad_mv}, ${r.em_apparent_cond}, ${r.mag_x_nt}, ${r.mag_y_nt}, ${r.mag_z_nt}, ${r.mag_total_nt},
              ${r.water_temp_c}, ${r.battery_v}, ${r.power_w}, ${r.position_uncertainty_m}, ${r.sensor_state}, ${r.anomaly_score}
            )
          `;
        }
      }
      await db.sql`
        INSERT INTO audit_logs (username, role, action, resource, details)
        VALUES ('system', 'Administrator', 'SEED', 'database', 'Seeded baseline RBAC users and 3 synthetic exploration missions')
      `;
    }
  })().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

async function authenticateRequest(req: Request) {
  const auth = req.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) {
    return null;
  }
  const token = auth.slice(7).trim();
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const uname = String(payload.sub || '');
    if (!uname) return null;
    const db = getDbClient();
    const rows = await db.sql<any>`SELECT id, username, email, full_name, role, is_active FROM users WHERE username = ${uname} AND is_active = true LIMIT 1`;
    return rows[0] || null;
  } catch {
    return null;
  }
}

async function audit(username: string, role: string, action: string, resource: string, details = '') {
  try {
    const db = getDbClient();
    await db.sql`
      INSERT INTO audit_logs (username, role, action, resource, details)
      VALUES (${username}, ${role}, ${action}, ${resource}, ${details})
    `;
  } catch {
    // non-fatal
  }
}

function jsonError(detail: string, status = 400) {
  return Response.json({ detail }, { status });
}

export default async (req: Request, _context: Context) => {
  const url = new URL(req.url);
  // Normalize path whether routed via /api/* or /.netlify/functions/api/*
  let apiPath = url.pathname;
  if (apiPath.startsWith('/.netlify/functions/api')) {
    apiPath = '/api' + apiPath.slice('/.netlify/functions/api'.length);
  }
  const method = req.method.toUpperCase();

  try {
    // --- Health ---
    if (apiPath === '/api/health' && method === 'GET') {
      try {
        await ensureSeeded();
        const db = getDbClient();
        await db.sql`SELECT 1`;
        return Response.json({
          status: 'ok',
          project: 'ABYSS-SCAN',
          problem_statement: 'SIH26064',
          runtime: 'netlify-functions',
          database: { dialect: 'postgresql (Neon via @netlify/database)', ssl_enabled: true, status: 'connected' },
          data_disclaimer: 'All sensor measurements, deployments, and mineral interpretations are modelled/synthetic until physical hardware validation.',
        });
      } catch (err: any) {
        return Response.json(
          {
            status: 'degraded',
            project: 'ABYSS-SCAN',
            problem_statement: 'SIH26064',
            database: { dialect: 'postgresql', status: 'error', detail: err?.message || 'Database unavailable' },
          },
          { status: 503 },
        );
      }
    }

    // --- Static / Engineering File Endpoints (no DB strictly required) ---
    if (apiPath === '/api/hardware/summary' && method === 'GET') {
      return Response.json(readJsonFile(path.join(HARDWARE_DIR, 'bom', 'ABYSS_SCAN_BOM.json')));
    }

    if (apiPath === '/api/hardware/files-status' && method === 'GET') {
      const files = Object.entries(CAD_FILE_MAP).map(([filename, meta]) => {
        const abs = path.join(HARDWARE_DIR, meta.rel);
        const exists = fs.existsSync(abs);
        return {
          filename,
          exists,
          size_bytes: exists ? fs.statSync(abs).size : 0,
          status: exists ? meta.status : 'Not Yet Generated',
          note: meta.note,
          download_url: `/api/hardware/cad-file/${filename}`,
        };
      });
      return Response.json({ files });
    }

    if (apiPath.startsWith('/api/hardware/cad-file/') && method === 'GET') {
      const filename = decodeURIComponent(apiPath.slice('/api/hardware/cad-file/'.length));
      const meta = CAD_FILE_MAP[filename];
      if (!meta) return jsonError(`Unknown engineering file: ${filename}`, 404);
      const abs = path.join(HARDWARE_DIR, meta.rel);
      if (!fs.existsSync(abs)) return jsonError(`Engineering file missing on server: ${filename}`, 404);
      const bytes = fs.readFileSync(abs);
      return new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': meta.mime,
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': String(bytes.length),
        },
      });
    }

    if (apiPath === '/api/hardware/kicad' && method === 'GET') {
      const verification = readJsonFile(path.join(HARDWARE_DIR, 'kicad', 'kicad_verification_report.json'));
      const schSize = fs.statSync(path.join(HARDWARE_DIR, 'kicad', 'ABYSS_SCAN.kicad_sch')).size;
      const pcbPath = path.join(HARDWARE_DIR, 'kicad', 'ABYSS_SCAN.kicad_pcb');
      const pcbText = fs.readFileSync(pcbPath, 'utf-8');
      return Response.json({
        verification,
        pcb_preview_excerpt: pcbText.slice(0, 4000),
        files: ['ABYSS_SCAN.kicad_pro', 'ABYSS_SCAN.kicad_sch', 'ABYSS_SCAN.kicad_pcb'],
        sch_size_bytes: schSize,
        pcb_size_bytes: Buffer.byteLength(pcbText, 'utf-8'),
      });
    }

    if (apiPath === '/api/hardware/spice-netlist' && method === 'GET') {
      return Response.json({
        filename: 'abyss_scan_tx_rx.cir',
        content: fs.readFileSync(path.join(HARDWARE_DIR, 'spice', 'abyss_scan_tx_rx.cir'), 'utf-8'),
      });
    }

    if (apiPath === '/api/hardware/firmware' && method === 'GET') {
      return Response.json({
        filename: 'abyss_scan_firmware.ino',
        content: fs.readFileSync(path.join(HARDWARE_DIR, 'firmware', 'abyss_scan_firmware.ino'), 'utf-8'),
      });
    }

    if (apiPath === '/api/reports/engineering-package.zip' && method === 'GET') {
      const zip = new JSZip();
      const addFolder = (dir: string, prefix: string) => {
        if (!fs.existsSync(dir)) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (entry.name === '__pycache__' || entry.name === 'parts_stl') continue;
          const full = path.join(dir, entry.name);
          const rel = `${prefix}/${entry.name}`;
          if (entry.isDirectory()) addFolder(full, rel);
          else zip.file(rel, fs.readFileSync(full));
        }
      };
      addFolder(HARDWARE_DIR, 'hardware');
      addFolder(DOCS_DIR, 'documentation');
      const readme = path.join(ROOT_DIR, 'README.md');
      if (fs.existsSync(readme)) zip.file('README.md', fs.readFileSync(readme));
      const zipBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      return new Response(new Uint8Array(zipBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': 'attachment; filename="ABYSS_SCAN_SIH26064_Engineering_Package.zip"',
        },
      });
    }

    // --- Pure Simulation Endpoints ---
    if (apiPath === '/api/sim/circuit/scenarios' && method === 'GET') return Response.json(CIRCUIT_PRESETS);
    if (apiPath === '/api/scenarios' && method === 'GET') return Response.json(SCENARIO_LIBRARY);

    if (apiPath === '/api/sim/circuit' && method === 'POST') return Response.json(simulateElectronicsBench(await req.json()));
    if (apiPath === '/api/sim/em' && method === 'POST') return Response.json(computeEmResponse(await req.json()));
    if (apiPath === '/api/sim/magnetic' && method === 'POST') return Response.json(computeMagneticProfile(await req.json()));
    if (apiPath === '/api/sim/dsp' && method === 'POST') return Response.json(runSignalProcessing(await req.json()));
    if (apiPath === '/api/sim/mineral-interpret' && method === 'POST') return Response.json(interpretMineralTarget(await req.json()));

    if (apiPath === '/api/engineering/power' && method === 'POST') return Response.json(calculatePowerBudget(await req.json()));
    if (apiPath === '/api/engineering/pressure' && method === 'POST') return Response.json(calculatePressureEnvelope(await req.json()));
    if (apiPath === '/api/engineering/cost' && method === 'POST') {
      const body = await req.json();
      const ov = body?.overrides || {};
      const hw = readJsonFile(path.join(HARDWARE_DIR, 'bom', 'ABYSS_SCAN_BOM.json'));
      const subsystems: Record<string, number> = {};
      const items = (hw.bom as any[]).map((item) => {
        const unit = Number(ov[item.ref] ?? item.indicative_unit_usd);
        const ext = +(unit * item.qty).toFixed(2);
        subsystems[item.subsystem] = +((subsystems[item.subsystem] || 0) + ext).toFixed(2);
        return { ...item, indicative_unit_usd: unit, extended_usd: ext };
      });
      const totalUsd = +Object.values(subsystems).reduce((a, b) => a + b, 0).toFixed(2);
      return Response.json({
        disclaimer: 'All prices are indicative engineering budget estimates, NOT confirmed supplier quotations.',
        total_indicative_usd: totalUsd,
        total_indicative_inr: Math.round(totalUsd * 85.5),
        estimated_daily_survey_op_usd: +(totalUsd * 0.08 + 120).toFixed(2),
        by_subsystem: Object.entries(subsystems).map(([subsystem, usd]) => ({ subsystem, usd })),
        items,
      });
    }

    // --- Database-Backed Auth, Config, Missions & Reports ---
    await ensureSeeded();
    const db = getDbClient();

    if (apiPath === '/api/auth/login' && method === 'POST') {
      const { username, password } = await req.json();
      if (!username || !password) return jsonError('Username and password are required', 400);
      const rows = await db.sql<any>`SELECT * FROM users WHERE username = ${String(username)} LIMIT 1`;
      const u = rows[0];
      if (!u || !(await bcrypt.compare(String(password), u.hashed_password))) {
        return jsonError('Invalid username or password', 401);
      }
      if (!u.is_active) return jsonError('Account disabled', 403);
      const token = await new SignJWT({ sub: u.username, role: u.role })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime('8h')
        .sign(JWT_SECRET);
      await audit(u.username, u.role, 'LOGIN', 'auth', 'User signed in via Netlify Functions');
      return Response.json({
        access_token: token,
        token_type: 'bearer',
        user: { id: u.id, username: u.username, email: u.email, full_name: u.full_name, role: u.role },
      });
    }

    if (apiPath === '/api/auth/me' && method === 'GET') {
      const user = await authenticateRequest(req);
      if (!user) return jsonError('Authentication credentials required', 401);
      return Response.json(user);
    }

    if (apiPath === '/api/users') {
      const user = await authenticateRequest(req);
      if (!user) return jsonError('Authentication credentials required', 401);
      if (user.role !== 'Administrator') return jsonError(`Role '${user.role}' is not permitted. Required: Administrator`, 403);

      if (method === 'GET') {
        const list = await db.sql`SELECT id, username, email, full_name, role, is_active FROM users ORDER BY id ASC`;
        return Response.json(list);
      }
      if (method === 'POST') {
        const body = await req.json();
        if (!ROLES.includes(body.role)) return jsonError(`Invalid role. Allowed: ${ROLES.join(', ')}`, 400);
        const dup = await db.sql`SELECT id FROM users WHERE username = ${body.username} OR email = ${body.email} LIMIT 1`;
        if (dup.length > 0) return jsonError('Username or email already exists', 409);
        const hash = await bcrypt.hash(String(body.password), 8);
        const ins = await db.sql<any>`
          INSERT INTO users (username, email, full_name, role, hashed_password, is_active)
          VALUES (${body.username}, ${body.email}, ${body.full_name}, ${body.role}, ${hash}, true)
          RETURNING id, username, role
        `;
        await audit(user.username, user.role, 'CREATE_USER', `user:${body.username}`, `Role=${body.role}`);
        return Response.json(ins[0], { status: 201 });
      }
    }

    if (apiPath === '/api/audit-logs' && method === 'GET') {
      const user = await authenticateRequest(req);
      if (!user) return jsonError('Authentication credentials required', 401);
      if (!['Administrator', 'Hardware Design Engineer', 'Geophysical Analyst'].includes(user.role)) {
        return jsonError(`Role '${user.role}' is not permitted to inspect audit logs`, 403);
      }
      const logs = await db.sql`SELECT id, username, role, action, resource, details, timestamp FROM audit_logs ORDER BY id DESC LIMIT 100`;
      return Response.json(logs);
    }

    if (apiPath === '/api/hardware/config') {
      if (method === 'GET') {
        const rows = await db.sql`SELECT * FROM hardware_configs ORDER BY id ASC LIMIT 1`;
        if (!rows[0]) return jsonError('Hardware config not found', 404);
        return Response.json(rows[0]);
      }
      if (method === 'PUT') {
        const user = await authenticateRequest(req);
        if (!user) return jsonError('Authentication credentials required', 401);
        if (!['Administrator', 'Hardware Design Engineer', 'Survey Operator'].includes(user.role)) {
          return jsonError(`Role '${user.role}' is not permitted to modify hardware configuration`, 403);
        }
        const b = await req.json();
        await db.sql`
          UPDATE hardware_configs SET
            tx_frequency_hz = ${Number(b.tx_frequency_hz)},
            tx_current_a = ${Number(b.tx_current_a)},
            tx_turns = ${Number(b.tx_turns)},
            tx_radius_m = ${Number(b.tx_radius_m)},
            rx_turns = ${Number(b.rx_turns)},
            rx_radius_m = ${Number(b.rx_radius_m)},
            rx_gain_total = ${Number(b.rx_gain_total)},
            sensor_altitude_m = ${Number(b.sensor_altitude_m)},
            operating_depth_m = ${Number(b.operating_depth_m)},
            pressure_sensor_type = ${String(b.pressure_sensor_type || 'Keller 7LD-100bar')},
            battery_capacity_wh = ${Number(b.battery_capacity_wh ?? 76.8)},
            updated_by = ${user.username},
            updated_at = NOW()
          WHERE id = (SELECT id FROM hardware_configs ORDER BY id ASC LIMIT 1)
        `;
        await audit(user.username, user.role, 'UPDATE_HW_CONFIG', 'hardware_config', `f=${b.tx_frequency_hz}Hz, I=${b.tx_current_a}A, depth=${b.operating_depth_m}m`);
        return Response.json({ status: 'updated', updated_by: user.username });
      }
    }

    if (apiPath === '/api/missions') {
      if (method === 'GET') {
        const ms = await db.sql<any>`SELECT * FROM missions ORDER BY id DESC`;
        return Response.json(
          ms.map((m) => {
            const sum = { ...(m.summary_json || {}) };
            delete sum.terrain_grid;
            return {
              id: m.id,
              name: m.name,
              scenario_id: m.scenario_id,
              status: m.status,
              region_name: m.region_name,
              target_depth_m: m.target_depth_m,
              grid_spacing_m: m.grid_spacing_m,
              survey_width_m: m.survey_width_m,
              survey_length_m: m.survey_length_m,
              seed: m.seed,
              created_by: m.created_by,
              created_at: m.created_at,
              summary: sum,
            };
          }),
        );
      }
      if (method === 'POST') {
        const user = await authenticateRequest(req);
        if (!user) return jsonError('Authentication credentials required', 401);
        if (!['Administrator', 'Hardware Design Engineer', 'Survey Operator', 'Geophysical Analyst'].includes(user.role)) {
          return jsonError(`Role '${user.role}' cannot execute missions`, 403);
        }
        const b = await req.json();
        const sim = generateSurveyMissionData(b);
        const sumJson = JSON.stringify({ ...sim.summary, anomalies: sim.anomalies, terrain_grid: sim.terrain_grid });
        const ins = await db.sql<{ id: number }>`
          INSERT INTO missions (name, scenario_id, status, region_name, target_depth_m, grid_spacing_m, survey_width_m, survey_length_m, seed, created_by, summary_json)
          VALUES (${b.name}, ${b.scenario_id || 'massive_sulphide'}, 'COMPLETED', ${b.region_name || 'Synthetic Basin'}, ${b.target_depth_m || sim.scenario.depth_m}, ${b.grid_spacing_m || 16.6}, ${b.survey_width_m || 100}, ${b.survey_length_m || 100}, ${b.seed || sim.scenario.seed}, ${user.username}, ${sumJson}::jsonb)
          RETURNING id
        `;
        const mid = ins[0].id;
        for (const r of sim.records) {
          await db.sql`
            INSERT INTO telemetry_records (
              mission_id, sample_idx, timestamp_utc, x_m, y_m, depth_m, altitude_m, heading_deg,
              em_inphase_mv, em_quad_mv, em_apparent_cond, mag_x_nt, mag_y_nt, mag_z_nt, mag_total_nt,
              water_temp_c, battery_v, power_w, position_uncertainty_m, sensor_state, anomaly_score
            ) VALUES (
              ${mid}, ${r.sample_idx}, ${r.timestamp_utc}, ${r.x_m}, ${r.y_m}, ${r.depth_m}, ${r.altitude_m}, ${r.heading_deg},
              ${r.em_inphase_mv}, ${r.em_quad_mv}, ${r.em_apparent_cond}, ${r.mag_x_nt}, ${r.mag_y_nt}, ${r.mag_z_nt}, ${r.mag_total_nt},
              ${r.water_temp_c}, ${r.battery_v}, ${r.power_w}, ${r.position_uncertainty_m}, ${r.sensor_state}, ${r.anomaly_score}
            )
          `;
        }
        await audit(user.username, user.role, 'CREATE_MISSION', `mission:${mid}`, `Scenario=${b.scenario_id}, Samples=${sim.records.length}`);
        return Response.json({ id: mid, name: b.name, summary: sim.summary, anomaly_count: sim.anomalies.length });
      }
    }

    const missionMatch = apiPath.match(/^\/api\/missions\/(\d+)(?:\/export\/(csv|json))?$/);
    if (missionMatch && method === 'GET') {
      const mid = Number(missionMatch[1]);
      const exportFmt = missionMatch[2];
      const ms = await db.sql<any>`SELECT * FROM missions WHERE id = ${mid} LIMIT 1`;
      if (!ms[0]) return jsonError('Mission not found', 404);
      const recs = await db.sql<any>`SELECT * FROM telemetry_records WHERE mission_id = ${mid} ORDER BY sample_idx ASC`;
      if (exportFmt === 'csv') {
        const hdr = ['sample_idx', 'timestamp_utc', 'x_m', 'y_m', 'depth_m', 'altitude_m', 'heading_deg', 'em_inphase_mv', 'em_quad_mv', 'em_apparent_cond', 'mag_x_nt', 'mag_y_nt', 'mag_z_nt', 'mag_total_nt', 'water_temp_c', 'battery_v', 'power_w', 'position_uncertainty_m', 'sensor_state', 'anomaly_score'];
        const lines = [hdr.join(','), ...recs.map((r) => hdr.map((k) => r[k]).join(','))];
        return new Response(lines.join('\n'), {
          status: 200,
          headers: { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="ABYSS_SCAN_Mission_${mid}.csv"` },
        });
      }
      const payload = {
        mission: { ...ms[0], summary: ms[0].summary_json || {} },
        records: recs,
      };
      if (exportFmt === 'json') {
        return new Response(JSON.stringify(payload, null, 2), {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="ABYSS_SCAN_Mission_${mid}.json"` },
        });
      }
      return Response.json(payload);
    }

    const pdfMatch = apiPath.match(/^\/api\/reports\/mission-pdf\/(\d+)$/);
    if (pdfMatch && method === 'GET') {
      const mid = Number(pdfMatch[1]);
      const ms = await db.sql<any>`SELECT * FROM missions WHERE id = ${mid} LIMIT 1`;
      if (!ms[0]) return jsonError('Mission not found', 404);
      const m = ms[0];
      const sum = m.summary_json || {};
      const pdfBytes = await new Promise<Buffer>((resolve) => {
        const doc = new PDFDocument({ size: 'A4', margin: 45 });
        const chunks: Buffer[] = [];
        doc.on('data', (c: Buffer) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.fontSize(16).text('ABYSS-SCAN (SIH26064) — Synthetic Survey Mission Report');
        doc.fontSize(10).text('Team Mission Tech | Saveetha School of Engineering | Ministry of Earth Sciences (MoES)');
        doc.moveDown();
        doc.text(`Mission ID: ${m.id} | Name: ${m.name}`);
        doc.text(`Scenario: ${m.scenario_id} | Region: ${m.region_name}`);
        doc.text(`Target Depth: ${m.target_depth_m} m | Grid: ${m.survey_width_m}m x ${m.survey_length_m}m`);
        doc.text(`Max Apparent Conductivity (Modelled): ${sum.max_em_apparent_cond_sm ?? 'N/A'} S/m`);
        doc.text(`Detected Candidate Anomalies: ${sum.anomaly_count ?? 0}`);
        doc.text(`Min Battery Voltage: ${sum.min_battery_v ?? 'N/A'} V | Avg Power: ${sum.avg_power_w ?? 'N/A'} W`);
        doc.moveDown();
        doc.text('DISCLOSURE: All sensor telemetry and anomaly interpretations in this report are synthetic/modelled.');
        doc.end();
      });
      return new Response(new Uint8Array(pdfBytes), {
        status: 200,
        headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="ABYSS_SCAN_Report_Mission_${mid}.pdf"` },
      });
    }

    return jsonError(`Endpoint not found: ${method} ${apiPath}`, 404);
  } catch (err: any) {
    return jsonError(err?.message || 'Internal Server Error', 500);
  }
};

export const config: Config = {
  path: ['/api/*', '/.netlify/functions/api/*'],
};
