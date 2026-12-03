#!/usr/bin/env node
/**
 * One-Time Local Administrator Password Setup Script
 * Uses the official Supabase Auth Admin API: supabase.auth.admin.updateUserById()
 *
 * Security guarantees:
 * - Reads privileged key strictly from environment variables (or untracked local .env)
 * - Never writes, hardcodes, or logs passwords or secret keys
 * - Only updates password on the specified existing auth user UUID (never creates users or modifies public DB/roles)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const DEFAULT_USER_UUID = '7673b87d-6901-4c66-b4c1-cf88950004fa';
const DEFAULT_SUPABASE_URL = 'https://mqbnoedmjvcjzeugbysi.supabase.co';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function loadLocalEnvFiles() {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const projectRoot = path.resolve(scriptDir, '..');
  const candidates = [
    path.join(projectRoot, '.env.local'),
    path.join(projectRoot, '.env'),
    path.join(scriptDir, '.env.local'),
    path.join(scriptDir, '.env')
  ];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

function promptMasked(promptText) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error('Interactive terminal (TTY) required for secure password input.'));
      return;
    }

    process.stdout.write(promptText);
    const stdin = process.stdin;
    const wasRaw = Boolean(stdin.isRaw);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let value = '';

    const cleanup = () => {
      stdin.removeListener('data', onData);
      if (!wasRaw) stdin.setRawMode(false);
      stdin.pause();
    };

    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\u0003') {
          // Ctrl+C
          cleanup();
          process.stdout.write('\nAborted.\n');
          process.exit(130);
        } else if (ch === '\r' || ch === '\n') {
          cleanup();
          process.stdout.write('\n');
          resolve(value);
          return;
        } else if (ch === '\u007f' || ch === '\b') {
          // Backspace / Delete
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write('\b \b');
          }
        } else if (ch >= ' ') {
          value += ch;
          process.stdout.write('*');
        }
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  loadLocalEnvFiles();

  const supabaseUrl = String(
    process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, '');

  const privilegedKey = String(
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || ''
  ).trim();

  const userUuid = String(process.env.ADMIN_USER_UUID || DEFAULT_USER_UUID).trim();

  if (!supabaseUrl.startsWith('https://')) {
    console.error('Error: SUPABASE_URL must be a valid https:// URL.');
    process.exit(1);
  }

  if (!UUID_REGEX.test(userUuid)) {
    console.error('Error: Target ADMIN_USER_UUID is invalid.');
    process.exit(1);
  }

  if (
    !privilegedKey ||
    privilegedKey.includes('YOUR_SUPABASE_') ||
    privilegedKey.startsWith('sb_publishable_')
  ) {
    console.error(
      'Error: Set SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in your shell environment or local .env file.\n' +
        'Do not use the publishable key — Auth Admin API requires the project service_role/secret key.'
    );
    process.exit(1);
  }

  console.log(`Target Supabase Project: ${supabaseUrl}`);
  console.log(`Target Auth User UUID:   ${userUuid}\n`);

  let password = '';
  let confirm = '';

  try {
    password = await promptMasked('Enter new administrator password (min 8 chars): ');
    if (password.length < 8) {
      console.error('Error: Password must be at least 8 characters long.');
      process.exit(1);
    }

    confirm = await promptMasked('Confirm new administrator password: ');
    if (password !== confirm) {
      console.error('Error: Passwords do not match. No changes were made.');
      process.exit(1);
    }
    confirm = '';

    const supabaseAdmin = createClient(supabaseUrl, privilegedKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });

    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(userUuid, {
      password
    });

    password = '';

    if (error) {
      console.error(`Error updating password: ${error.message}`);
      process.exit(1);
    }

    if (!data?.user?.id || data.user.id !== userUuid) {
      console.error('Error: Unexpected API response; user record was not confirmed.');
      process.exit(1);
    }

    console.log('\nSuccess: Administrator password updated via Supabase Auth Admin API.');
    console.log(`Confirmed User UUID: ${data.user.id}`);
    console.log('Reminder: Clear SUPABASE_SERVICE_ROLE_KEY from your terminal/local .env once setup is complete.');
  } finally {
    password = '';
    confirm = '';
  }
}

main().catch((err) => {
  console.error(`Fatal error: ${err?.message || 'Unexpected failure'}`);
  process.exit(1);
});
