-- CreateTable
CREATE TABLE "Etf" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "indexCode" TEXT NOT NULL,
    "indexName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "scale" REAL NOT NULL,
    "premiumRate" REAL,
    "inUniverse" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Kline" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "code" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "open" REAL NOT NULL,
    "high" REAL NOT NULL,
    "low" REAL NOT NULL,
    "close" REAL NOT NULL,
    "volume" REAL NOT NULL,
    "amount" REAL,
    "source" TEXT NOT NULL,
    "fetchedAt" DATETIME NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Kline_code_fkey" FOREIGN KEY ("code") REFERENCES "Etf" ("code") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DataSyncRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "totalCount" INTEGER NOT NULL DEFAULT 0,
    "successCount" INTEGER NOT NULL DEFAULT 0,
    "failureCount" INTEGER NOT NULL DEFAULT 0,
    "message" TEXT,
    "startedAt" DATETIME NOT NULL,
    "finishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "DataIssue" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT,
    "date" TEXT,
    "type" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "details" TEXT,
    "syncRunId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DataIssue_syncRunId_fkey" FOREIGN KEY ("syncRunId") REFERENCES "DataSyncRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Etf_inUniverse_idx" ON "Etf"("inUniverse");

-- CreateIndex
CREATE INDEX "Etf_indexCode_idx" ON "Etf"("indexCode");

-- CreateIndex
CREATE INDEX "Kline_code_idx" ON "Kline"("code");

-- CreateIndex
CREATE INDEX "Kline_date_idx" ON "Kline"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Kline_code_date_key" ON "Kline"("code", "date");

-- CreateIndex
CREATE INDEX "DataSyncRun_type_startedAt_idx" ON "DataSyncRun"("type", "startedAt");

-- CreateIndex
CREATE INDEX "DataSyncRun_status_idx" ON "DataSyncRun"("status");

-- CreateIndex
CREATE INDEX "DataIssue_syncRunId_idx" ON "DataIssue"("syncRunId");

-- CreateIndex
CREATE INDEX "DataIssue_code_idx" ON "DataIssue"("code");

-- CreateIndex
CREATE INDEX "DataIssue_type_idx" ON "DataIssue"("type");
