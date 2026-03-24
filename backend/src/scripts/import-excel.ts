import { disconnectFromMongo, connectToMongo } from "../config/database";
import { importWorkbook } from "../services/excel-import.service";

const run = async () => {
  const workbookPath = process.argv[2];

  await connectToMongo();

  const summary = await importWorkbook(workbookPath);

  console.log("Excel import completed successfully");
  console.log(`Workbook: ${summary.workbookPath}`);
  console.log(`Companies rows processed: ${summary.sheets.companies}`);
  console.log(`Employees rows processed: ${summary.sheets.employees}`);
  console.log(
    `Companies upserted: ${summary.companies.upserted}, matched: ${summary.companies.matched}, modified: ${summary.companies.modified}`
  );
  console.log(
    `Employees upserted: ${summary.employees.upserted}, matched: ${summary.employees.matched}, modified: ${summary.employees.modified}`
  );
  console.log(
    `Demo users upserted: ${summary.users.upserted}, matched: ${summary.users.matched}, modified: ${summary.users.modified}`
  );
};

void run()
  .catch((error: unknown) => {
    console.error("Excel import failed");
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromMongo();
  });
