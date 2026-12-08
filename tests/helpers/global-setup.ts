import { execSync } from "node:child_process";
import { loadTestEnv } from "./load-test-env";

/** Test veritabanını en güncel migration'lara getirir. */
export default function setup() {
  loadTestEnv();
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env });
}
