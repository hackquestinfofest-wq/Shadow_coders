import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { INITIAL_ALERTS, INITIAL_CASES } from "../src/data/seedData.ts";
import { INITIAL_DEMO_REGISTRY_REPORTS } from "../src/features/awareness/data/mockReports.ts";
import { hashPassword } from "./security.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, "..");
const MIGRATIONS_DIR = path.resolve(PROJECT_ROOT, "migrations");

export const EXPECTED_MIGRATIONS = [
  { version: "001", name: "local_core", file: "001_local_core.sql" },
  {
    version: "002",
    name: "local_chat_and_registry",
    file: "002_local_chat_and_registry.sql",
  },
  {
    version: "003",
    name: "enforce_two_roles",
    file: "003_enforce_two_roles.sql",
  },
  {
    version: "004",
    name: "team_totp_mfa",
    file: "004_team_totp_mfa.sql",
  },
];

export const EXPECTED_TABLES = [
  "schema_migrations",
  "users",
  "sessions",
  "cases",
  "alerts",
  "activity_logs",
  "access_policies",
  "registry_reports",
  "guardian_links",
  "guardian_requests",
  "chat_sessions",
  "chat_messages",
  "ai_usage",
];

export function resolveDbPath(): string {
  const override = process.env.CYBERRESOLVE_DB_PATH?.trim();
  if (override) {
    return override === ":memory:" ? ":memory:" : path.resolve(override);
  }
  if (process.env.VERCEL) {
    return path.join("/tmp", "cyberresolve.db");
  }
  return path.resolve(PROJECT_ROOT, "data", "cyberresolve.db");
}

let cachedDb: DatabaseSync | null = null;
let cachedDbPath: string | null = null;

export function getDatabase(): DatabaseSync {
  const targetPath = resolveDbPath();
  if (cachedDb && cachedDbPath === targetPath) {
    return cachedDb;
  }
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore close errors
    }
  }
  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  db.exec("PRAGMA foreign_keys = ON;");
  if (targetPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  applyMigrations(db);
  seedInitialData(db);
  cachedDb = db;
  cachedDbPath = targetPath;
  return db;
}

export function closeDatabase(): void {
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore
    }
    cachedDb = null;
    cachedDbPath = null;
  }
}

export function applyMigrations(db: DatabaseSync): void {
  db.exec(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );`
  );

  const appliedStmt = db.prepare(
    "SELECT version FROM schema_migrations WHERE version = ?"
  );
  const insertMigration = db.prepare(
    "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)"
  );

  for (const mig of EXPECTED_MIGRATIONS) {
    const existing = appliedStmt.get(mig.version) as { version?: string } | undefined;
    if (existing?.version) continue;

    const sqlPath = path.resolve(MIGRATIONS_DIR, mig.file);
    const sql = fs.readFileSync(sqlPath, "utf8");
    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec("BEGIN;");
    try {
      db.exec(sql);
      insertMigration.run(mig.version, mig.name, new Date().toISOString());
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    } finally {
      db.exec("PRAGMA foreign_keys = ON;");
    }
  }
}

export function seedInitialData(db: DatabaseSync): void {
  const userCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM users")
    .get() as { cnt: number };

  if (userCountRow.cnt === 0) {
    const now = new Date().toISOString();
    const insertUser = db.prepare(
      `INSERT INTO users (
        id, display_name, email, password_hash, allow_demo_placeholder,
        role, account_label, badge_id, email_verified, email_verified_at, verification_method,
        is_test_account, mfa_enabled, is_suspended, guardian_enabled, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)`
    );

    insertUser.run(
      "usr_demo_citizen_1042",
      "Asha Kulkarni",
      "asha.kulkarni@example.in",
      hashPassword(crypto.randomBytes(16).toString("hex")),
      1,
      "citizen",
      "User",
      null,
      1,
      now,
      "auto_confirmed",
      1,
      0,
      "2026-12-08T09:00:00Z"
    );

    insertUser.run(
      "usr_demo_guardian_2001",
      "Priya Kulkarni",
      "priya.guardian@example.in",
      hashPassword(crypto.randomBytes(16).toString("hex")),
      0,
      "citizen",
      "Guardian",
      null,
      1,
      now,
      "auto_confirmed",
      1,
      0,
      "2026-12-08T09:10:00Z"
    );

    insertUser.run(
      "usr_demo_team_409",
      "Inspector Desai",
      "inspector.desai@cybercell.demo",
      hashPassword(crypto.randomBytes(16).toString("hex")),
      1,
      "team",
      "Cybersecurity Team",
      "CYB-MH-409",
      1,
      now,
      "auto_confirmed",
      1,
      1,
      "2026-12-08T09:15:00Z"
    );
  }

  const caseCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM cases")
    .get() as { cnt: number };

  if (caseCountRow.cnt === 0) {
    const insertCase = db.prepare(
      `INSERT INTO cases (
        id, owner_id, title, category, reported_by, language, incident_date,
        amount_inr, transaction_id_typed, transaction_id_receipt,
        has_transaction_mismatch, suspect_upi, suspect_phone, suspect_url,
        evidence_hash, evidence_file_name, narrative, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const c of INITIAL_CASES) {
      insertCase.run(
        c.id,
        "usr_demo_citizen_1042",
        c.title,
        c.category,
        c.reportedBy,
        c.language,
        c.incidentDate,
        c.amountInr,
        c.transactionIdTyped,
        c.transactionIdReceipt,
        c.hasTransactionMismatch ? 1 : 0,
        c.suspectUpi,
        c.suspectPhone,
        c.suspectUrl,
        c.evidenceHash,
        c.evidenceFileName,
        c.narrative,
        c.status,
        c.createdAt
      );
    }
  }

  const alertCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM alerts")
    .get() as { cnt: number };

  if (alertCountRow.cnt === 0) {
    const insertAlert = db.prepare(
      `INSERT INTO alerts (
        id, title, category, severity, summary, red_flags, what_to_do, published_at, linked_case_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const a of INITIAL_ALERTS) {
      insertAlert.run(
        a.id,
        a.title,
        a.category,
        a.severity,
        a.summary,
        JSON.stringify(a.redFlags),
        a.whatToDo,
        a.publishedAt,
        a.linkedCaseCount
      );
    }
  }

  const regCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM registry_reports")
    .get() as { cnt: number };

  if (regCountRow.cnt === 0) {
    const insertReg = db.prepare(
      `INSERT INTO registry_reports (
        id, owner_id, identifier_type, identifier, normalized_identifier,
        scam_category, reported_loss_inr, location, incident_date, description,
        risk_status, moderation, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'reviewed', 1, ?)`
    );

    for (const r of INITIAL_DEMO_REGISTRY_REPORTS) {
      insertReg.run(
        r.id,
        "usr_demo_citizen_1042",
        r.identifierType,
        r.identifier,
        r.normalizedIdentifier,
        r.scamCategory,
        r.reportedLossInr,
        r.location,
        r.incidentDate,
        r.description,
        r.riskStatus,
        `${r.incidentDate}T12:00:00Z`
      );
    }
  }

  const guardianLinkCount = db
    .prepare("SELECT COUNT(*) as cnt FROM guardian_links")
    .get() as { cnt: number };

  if (guardianLinkCount.cnt === 0) {
    const insertLink = db.prepare(
      `INSERT INTO guardian_links (
        id, owner_id, guardian_user_id, display_name, relationship, contact_hint, status, invited_at, is_mock
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    insertLink.run(
      "grd-demo-1",
      "usr_demo_citizen_1042",
      "usr_demo_guardian_2001",
      "Priya Kulkarni (Mock Guardian)",
      "Daughter",
      "+91 98••• ••210",
      "linked",
      "2026-12-01"
    );
    insertLink.run(
      "grd-demo-2",
      "usr_demo_citizen_1042",
      null,
      "Vikram Naik (Mock Guardian)",
      "Son",
      "+91 97••• ••408",
      "pending",
      "2026-12-10"
    );
  }

  const guardianReqCount = db
    .prepare("SELECT COUNT(*) as cnt FROM guardian_requests")
    .get() as { cnt: number };

  if (guardianReqCount.cnt === 0) {
    db.prepare(
      `INSERT INTO guardian_requests (
        id, owner_id, user_display_name, guardian_id, guardian_name,
        category, requested_amount_inr, masked_identifier, warning_reason,
        response_status, requested_at, is_simulated
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      "GREQ-101",
      "usr_demo_citizen_1042",
      "Asha Kulkarni",
      "grd-demo-1",
      "Priya Kulkarni (Mock Guardian)",
      "UPI Refund QR Check",
      15000,
      "de••@bank",
      "QR code asked for ₹15,000 payment while caller claimed it was a refund; 4 community demo reports found.",
      "recommend_stop",
      "2026-12-11 10:24 IST"
    );
  }

  const chatCount = db
    .prepare("SELECT COUNT(*) as cnt FROM chat_sessions")
    .get() as { cnt: number };

  if (chatCount.cnt === 0) {
    db.prepare(
      "INSERT INTO chat_sessions (id, owner_id, title, created_at) VALUES (?, ?, ?, ?)"
    ).run(
      "CHAT-DEMO-1042",
      "usr_demo_citizen_1042",
      "AI Complaint Intake — UPI Refund Support",
      "2026-12-08T10:12:00Z"
    );
    const insertMsg = db.prepare(
      "INSERT INTO chat_messages (id, session_id, owner_id, role, content, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    insertMsg.run(
      "MSG-DEMO-1",
      "CHAT-DEMO-1042",
      "usr_demo_citizen_1042",
      "user",
      "Caller posed as electricity bill support from +91 98200 11142 and sent collect request to helpdesk.pay@okaxis for Rs. 14500.",
      "2026-12-08T10:12:05Z"
    );
    insertMsg.run(
      "MSG-DEMO-2",
      "CHAT-DEMO-1042",
      "usr_demo_citizen_1042",
      "assistant",
      "Extracted structured intake: Category=UPI / Payment Fraud, Suspect UPI=helpdesk.pay@okaxis, Amount=14500. Recommended calling 1930 and alerting your bank.",
      "2026-12-08T10:12:09Z"
    );
  }

  const policyCount = db
    .prepare("SELECT COUNT(*) as cnt FROM access_policies")
    .get() as { cnt: number };

  if (policyCount.cnt === 0) {
    const insertPolicy = db.prepare(
      `INSERT INTO access_policies (
        id, table_name, policy_name, operation, allowed_roles, rule_expression, enforced
      ) VALUES (?, ?, ?, ?, ?, ?, 1)`
    );
    const policies: Array<[string, string, string, string, string, string]> = [
      [
        "pol_users_cli",
        "users",
        "local_cli_admin_only",
        "SELECT/INSERT/UPDATE",
        "local-terminal-only",
        "Password hashes never exposed over HTTP; admin creation/reset restricted to npm run manage",
      ],
      [
        "pol_cases_owner_team",
        "cases",
        "owner_or_mfa_team_access",
        "SELECT/INSERT/UPDATE",
        "citizen (owner), team (AAL2)",
        "owner_id = session.user_id OR (role = 'team' AND aal = 'aal2')",
      ],
      [
        "pol_alerts_public_read",
        "alerts",
        "public_read_team_publish",
        "SELECT / INSERT",
        "anon/citizen (SELECT), team (INSERT)",
        "Public awareness read; publishing restricted to team role",
      ],
      [
        "pol_registry_privacy",
        "registry_reports",
        "aggregate_public_private_reports",
        "SELECT/INSERT/UPDATE",
        "anon/citizen (aggregate), owner/team (rows)",
        "Public lookup returns reviewed counts/totals only; private reporter rows restricted",
      ],
      [
        "pol_guardian_consent",
        "guardian_links",
        "owner_and_guardian_consent",
        "SELECT/INSERT/UPDATE",
        "citizen, guardian",
        "owner_id = user_id OR guardian_user_id = user_id; revocation enforced",
      ],
      [
        "pol_guardian_req",
        "guardian_requests",
        "linked_guardian_only",
        "SELECT/INSERT/UPDATE",
        "citizen, guardian",
        "owner_id = user_id OR guardian link status = 'linked'",
      ],
      [
        "pol_chat_owner",
        "chat_messages",
        "owner_private_history",
        "SELECT/INSERT",
        "owner, local-terminal-only",
        "owner_id = session.user_id; cross-user HTTP reads denied",
      ],
    ];
    for (const p of policies) {
      insertPolicy.run(...p);
    }
  }
}

export function logActivity(
  db: DatabaseSync,
  actorId: string | null,
  action: string,
  tableName: string,
  recordId: string,
  details = ""
): void {
  db.prepare(
    `INSERT INTO activity_logs (actor_id, action, table_name, record_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(actorId, action, tableName, recordId, details, new Date().toISOString());
}
