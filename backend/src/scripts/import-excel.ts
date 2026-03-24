import { disconnectFromMongo, connectToMongo } from "../config/database";
import { importWorkbook } from "../services/excel-import.service";
import { logError, logInfo } from "../utils/logger";
import { redactText } from "../utils/redaction";

const run = async () => {
  const workbookPath = process.argv[2];

  await connectToMongo();

  const summary = await importWorkbook(workbookPath);

  logInfo("Excel import completed successfully", {
    workbookPath: summary.workbookPath,
    sheets: summary.sheets,
    companies: summary.companies,
    employees: summary.employees,
    users: summary.users
  });
};

void run()
  .catch((error: unknown) => {
    logError("Excel import failed", {
      error: error instanceof Error ? redactText(error.message) : redactText(String(error))
    });
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromMongo();
  });
