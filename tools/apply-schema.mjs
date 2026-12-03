// Applies db/schema.sql to Neon. The schema is idempotent, so this can be rerun
// after every change to it.
//
//   DATABASE_URL=postgres://… npm run db:schema
import { readFile } from "node:fs/promises";

export function schemaStatements(sql) {
  return sql.split(/;\s*$/m).map((statement) => statement.trim()).filter((statement) => statement.replace(/^--.*$/gm, "").trim());
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error("Définissez DATABASE_URL (chaîne de connexion Neon)."); process.exit(1); }
  const schema = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  try {
    for (const statement of schemaStatements(schema)) await sql.query(statement);
    console.log("Schéma appliqué.");
  } catch (error) { console.error(error.message ?? error); process.exit(1); }
}
