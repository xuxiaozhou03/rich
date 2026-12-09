-- CreateTable
CREATE TABLE "PatternOutcome" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patternEventId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "patternId" TEXT NOT NULL,
    "triggerDate" DATETIME NOT NULL,
    "basePrice" REAL NOT NULL,
    "overlap" JSONB NOT NULL,
    "metrics" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PatternOutcome_patternEventId_fkey" FOREIGN KEY ("patternEventId") REFERENCES "PatternEvent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "PatternOutcome_patternEventId_key" ON "PatternOutcome"("patternEventId");

-- CreateIndex
CREATE INDEX "PatternOutcome_code_triggerDate_idx" ON "PatternOutcome"("code", "triggerDate");

-- CreateIndex
CREATE INDEX "PatternOutcome_patternId_idx" ON "PatternOutcome"("patternId");
