import { logger } from "@formbricks/logger";
import { applyMigrations } from "./migration-runner";
// At the top of apply-migrations.js
process.env.DATABASE_URL = "postgres://neondb_owner:npg_DXqnFR73wUYZ@ep-patient-mud-ab2lap9x-pooler.eu-west-2.aws.neon.tech/neondb?sslmode=require";

// Rest of your migration code...
applyMigrations().catch((error: unknown) => {
  logger.fatal(error, "Migration failed");
  process.exit(1);
});
