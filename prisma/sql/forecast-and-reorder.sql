-- Add only the Forecast and Reorder instructor-session table and Games entry.
-- Apply to the Bruce database on its direct connection before enabling the game.
-- The existing supply-chain-management topic is required.

BEGIN;

CREATE TABLE IF NOT EXISTS "ForecastReorderSession" (
    "id"            TEXT         NOT NULL,
    "instructorId"  TEXT         NOT NULL,
    "name"          TEXT         NOT NULL,
    "code"          TEXT         NOT NULL,
    "caseVersion"   TEXT         NOT NULL,
    "demand"        INTEGER[]    NOT NULL,
    "signingSecret" TEXT         NOT NULL,
    "isOpen"        BOOLEAN      NOT NULL DEFAULT true,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ForecastReorderSession_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ForecastReorderSession_instructorId_fkey"
        FOREIGN KEY ("instructorId") REFERENCES "Profile"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "ForecastReorderSession_code_key"
    ON "ForecastReorderSession" ("code");
CREATE INDEX IF NOT EXISTS "ForecastReorderSession_instructorId_createdAt_idx"
    ON "ForecastReorderSession" ("instructorId", "createdAt");

-- Session codes and signing secrets are accessed solely by the Bruce server.
ALTER TABLE "ForecastReorderSession" ENABLE ROW LEVEL SECURITY;

INSERT INTO "Game" ("id", "slug", "name", "description", "topicId", "category")
VALUES (
    gen_random_uuid()::text,
    'forecast-and-reorder',
    'Forecast and Reorder',
    'Compare two reorder points after supplier lead time increases. Play both policies and use your report for the OM 521 Canvas quiz.',
    (SELECT "id" FROM "Topic" WHERE "slug" = 'supply-chain-management'),
    'SINGLE_PLAYER'
)
ON CONFLICT ("slug") DO UPDATE SET
    "name" = EXCLUDED."name",
    "description" = EXCLUDED."description",
    "topicId" = EXCLUDED."topicId",
    "category" = EXCLUDED."category";

COMMIT;
