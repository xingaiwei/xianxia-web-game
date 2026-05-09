import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ZodSchema, ZodIssue } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const CONFIG_DIR = resolve(__dirname, '../../config');

export interface ConfigEntry<T> {
  /** logical key, e.g. 'items', 'quests' */
  key: string;
  /** filename relative to server/config/, e.g. 'items.json' */
  file: string;
  /** zod schema validating the entire JSON value */
  schema: ZodSchema<T>;
}

export class ConfigLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigLoadError';
  }
}

class ConfigRegistryImpl {
  private readonly entries = new Map<string, ConfigEntry<unknown>>();
  private readonly cache = new Map<string, unknown>();
  private loaded = false;

  register<T>(entry: ConfigEntry<T>): void {
    if (this.entries.has(entry.key)) {
      throw new Error(`config key already registered: ${entry.key}`);
    }
    this.entries.set(entry.key, entry as ConfigEntry<unknown>);
  }

  /**
   * Load + validate every registered config. Aborts the process with a
   * readable error if any file is missing, malformed, or fails validation.
   */
  loadAll(): void {
    const failures: string[] = [];
    for (const entry of this.entries.values()) {
      const fullPath = resolve(CONFIG_DIR, entry.file);
      let raw: string;
      try {
        raw = readFileSync(fullPath, 'utf8');
      } catch (err) {
        failures.push(
          `[${entry.key}] cannot read ${entry.file}: ${(err as Error).message}`,
        );
        continue;
      }
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch (err) {
        failures.push(`[${entry.key}] ${entry.file} is not valid JSON: ${(err as Error).message}`);
        continue;
      }
      const parsed = entry.schema.safeParse(json);
      if (!parsed.success) {
        const lines = parsed.error.issues.map((i: ZodIssue) => {
          const path = i.path.length ? i.path.join('.') : '<root>';
          return `    · ${path}: ${i.message}`;
        });
        failures.push(`[${entry.key}] ${entry.file} 校验失败:\n${lines.join('\n')}`);
        continue;
      }
      this.cache.set(entry.key, parsed.data);
    }

    if (failures.length > 0) {
      const summary = failures.join('\n');
      throw new ConfigLoadError(`配置加载失败：\n${summary}`);
    }
    this.loaded = true;
  }

  get<T>(key: string): T {
    if (!this.loaded) {
      throw new Error('config registry not loaded; call loadAll() first');
    }
    if (!this.cache.has(key)) {
      throw new Error(`config not found: ${key}`);
    }
    return this.cache.get(key) as T;
  }
}

export const configRegistry = new ConfigRegistryImpl();
