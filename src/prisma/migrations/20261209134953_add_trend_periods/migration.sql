-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_TrendState" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "period" TEXT NOT NULL DEFAULT 'week',
    "direction" TEXT NOT NULL,
    "phase" TEXT NOT NULL,
    "values" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_TrendState" ("code", "createdAt", "date", "direction", "id", "phase", "updatedAt", "values") SELECT "code", "createdAt", "date", "direction", "id", "phase", "updatedAt", "values" FROM "TrendState";
DROP TABLE "TrendState";
ALTER TABLE "new_TrendState" RENAME TO "TrendState";
CREATE INDEX "TrendState_code_period_date_idx" ON "TrendState"("code", "period", "date");
CREATE INDEX "TrendState_direction_idx" ON "TrendState"("direction");
CREATE UNIQUE INDEX "TrendState_code_date_period_key" ON "TrendState"("code", "date", "period");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
