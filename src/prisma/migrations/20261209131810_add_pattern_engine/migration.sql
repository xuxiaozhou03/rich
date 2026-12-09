-- CreateTable
CREATE TABLE "TrendState" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "phase" TEXT NOT NULL,
    "values" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PatternEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "patternId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "triggerDate" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "values" TEXT NOT NULL,
    "conditions" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "TrendState_code_date_idx" ON "TrendState"("code", "date");

-- CreateIndex
CREATE INDEX "TrendState_direction_idx" ON "TrendState"("direction");

-- CreateIndex
CREATE UNIQUE INDEX "TrendState_code_date_key" ON "TrendState"("code", "date");

-- CreateIndex
CREATE INDEX "PatternEvent_code_triggerDate_idx" ON "PatternEvent"("code", "triggerDate");

-- CreateIndex
CREATE INDEX "PatternEvent_status_idx" ON "PatternEvent"("status");

-- CreateIndex
CREATE UNIQUE INDEX "PatternEvent_code_patternId_period_triggerDate_key" ON "PatternEvent"("code", "patternId", "period", "triggerDate");
