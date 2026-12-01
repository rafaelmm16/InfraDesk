import { resolve } from "node:path";
import { InfraDeskStore } from "./db.ts";

const DB_PATH = process.env.DB_PATH || resolve(process.cwd(), "data", "infradesk.db");
const modeArg = process.argv.includes("--demo") ? "demo" : "clean";

const store = new InfraDeskStore(DB_PATH, { seed: false });
try {
  const result = store.resetDatabase(modeArg);
  console.log(
    `[InfraDesk DB] Banco resetado com sucesso no modo "${result.mode}" em: ${DB_PATH}`
  );
  console.log(
    `[InfraDesk DB] Conta inicial ativa: ${result.adminUser.name} <${result.adminUser.email}> (${result.adminUser.role})`
  );
} finally {
  store.close();
}
