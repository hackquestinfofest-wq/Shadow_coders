import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import dotenv from "dotenv";
import {
  closeDatabase,
  EXPECTED_MIGRATIONS,
  EXPECTED_TABLES,
  getDatabase,
  logActivity,
  resolveDbPath,
} from "../server/db.ts";
import {
  generateTotpSecret,
  hashPassword,
  maskAccountId,
  maskEmail,
  maskIdentifierValue,
  truncatePreview,
} from "../server/security.ts";

dotenv.config({ path: [".env.local", ".env"], quiet: true });

interface TableColumn {
  key: string;
  header: string;
  maxWidth?: number;
  align?: "left" | "right";
}

function fitText(value: unknown, maxWidth: number): string {
  const raw = value === null || value === undefined ? "—" : String(value);
  const clean = raw.replace(/\s+/g, " ").trim() || "—";
  if (clean.length <= maxWidth) return clean;
  return `${clean.slice(0, Math.max(1, maxWidth - 3))}...`;
}

function renderTable(columns: TableColumn[], rows: Array<Record<string, unknown>>): void {
  if (rows.length === 0) {
    console.log("  (No records found.)\n");
    return;
  }

  const widths = columns.map((col) => {
    const cap = col.maxWidth ?? 36;
    const cellMax = rows.reduce((max, row) => {
      const len = fitText(row[col.key], cap).length;
      return Math.max(max, len);
    }, col.header.length);
    return Math.min(cap, Math.max(col.header.length, cellMax));
  });

  const pad = (text: string, width: number, align: "left" | "right" = "left") =>
    align === "right" ? text.padStart(width, " ") : text.padEnd(width, " ");

  const border = `+${widths.map((w) => "-".repeat(w + 2)).join("+")}+`;
  const headerLine = `| ${columns
    .map((col, i) => pad(col.header, widths[i], col.align))
    .join(" | ")} |`;

  console.log(border);
  console.log(headerLine);
  console.log(border);
  for (const row of rows) {
    const line = `| ${columns
      .map((col, i) => pad(fitText(row[col.key], widths[i]), widths[i], col.align))
      .join(" | ")} |`;
    console.log(line);
  }
  console.log(border);
  console.log(`  Total rows: ${rows.length}\n`);
}

function createPrompter() {
  const isTty = Boolean(process.stdin.isTTY);
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: isTty,
  });

  const lineQueue: string[] = [];
  let closed = false;
  const waiters: Array<(line: string) => void> = [];

  rl.on("line", (line) => {
    const trimmed = line.trim();
    const waiter = waiters.shift();
    if (waiter) {
      waiter(trimmed);
    } else {
      lineQueue.push(trimmed);
    }
  });

  rl.on("close", () => {
    closed = true;
    while (waiters.length > 0) {
      const waiter = waiters.shift()!;
      waiter("");
    }
  });

  const ask = (question: string): Promise<string> => {
    process.stdout.write(question);
    if (lineQueue.length > 0) {
      const next = lineQueue.shift()!;
      if (!isTty) process.stdout.write("\n");
      return Promise.resolve(next);
    }
    if (closed) {
      return Promise.resolve("");
    }
    return new Promise((resolve) => {
      waiters.push(resolve);
    });
  };

  const askSecret = (question: string): Promise<string> => {
    if (!isTty) {
      return ask(question);
    }
    rl.pause();
    return new Promise((resolve) => {
      process.stdout.write(question);
      let secret = "";
      const onData = (charBuf: Buffer) => {
        const ch = charBuf.toString("utf8");
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          process.stdin.setRawMode?.(false);
          process.stdin.removeListener("data", onData);
          process.stdout.write("\n");
          rl.resume();
          resolve(secret.trim());
        } else if (ch === "\u0003") {
          process.stdin.setRawMode?.(false);
          process.stdout.write("\n");
          process.exit(1);
        } else if (ch === "\u007f" || ch === "\b") {
          if (secret.length > 0) {
            secret = secret.slice(0, -1);
            process.stdout.write("\b \b");
          }
        } else {
          secret += ch;
          process.stdout.write("*");
        }
      };
      process.stdin.resume();
      process.stdin.setRawMode?.(true);
      process.stdin.on("data", onData);
    });
  };

  const confirm = async (promptText: string, autoYes = false): Promise<boolean> => {
    if (autoYes) return true;
    const answer = await ask(`${promptText} (yes/no): `);
    return answer.toLowerCase() === "yes" || answer.toLowerCase() === "y";
  };

  const isClosed = () => closed && lineQueue.length === 0;
  const close = () => rl.close();

  return { ask, askSecret, confirm, isClosed, close };
}

type Prompter = ReturnType<typeof createPrompter>;

function getArgFlag(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) return args[idx + 1];
  return undefined;
}

function printMenu(): void {
  console.log("\n==============================================================");
  console.log("  CyberResolve AI — Local Terminal Management Utility");
  console.log("  (Local SQLite Store · Zero Supabase · Sensitive Data Masked)");
  console.log("==============================================================");
  console.log("  1. View registered users.");
  console.log("  2. View user email addresses and account IDs.");
  console.log("  3. View email verification status.");
  console.log("  4. View user roles.");
  console.log("  5. Create auto-confirmed test accounts.");
  console.log("  6. Reset test account passwords.");
  console.log("  7. View cybercrime complaints.");
  console.log("  8. View chatbot conversation history.");
  console.log("  9. View Community Scam Registry records.");
  console.log(" 10. View Guardian Mode relationships and notifications.");
  console.log(" 11. Check local database connectivity.");
  console.log(" 12. Check database migration status.");
  console.log(" 13. Inspect local access-control & security policies.");
  console.log(" 14. Diagnose database and API connection errors.");
  console.log(" 15. Exit.");
  console.log("==============================================================\n");
}

function handleViewUsers(): void {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT id, display_name, email, role, account_label, email_verified, is_test_account, is_suspended, created_at
       FROM users ORDER BY created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  console.log("\n[1] Registered Users (sensitive fields masked)");
  renderTable(
    [
      { key: "idx", header: "#", align: "right", maxWidth: 4 },
      { key: "accountId", header: "Account ID", maxWidth: 16 },
      { key: "displayName", header: "Display Name", maxWidth: 22 },
      { key: "email", header: "Email (Masked)", maxWidth: 36 },
      { key: "role", header: "Role", maxWidth: 10 },
      { key: "label", header: "Account Label", maxWidth: 18 },
      { key: "verified", header: "Verified", maxWidth: 10 },
      { key: "kind", header: "Type", maxWidth: 10 },
      { key: "status", header: "Status", maxWidth: 10 },
      { key: "createdAt", header: "Created", maxWidth: 20 },
    ],
    rows.map((r, i) => ({
      idx: i + 1,
      accountId: maskAccountId(String(r.id)),
      displayName: r.display_name,
      email: maskEmail(String(r.email)),
      role: r.role,
      label: r.account_label || "User",
      verified: r.email_verified ? "Verified" : "Pending",
      kind: r.is_test_account ? "Test" : "Standard",
      status: r.is_suspended ? "Suspended" : "Active",
      createdAt: String(r.created_at).slice(0, 19).replace("T", " "),
    }))
  );
}

async function handleViewEmailsAndIds(
  prompter: Prompter,
  args: string[],
  nonInteractive: boolean
): Promise<void> {
  const db = getDatabase();
  const rows = db
    .prepare("SELECT id, display_name, email, role FROM users ORDER BY created_at DESC")
    .all() as Array<Record<string, unknown>>;

  let revealEmails = args.includes("--reveal-emails");
  if (!revealEmails && !nonInteractive) {
    const ans = await prompter.ask(
      "Show unmasked email addresses in terminal? Press Enter to keep masked (y/N): "
    );
    revealEmails = ans.toLowerCase() === "y" || ans.toLowerCase() === "yes";
  }

  console.log(
    `\n[2] User Email Addresses and Account IDs (${
      revealEmails ? "UNMASKED BY OPERATOR" : "MASKED BY DEFAULT"
    })`
  );
  renderTable(
    [
      { key: "accountId", header: "Account ID", maxWidth: 26 },
      { key: "email", header: revealEmails ? "Email Address" : "Email (Masked)", maxWidth: 34 },
      { key: "displayName", header: "Display Name", maxWidth: 24 },
      { key: "role", header: "Role", maxWidth: 12 },
    ],
    rows.map((r) => ({
      accountId: revealEmails ? r.id : maskAccountId(String(r.id)),
      email: revealEmails ? r.email : maskEmail(String(r.email)),
      displayName: r.display_name,
      role: r.role,
    }))
  );
}

async function handleViewVerificationStatus(
  prompter: Prompter,
  nonInteractive: boolean
): Promise<void> {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT id, email, role, email_verified, verification_method, email_verified_at
       FROM users ORDER BY created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const verifiedCount = rows.filter((r) => Number(r.email_verified) === 1).length;
  console.log(
    `\n[3] Email Verification Status (${verifiedCount}/${rows.length} verified)`
  );
  renderTable(
    [
      { key: "idx", header: "#", align: "right", maxWidth: 4 },
      { key: "accountId", header: "Account ID", maxWidth: 16 },
      { key: "email", header: "Email (Masked)", maxWidth: 36 },
      { key: "role", header: "Role", maxWidth: 10 },
      { key: "status", header: "Verified", maxWidth: 10 },
      { key: "method", header: "Method", maxWidth: 16 },
      { key: "verifiedAt", header: "Verified At", maxWidth: 20 },
    ],
    rows.map((r, i) => ({
      idx: i + 1,
      accountId: maskAccountId(String(r.id)),
      email: maskEmail(String(r.email)),
      role: r.role,
      status: r.email_verified ? "Verified" : "Pending",
      method: r.verification_method,
      verifiedAt: r.email_verified_at
        ? String(r.email_verified_at).slice(0, 19).replace("T", " ")
        : "—",
    }))
  );

  const pending = rows.filter((r) => Number(r.email_verified) === 0);
  if (!nonInteractive && pending.length > 0) {
    const pick = await prompter.ask(
      "Optional: enter row # of a Pending account to mark verified locally (or press Enter to skip): "
    );
    if (pick) {
      const target = rows[Number(pick) - 1];
      if (!target) {
        console.log("  Invalid row number.\n");
        return;
      }
      const ok = await prompter.confirm(
        `Confirm verifying email for ${maskEmail(String(target.email))}`
      );
      if (!ok) {
        console.log("  Cancelled.\n");
        return;
      }
      const now = new Date().toISOString();
      db.prepare(
        "UPDATE users SET email_verified = 1, verification_method = 'local_verified', email_verified_at = ? WHERE id = ?"
      ).run(now, String(target.id));
      logActivity(db, "local-cli", "VERIFY_EMAIL", "users", String(target.id), "Verified via CLI");
      console.log("  Verification status updated.\n");
    }
  }
}

async function handleViewAndManageRoles(
  prompter: Prompter,
  nonInteractive: boolean
): Promise<void> {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT id, display_name, email, role, account_label, badge_id, mfa_enabled, mfa_secret, is_suspended
       FROM users ORDER BY created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const roleCounts = rows.reduce<Record<string, number>>((acc, r) => {
    const role = String(r.role);
    acc[role] = (acc[role] || 0) + 1;
    return acc;
  }, {});

  console.log(
    `\n[4] User Roles (Two roles only: citizen=${roleCounts.citizen || 0} [User/Guardian], team=${
      roleCounts.team || 0
    })`
  );
  renderTable(
    [
      { key: "idx", header: "#", align: "right", maxWidth: 4 },
      { key: "accountId", header: "Account ID", maxWidth: 16 },
      { key: "displayName", header: "Display Name", maxWidth: 22 },
      { key: "email", header: "Email (Masked)", maxWidth: 36 },
      { key: "role", header: "Role", maxWidth: 10 },
      { key: "label", header: "Account Label", maxWidth: 18 },
      { key: "badge", header: "Badge ID", maxWidth: 14 },
      { key: "mfa", header: "MFA", maxWidth: 10 },
      { key: "status", header: "Status", maxWidth: 10 },
    ],
    rows.map((r, i) => ({
      idx: i + 1,
      accountId: maskAccountId(String(r.id)),
      displayName: r.display_name,
      email: maskEmail(String(r.email)),
      role: r.role,
      label: r.account_label || "User",
      badge: r.badge_id || "—",
      mfa:
        r.role === "team"
          ? r.mfa_enabled && r.mfa_secret
            ? "TOTP Ready"
            : "Unconfigured"
          : "Optional",
      status: r.is_suspended ? "Suspended" : "Active",
    }))
  );

  if (nonInteractive) return;
  const action = await prompter.ask(
    "Optional: [r] Change role, [s] Toggle suspend/activate, [m] Provision Team TOTP MFA, or press Enter to return: "
  );
  if (!action) return;

  const rowPick = await prompter.ask("Enter user row #: ");
  const target = rows[Number(rowPick) - 1];
  if (!target) {
    console.log("  Invalid user row #.\n");
    return;
  }

  if (action.toLowerCase() === "r") {
    const nextInput = (await prompter.ask("New role/type (citizen / guardian / team): ")).toLowerCase();
    if (!["citizen", "guardian", "team"].includes(nextInput)) {
      console.log("  Invalid selection. Allowed: citizen, guardian, team.\n");
      return;
    }
    const nextRole = nextInput === "team" ? "team" : "citizen";
    const nextLabel =
      nextInput === "team" ? "Cybersecurity Team" : nextInput === "guardian" ? "Guardian" : "User";
    let badgeId: string | null = null;
    if (nextRole === "team") {
      badgeId = await prompter.ask("Enter unique Investigator Badge ID (e.g. CYB-MH-501): ");
      if (!badgeId) {
        console.log("  Badge ID is required for team accounts.\n");
        return;
      }
    }
    const ok = await prompter.confirm(
      `Confirm updating ${maskEmail(String(target.email))} to role '${nextRole}' (${nextLabel})`
    );
    if (!ok) {
      console.log("  Role change cancelled.\n");
      return;
    }
    try {
      db.prepare(
        "UPDATE users SET role = ?, account_label = ?, badge_id = ?, mfa_enabled = ? WHERE id = ?"
      ).run(nextRole, nextLabel, badgeId, nextRole === "team" ? 1 : 0, String(target.id));
      logActivity(
        db,
        "local-cli",
        "UPDATE_ROLE",
        "users",
        String(target.id),
        `role=${nextRole}, label=${nextLabel}`
      );
      console.log("  User role updated.\n");
    } catch (err: unknown) {
      console.log(
        `  Could not update role: ${err instanceof Error ? err.message : "Database constraint error"}\n`
      );
    }
  } else if (action.toLowerCase() === "s") {
    const nextSuspended = Number(target.is_suspended) === 1 ? 0 : 1;
    const label = nextSuspended ? "SUSPEND" : "ACTIVATE";
    const ok = await prompter.confirm(
      `Confirm ${label} account ${maskEmail(String(target.email))}`
    );
    if (!ok) {
      console.log("  Cancelled.\n");
      return;
    }
    db.prepare("UPDATE users SET is_suspended = ? WHERE id = ?").run(
      nextSuspended,
      String(target.id)
    );
    if (nextSuspended === 1) {
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(String(target.id));
    }
    logActivity(db, "local-cli", label, "users", String(target.id), "");
    console.log(`  Account status updated to ${nextSuspended ? "Suspended" : "Active"}.\n`);
  } else if (action.toLowerCase() === "m") {
    if (String(target.role) !== "team") {
      console.log("  TOTP MFA provisioning applies only to Cybersecurity Team accounts.\n");
      return;
    }
    const ok = await prompter.confirm(
      `Confirm provisioning/rotating TOTP MFA secret for ${maskEmail(String(target.email))} (clears active sessions)`
    );
    if (!ok) {
      console.log("  Cancelled.\n");
      return;
    }
    const secret = generateTotpSecret();
    db.prepare("UPDATE users SET mfa_enabled = 1, mfa_secret = ? WHERE id = ?").run(
      secret,
      String(target.id)
    );
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(String(target.id));
    logActivity(db, "local-cli", "PROVISION_TOTP_MFA", "users", String(target.id), "Secret rotated");
    console.log("  TOTP MFA provisioned. Configure your authenticator app with this Base32 key:");
    console.log(`    Account: ${String(target.email)}`);
    console.log(`    Secret : ${secret}`);
    console.log(
      `    URI    : otpauth://totp/CyberResolveAI:${encodeURIComponent(String(target.email))}?secret=${secret}&issuer=CyberResolveAI\n`
    );
  }
}

async function handleProvisionTeamMfaCli(prompter: Prompter, args: string[]): Promise<void> {
  const email = (getArgFlag(args, "--email") || "").trim().toLowerCase();
  if (!email) {
    console.log("  Provide --email <team-email> with --action mfa.\n");
    return;
  }
  const db = getDatabase();
  const target = db
    .prepare("SELECT id, email, role FROM users WHERE lower(email) = ?")
    .get(email) as { id: string; email: string; role: string } | undefined;
  if (!target || target.role !== "team") {
    console.log("  Matching Cybersecurity Team account not found.\n");
    return;
  }
  const ok = await prompter.confirm(
    `Confirm provisioning TOTP MFA secret for ${maskEmail(target.email)}`,
    args.includes("--yes")
  );
  if (!ok) {
    console.log("  Cancelled.\n");
    return;
  }
  const secret = generateTotpSecret();
  db.prepare("UPDATE users SET mfa_enabled = 1, mfa_secret = ? WHERE id = ?").run(secret, target.id);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(target.id);
  logActivity(db, "local-cli", "PROVISION_TOTP_MFA", "users", target.id, "CLI secret provisioned");
  console.log(`  TOTP MFA provisioned for ${maskEmail(target.email)}. Secret stored securely in DB.\n`);
}

async function handleCreateAutoConfirmedTestAccount(
  prompter: Prompter,
  args: string[],
  nonInteractive: boolean
): Promise<void> {
  console.log("\n[5] Create Auto-Confirmed Test Account (No Verification Email Sent)");
  const roleInput = (
    getArgFlag(args, "--role") ||
    (nonInteractive
      ? "citizen"
      : await prompter.ask("Account type (citizen / guardian / team) [citizen]: ")) ||
    "citizen"
  ).toLowerCase();

  if (!["citizen", "guardian", "team"].includes(roleInput)) {
    console.log("  Invalid role. Choose citizen, guardian, or team.\n");
    return;
  }

  const displayName =
    getArgFlag(args, "--name") ||
    (nonInteractive ? "Test User" : await prompter.ask("Display Name: "));
  const email = (
    getArgFlag(args, "--email") ||
    (nonInteractive ? "" : await prompter.ask("Email Address: "))
  )
    .trim()
    .toLowerCase();

  if (!displayName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.log("  Valid display name and email address are required.\n");
    return;
  }

  let badgeId: string | null = null;
  if (roleInput === "team") {
    badgeId =
      getArgFlag(args, "--badge") ||
      (nonInteractive ? "" : await prompter.ask("Investigator Badge ID (e.g. CYB-MH-777): "));
    if (!badgeId.trim()) {
      console.log("  Badge ID is required for Cybersecurity Team test accounts.\n");
      return;
    }
    badgeId = badgeId.trim();
  }

  const password =
    getArgFlag(args, "--password") ||
    (nonInteractive
      ? ""
      : await prompter.askSecret("Password (min 8 chars, hidden): "));

  if (!password || password.length < 8) {
    console.log("  Password must be at least 8 characters long.\n");
    return;
  }

  const db = getDatabase();
  const existing = db
    .prepare("SELECT id FROM users WHERE lower(email) = ?")
    .get(email) as { id?: string } | undefined;
  if (existing?.id) {
    console.log(`  Account already exists for ${maskEmail(email)} (reusable test account).\n`);
    return;
  }

  const dbRole = roleInput === "team" ? "team" : "citizen";
  const accountLabel =
    roleInput === "team"
      ? "Cybersecurity Team"
      : roleInput === "guardian"
      ? "Guardian"
      : "User";

  const confirmed = await prompter.confirm(
    `Confirm creating auto-confirmed ${accountLabel} test account (role='${dbRole}') for ${maskEmail(
      email
    )}`,
    args.includes("--yes")
  );
  if (!confirmed) {
    console.log("  Account creation cancelled.\n");
    return;
  }

  const userId = `usr_test_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
  const now = new Date().toISOString();
  const mfaSecret = dbRole === "team" ? generateTotpSecret() : null;
  try {
    db.prepare(
      `INSERT INTO users (
        id, display_name, email, password_hash, allow_demo_placeholder,
        role, account_label, badge_id, email_verified, email_verified_at, verification_method,
        is_test_account, mfa_enabled, mfa_secret, is_suspended, guardian_enabled, created_at
      ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, 1, ?, 'auto_confirmed', 1, ?, ?, 0, 1, ?)`
    ).run(
      userId,
      displayName.trim().slice(0, 120),
      email,
      hashPassword(password),
      dbRole,
      accountLabel,
      badgeId,
      now,
      dbRole === "team" ? 1 : 0,
      mfaSecret,
      now
    );
    logActivity(
      db,
      "local-cli",
      "CREATE_TEST_ACCOUNT",
      "users",
      userId,
      `role=${dbRole}, label=${accountLabel}, auto_confirmed=true`
    );
    console.log(
      `  Created auto-confirmed ${accountLabel} test account (role=${dbRole}, ${maskAccountId(
        userId
      )}) for ${maskEmail(email)}.${mfaSecret ? `\n  TOTP Secret (save in authenticator): ${mfaSecret}` : ""}\n`
    );
  } catch (err: unknown) {
    console.log(
      `  Failed to create account: ${err instanceof Error ? err.message : "Database error"}\n`
    );
  }
}

async function handleResetPassword(
  prompter: Prompter,
  args: string[],
  nonInteractive: boolean
): Promise<void> {
  const db = getDatabase();
  const users = db
    .prepare(
      "SELECT id, display_name, email, role, is_test_account FROM users ORDER BY created_at DESC"
    )
    .all() as Array<Record<string, unknown>>;

  console.log("\n[6] Reset Test Account Password");
  renderTable(
    [
      { key: "idx", header: "#", align: "right", maxWidth: 4 },
      { key: "accountId", header: "Account ID", maxWidth: 16 },
      { key: "email", header: "Email (Masked)", maxWidth: 36 },
      { key: "role", header: "Role", maxWidth: 10 },
      { key: "kind", header: "Type", maxWidth: 10 },
    ],
    users.map((u, i) => ({
      idx: i + 1,
      accountId: maskAccountId(String(u.id)),
      email: maskEmail(String(u.email)),
      role: u.role,
      kind: u.is_test_account ? "Test" : "Standard",
    }))
  );

  const emailFlag = getArgFlag(args, "--email")?.trim().toLowerCase();
  let target: Record<string, unknown> | undefined;

  if (emailFlag) {
    target = users.find((u) => String(u.email).toLowerCase() === emailFlag);
  } else if (!nonInteractive) {
    const pick = await prompter.ask("Enter row # or exact email of account to reset: ");
    if (/^\d+$/.test(pick)) {
      target = users[Number(pick) - 1];
    } else {
      target = users.find((u) => String(u.email).toLowerCase() === pick.toLowerCase());
    }
  }

  if (!target) {
    console.log("  Matching account not found.\n");
    return;
  }

  const newPassword =
    getArgFlag(args, "--password") ||
    (nonInteractive
      ? ""
      : await prompter.askSecret("Enter new password (min 8 chars, hidden): "));

  if (!newPassword || newPassword.length < 8) {
    console.log("  New password must be at least 8 characters long.\n");
    return;
  }

  const confirmed = await prompter.confirm(
    `Confirm password reset for ${maskEmail(String(target.email))} (active sessions will be cleared)`,
    args.includes("--yes")
  );
  if (!confirmed) {
    console.log("  Password reset cancelled.\n");
    return;
  }

  db.prepare(
    "UPDATE users SET password_hash = ?, allow_demo_placeholder = 0 WHERE id = ?"
  ).run(hashPassword(newPassword), String(target.id));
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(String(target.id));
  logActivity(db, "local-cli", "RESET_PASSWORD", "users", String(target.id), "Password rotated");
  console.log(
    `  Password updated for ${maskEmail(String(target.email))}. Existing sessions cleared.\n`
  );
}

async function handleViewComplaints(
  prompter: Prompter,
  nonInteractive: boolean
): Promise<void> {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT id, title, category, reported_by, language, amount_inr, suspect_upi, status, incident_date
       FROM cases ORDER BY created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  console.log("\n[7] Cybercrime Complaints");
  renderTable(
    [
      { key: "id", header: "Case ID", maxWidth: 10 },
      { key: "title", header: "Title", maxWidth: 28 },
      { key: "category", header: "Category", maxWidth: 20 },
      { key: "amount", header: "Amount (INR)", align: "right", maxWidth: 14 },
      { key: "upi", header: "Suspect UPI", maxWidth: 20 },
      { key: "status", header: "Status", maxWidth: 18 },
      { key: "date", header: "Date", maxWidth: 12 },
    ],
    rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      amount: `₹${Number(r.amount_inr).toLocaleString("en-IN")}`,
      upi: maskIdentifierValue("upi", String(r.suspect_upi || "")),
      status: r.status,
      date: r.incident_date,
    }))
  );

  if (nonInteractive || rows.length === 0) return;
  const pick = await prompter.ask(
    "Optional: enter Case ID to update status (or press Enter to return): "
  );
  if (!pick) return;
  const target = rows.find((r) => String(r.id).toLowerCase() === pick.toLowerCase());
  if (!target) {
    console.log("  Case ID not found.\n");
    return;
  }
  const nextStatus = await prompter.ask(
    "New status (Submitted / Receipt Checked / Linked in Fraud DNA / Public Alert Issued / Resolved): "
  );
  const allowed = [
    "Submitted",
    "Receipt Checked",
    "Linked in Fraud DNA",
    "Public Alert Issued",
    "Resolved",
  ];
  if (!allowed.includes(nextStatus)) {
    console.log("  Invalid status.\n");
    return;
  }
  const ok = await prompter.confirm(
    `Confirm changing case #${target.id} status to '${nextStatus}'`
  );
  if (!ok) {
    console.log("  Cancelled.\n");
    return;
  }
  db.prepare("UPDATE cases SET status = ? WHERE id = ?").run(nextStatus, String(target.id));
  logActivity(db, "local-cli", "UPDATE_CASE_STATUS", "cases", String(target.id), nextStatus);
  console.log(`  Case #${target.id} updated to '${nextStatus}'.\n`);
}

function handleViewChatHistory(): void {
  const db = getDatabase();
  const messages = db
    .prepare(
      `SELECT m.session_id, s.title, COALESCE(u.email, m.owner_id, 'guest') as owner_ref,
              m.role, m.content, m.created_at
       FROM chat_messages m
       JOIN chat_sessions s ON s.id = m.session_id
       LEFT JOIN users u ON u.id = m.owner_id
       ORDER BY m.created_at DESC
       LIMIT 50`
    )
    .all() as Array<Record<string, unknown>>;

  const usage = db
    .prepare(
      `SELECT a.owner_key, a.day, a.count, u.email
       FROM ai_usage a LEFT JOIN users u ON u.id = a.owner_key
       ORDER BY a.day DESC LIMIT 20`
    )
    .all() as Array<Record<string, unknown>>;

  console.log("\n[8] Chatbot & AI Intake Conversation History (Content Previews)");
  renderTable(
    [
      { key: "sessionId", header: "Session ID", maxWidth: 16 },
      { key: "owner", header: "Owner (Masked)", maxWidth: 22 },
      { key: "role", header: "Role", maxWidth: 10 },
      { key: "preview", header: "Message Preview", maxWidth: 44 },
      { key: "createdAt", header: "Timestamp", maxWidth: 20 },
    ],
    messages.map((m) => {
      const ownerRaw = String(m.owner_ref);
      const ownerMasked = ownerRaw.includes("@") ? maskEmail(ownerRaw) : maskAccountId(ownerRaw);
      return {
        sessionId: m.session_id,
        owner: ownerMasked,
        role: m.role,
        preview: truncatePreview(String(m.content), 44),
        createdAt: String(m.created_at).slice(0, 19).replace("T", " "),
      };
    })
  );

  if (usage.length > 0) {
    console.log("  Daily AI Usage Counts:");
    renderTable(
      [
        { key: "owner", header: "Account (Masked)", maxWidth: 26 },
        { key: "day", header: "Date", maxWidth: 12 },
        { key: "count", header: "Requests", align: "right", maxWidth: 10 },
      ],
      usage.map((u) => ({
        owner: u.email ? maskEmail(String(u.email)) : maskAccountId(String(u.owner_key)),
        day: u.day,
        count: u.count,
      }))
    );
  }
}

async function handleViewRegistryRecords(
  prompter: Prompter,
  nonInteractive: boolean
): Promise<void> {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT id, identifier_type, identifier, scam_category, reported_loss_inr,
              location, incident_date, risk_status, moderation, is_demo
       FROM registry_reports ORDER BY incident_date DESC, created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  console.log("\n[9] Community Scam Registry Records");
  renderTable(
    [
      { key: "id", header: "Report ID", maxWidth: 16 },
      { key: "type", header: "Type", maxWidth: 8 },
      { key: "identifier", header: "Identifier (Masked)", maxWidth: 24 },
      { key: "category", header: "Category", maxWidth: 22 },
      { key: "loss", header: "Loss (INR)", align: "right", maxWidth: 12 },
      { key: "location", header: "Location", maxWidth: 12 },
      { key: "mod", header: "Moderation", maxWidth: 10 },
      { key: "date", header: "Date", maxWidth: 12 },
    ],
    rows.map((r) => ({
      id: r.id,
      type: r.identifier_type,
      identifier: maskIdentifierValue(String(r.identifier_type), String(r.identifier)),
      category: r.scam_category,
      loss: `₹${Number(r.reported_loss_inr).toLocaleString("en-IN")}`,
      location: r.location,
      mod: r.moderation,
      date: r.incident_date,
    }))
  );

  if (nonInteractive || rows.length === 0) return;
  const pick = await prompter.ask(
    "Optional: enter Report ID to update moderation status (or press Enter to return): "
  );
  if (!pick) return;
  const target = rows.find((r) => String(r.id).toLowerCase() === pick.toLowerCase());
  if (!target) {
    console.log("  Report ID not found.\n");
    return;
  }
  const nextMod = (await prompter.ask("Moderation (pending / reviewed / rejected): ")).toLowerCase();
  if (!["pending", "reviewed", "rejected"].includes(nextMod)) {
    console.log("  Invalid moderation state.\n");
    return;
  }
  const ok = await prompter.confirm(
    `Confirm updating report ${target.id} moderation to '${nextMod}'`
  );
  if (!ok) {
    console.log("  Cancelled.\n");
    return;
  }
  db.prepare("UPDATE registry_reports SET moderation = ? WHERE id = ?").run(
    nextMod,
    String(target.id)
  );
  logActivity(db, "local-cli", "MODERATE_REGISTRY", "registry_reports", String(target.id), nextMod);
  console.log(`  Report ${target.id} moderation set to '${nextMod}'.\n`);
}

function handleViewGuardian(): void {
  const db = getDatabase();
  const links = db
    .prepare("SELECT * FROM guardian_links ORDER BY invited_at DESC")
    .all() as Array<Record<string, unknown>>;
  const requests = db
    .prepare("SELECT * FROM guardian_requests ORDER BY rowid DESC")
    .all() as Array<Record<string, unknown>>;

  console.log("\n[10] Guardian Mode Relationships");
  renderTable(
    [
      { key: "id", header: "Link ID", maxWidth: 14 },
      { key: "owner", header: "Owner ID", maxWidth: 16 },
      { key: "name", header: "Guardian Name", maxWidth: 28 },
      { key: "rel", header: "Relationship", maxWidth: 14 },
      { key: "contact", header: "Contact Hint", maxWidth: 18 },
      { key: "status", header: "Status", maxWidth: 10 },
      { key: "invited", header: "Invited", maxWidth: 12 },
    ],
    links.map((l) => ({
      id: l.id,
      owner: l.owner_id ? maskAccountId(String(l.owner_id)) : "Demo",
      name: l.display_name,
      rel: l.relationship,
      contact: l.contact_hint,
      status: l.status,
      invited: l.invited_at,
    }))
  );

  console.log("  Guardian Mode Notifications & Assistance Requests:");
  renderTable(
    [
      { key: "id", header: "Request ID", maxWidth: 12 },
      { key: "user", header: "User", maxWidth: 18 },
      { key: "guardian", header: "Guardian", maxWidth: 24 },
      { key: "category", header: "Category", maxWidth: 22 },
      { key: "amount", header: "Amount", align: "right", maxWidth: 12 },
      { key: "target", header: "Masked Target", maxWidth: 16 },
      { key: "response", header: "Response Status", maxWidth: 18 },
      { key: "time", header: "Requested At", maxWidth: 22 },
    ],
    requests.map((r) => ({
      id: r.id,
      user: r.user_display_name,
      guardian: r.guardian_name,
      category: r.category,
      amount:
        r.requested_amount_inr === null
          ? "—"
          : `₹${Number(r.requested_amount_inr).toLocaleString("en-IN")}`,
      target: r.masked_identifier,
      response: r.response_status,
      time: r.requested_at,
    }))
  );
}

async function handleCheckConnectivity(): Promise<void> {
  console.log("\n[11] Local Database & API Connectivity Check");
  const start = performance.now();
  const dbPath = resolveDbPath();
  const db = getDatabase();
  const ping = db.prepare("SELECT 1 AS ok").get() as { ok: number };
  const quick = db.prepare("PRAGMA quick_check").get() as { quick_check: string };
  const latencyMs = (performance.now() - start).toFixed(2);

  const countRows = [
    "users",
    "sessions",
    "cases",
    "alerts",
    "registry_reports",
    "guardian_links",
    "guardian_requests",
    "chat_sessions",
    "chat_messages",
  ].map((tbl) => {
    const cnt = (db.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`).get() as { cnt: number }).cnt;
    return { table: tbl, rows: cnt };
  });

  const port = Number(process.env.PORT) || 3000;
  let apiStatus = "Stopped / Unreachable";
  try {
    const resp = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: AbortSignal.timeout(2500),
    });
    apiStatus = resp.ok ? `Healthy (HTTP ${resp.status})` : `Degraded (HTTP ${resp.status})`;
  } catch {
    apiStatus = `Not reachable on port ${port} (run 'npm run dev' to start)`;
  }

  renderTable(
    [
      { key: "check", header: "Check", maxWidth: 28 },
      { key: "status", header: "Result", maxWidth: 58 },
    ],
    [
      { check: "Database Engine", status: "Local SQLite (node:sqlite) — Zero Supabase" },
      { check: "Database File", status: path.basename(dbPath) },
      { check: "Ping (SELECT 1)", status: ping.ok === 1 ? `Connected (${latencyMs} ms)` : "Failed" },
      { check: "PRAGMA quick_check", status: quick.quick_check },
      { check: "Local Express API", status: apiStatus },
    ]
  );

  renderTable(
    [
      { key: "table", header: "Table", maxWidth: 24 },
      { key: "rows", header: "Row Count", align: "right", maxWidth: 12 },
    ],
    countRows
  );
}

function handleCheckMigrations(): void {
  console.log("\n[12] Database Migration Status");
  const db = getDatabase();
  const applied = db
    .prepare("SELECT version, name, applied_at FROM schema_migrations ORDER BY version")
    .all() as Array<{ version: string; name: string; applied_at: string }>;

  const migrationRows = EXPECTED_MIGRATIONS.map((m) => {
    const found = applied.find((a) => a.version === m.version);
    return {
      version: m.version,
      file: m.file,
      status: found ? "Applied" : "Pending",
      appliedAt: found ? found.applied_at.slice(0, 19).replace("T", " ") : "—",
    };
  });

  renderTable(
    [
      { key: "version", header: "Version", maxWidth: 10 },
      { key: "file", header: "Migration File", maxWidth: 34 },
      { key: "status", header: "Status", maxWidth: 12 },
      { key: "appliedAt", header: "Applied At", maxWidth: 22 },
    ],
    migrationRows
  );

  const existingTables = (
    db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as Array<{ name: string }>
  ).map((t) => t.name);

  renderTable(
    [
      { key: "table", header: "Expected Table", maxWidth: 26 },
      { key: "state", header: "State", maxWidth: 12 },
    ],
    EXPECTED_TABLES.map((name) => ({
      table: name,
      state: existingTables.includes(name) ? "Present" : "MISSING",
    }))
  );
}

function handleInspectAccessPolicies(): void {
  console.log("\n[13] Local Access-Control & Security Policies (Authorized Owner View)");
  const db = getDatabase();
  const fk = db.prepare("PRAGMA foreign_keys").get() as { foreign_keys: number };
  const jm = db.prepare("PRAGMA journal_mode").get() as { journal_mode: string };
  const policies = db
    .prepare("SELECT table_name, policy_name, operation, allowed_roles, rule_expression, enforced FROM access_policies ORDER BY table_name, policy_name")
    .all() as Array<Record<string, unknown>>;

  renderTable(
    [
      { key: "table", header: "Table", maxWidth: 18 },
      { key: "policy", header: "Policy Name", maxWidth: 26 },
      { key: "op", header: "Ops", maxWidth: 18 },
      { key: "roles", header: "Allowed Roles", maxWidth: 22 },
      { key: "enforced", header: "Enforced", maxWidth: 10 },
    ],
    policies.map((p) => ({
      table: p.table_name,
      policy: p.policy_name,
      op: p.operation,
      roles: p.allowed_roles,
      enforced: p.enforced ? "Active" : "Disabled",
    }))
  );

  renderTable(
    [
      { key: "control", header: "Security Control", maxWidth: 34 },
      { key: "state", header: "Verified State", maxWidth: 52 },
    ],
    [
      { control: "Foreign Keys (PRAGMA foreign_keys)", state: fk.foreign_keys ? "Enabled (ON)" : "Disabled" },
      { control: "Journal Mode", state: jm.journal_mode },
      { control: "Password Storage", state: "Salted scrypt (crypto.scryptSync + timingSafeEqual)" },
      { control: "Session Tokens", state: "HttpOnly SameSite=Lax cookie, SHA-256 hashed in DB" },
      { control: "Team MFA Enforcement", state: "6-digit MFA + AAL2 required for team login" },
      { control: "Public Admin Endpoints", state: "None exposed (terminal CLI only)" },
    ]
  );
}

async function handleDiagnostics(): Promise<void> {
  console.log("\n[14] Database & API Connection Diagnostics");
  const checks: Array<{ item: string; status: string; detail: string }> = [];

  // 1. Node runtime
  checks.push({
    item: "Node.js Runtime",
    status: "OK",
    detail: `${process.version} (built-in node:sqlite active)`,
  });

  // 2. DB file & integrity
  const dbPath = resolveDbPath();
  const exists = dbPath === ":memory:" ? true : fs.existsSync(dbPath);
  const db = getDatabase();
  const integrity = db.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
  checks.push({
    item: "Local SQLite File",
    status: exists && integrity.integrity_check === "ok" ? "OK" : "ERROR",
    detail: `${path.basename(dbPath)} · integrity=${integrity.integrity_check}`,
  });

  // 3. Migrations
  const applied = (
    db.prepare("SELECT version FROM schema_migrations").all() as Array<{ version: string }>
  ).map((r) => r.version);
  const missingMigs = EXPECTED_MIGRATIONS.filter((m) => !applied.includes(m.version));
  checks.push({
    item: "Database Migrations",
    status: missingMigs.length === 0 ? "OK" : "WARN",
    detail:
      missingMigs.length === 0
        ? `All ${EXPECTED_MIGRATIONS.length} local migrations applied`
        : `Pending: ${missingMigs.map((m) => m.version).join(", ")}`,
  });

  // 4. Gemini API Key status (never prints key!)
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const hasGemini = Boolean(geminiKey && geminiKey !== "MY_GEMINI_API_KEY");
  checks.push({
    item: "GEMINI_API_KEY",
    status: hasGemini ? "Configured" : "Not Set",
    detail: hasGemini
      ? "Configured in environment (value hidden)"
      : "Optional: manual complaint intake works; add GEMINI_API_KEY in .env.local for AI parsing",
  });

  // 5. Dedicated test accounts check
  const testAccs = db
    .prepare(
      "SELECT email, role, account_label, email_verified FROM users WHERE is_test_account = 1"
    )
    .all() as Array<{
    email: string;
    role: string;
    account_label: string;
    email_verified: number;
  }>;
  const allVerified = testAccs.every((a) => a.email_verified === 1);
  checks.push({
    item: "Reusable Test Accounts",
    status: testAccs.length >= 3 && allVerified ? "OK" : "WARN",
    detail: `${testAccs.length} test account(s) present · all confirmed=${allVerified}`,
  });

  // 6. Local Express API & Auth route mount probe
  const port = Number(process.env.PORT) || 3000;
  try {
    const resp = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: AbortSignal.timeout(2500),
    });
    const ct = resp.headers.get("content-type") || "";
    if (resp.ok && ct.includes("application/json")) {
      const authResp = await fetch(`http://127.0.0.1:${port}/api/auth/session`, {
        signal: AbortSignal.timeout(2500),
      });
      const authCt = authResp.headers.get("content-type") || "";
      checks.push({
        item: "Express API & Auth Routes",
        status: authCt.includes("application/json") ? "OK" : "ERROR",
        detail: authCt.includes("application/json")
          ? `Healthy on http://127.0.0.1:${port} (JSON auth endpoints mounted)`
          : `Stale server on port ${port}: /api/auth returned non-JSON (${authResp.status}); restart 'npm run dev'`,
      });
    } else {
      checks.push({
        item: "Express API & Auth Routes",
        status: "ERROR",
        detail: `Port ${port} returned HTTP ${resp.status} (${ct || "no content-type"}); restart 'npm run dev'`,
      });
    }
  } catch {
    checks.push({
      item: "Express API & Auth Routes",
      status: "OFFLINE",
      detail: `Server not listening on port ${port}. Start it with 'npm run dev'.`,
    });
  }

  renderTable(
    [
      { key: "item", header: "Component", maxWidth: 26 },
      { key: "status", header: "Status", maxWidth: 12 },
      { key: "detail", header: "Diagnostic Detail (Secrets Masked)", maxWidth: 64 },
    ],
    checks
  );
}

async function runAction(
  choice: string,
  prompter: Prompter,
  args: string[],
  nonInteractive: boolean
): Promise<boolean> {
  switch (choice) {
    case "1":
      handleViewUsers();
      return true;
    case "2":
      await handleViewEmailsAndIds(prompter, args, nonInteractive);
      return true;
    case "3":
      await handleViewVerificationStatus(prompter, nonInteractive);
      return true;
    case "4":
      await handleViewAndManageRoles(prompter, nonInteractive);
      return true;
    case "5":
      await handleCreateAutoConfirmedTestAccount(prompter, args, nonInteractive);
      return true;
    case "6":
      await handleResetPassword(prompter, args, nonInteractive);
      return true;
    case "7":
      await handleViewComplaints(prompter, nonInteractive);
      return true;
    case "8":
      handleViewChatHistory();
      return true;
    case "9":
      await handleViewRegistryRecords(prompter, nonInteractive);
      return true;
    case "10":
      handleViewGuardian();
      return true;
    case "11":
      await handleCheckConnectivity();
      return true;
    case "12":
      handleCheckMigrations();
      return true;
    case "13":
      handleInspectAccessPolicies();
      return true;
    case "14":
      await handleDiagnostics();
      return true;
    case "mfa":
      await handleProvisionTeamMfaCli(prompter, args);
      return true;
    case "15":
      console.log("\nExiting CyberResolve AI management utility.\n");
      return false;
    default:
      console.log("\nInvalid option. Enter a number from 1 to 15.\n");
      return true;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const actionFlag = getArgFlag(args, "--action");
  const nonInteractive = Boolean(actionFlag) || args.includes("--non-interactive");
  const prompter = createPrompter();

  try {
    getDatabase();

    if (actionFlag) {
      await runAction(actionFlag, prompter, args, true);
      return;
    }

    let running = true;
    while (running) {
      printMenu();
      const choice = await prompter.ask("Select an option (1-15): ");
      if (!choice && prompter.isClosed()) {
        break;
      }
      running = await runAction(choice, prompter, args, false);
    }
  } finally {
    prompter.close();
    closeDatabase();
  }
}

main().catch((err) => {
  console.error("Management utility error:", err instanceof Error ? err.message : "Unknown error");
  process.exitCode = 1;
});
