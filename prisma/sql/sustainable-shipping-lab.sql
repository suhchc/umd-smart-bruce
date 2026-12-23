-- Apply with the direct connection (not the transaction pooler) before
-- deploying the Shipping Lab. For a fresh database, run after prisma db push
-- as well, so these tables have row-level security enabled.
--   psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f prisma/sql/sustainable-shipping-lab.sql
-- Then run the normal Prisma seed to register the game in the catalog.
-- No course is enabled by either operation.

BEGIN;

CREATE TABLE IF NOT EXISTS "ShippingLab" (
    "courseId"  TEXT         NOT NULL,
    "paused"    BOOLEAN      NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShippingLab_pkey" PRIMARY KEY ("courseId"),
    CONSTRAINT "ShippingLab_courseId_fkey" FOREIGN KEY ("courseId")
        REFERENCES "Course" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "ShippingLabRun" (
    "courseId"     TEXT         NOT NULL,
    "userId"       TEXT         NOT NULL,
    "displayName"  TEXT         NOT NULL,
    "modelVersion" TEXT         NOT NULL,
    "sessionCode"  TEXT         NOT NULL,
    "scenarioCode" TEXT         NOT NULL,
    "state"        JSONB        NOT NULL,
    "revision"     INTEGER      NOT NULL DEFAULT 0,
    "completedAt"  TIMESTAMP(3),
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShippingLabRun_pkey" PRIMARY KEY ("courseId", "userId"),
    CONSTRAINT "ShippingLabRun_courseId_fkey" FOREIGN KEY ("courseId")
        REFERENCES "ShippingLab" ("courseId") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ShippingLabRun_userId_fkey" FOREIGN KEY ("userId")
        REFERENCES "Profile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "ShippingLabRun_sessionCode_key"
    ON "ShippingLabRun" ("sessionCode");
CREATE INDEX IF NOT EXISTS "ShippingLabRun_userId_idx"
    ON "ShippingLabRun" ("userId");

-- Access is through Bruce's server database connection, which must use the
-- table owner or a role that bypasses RLS. Keep these tables closed to direct
-- browser/PostgREST access. Enrollment and instructor checks live in Bruce.
ALTER TABLE "ShippingLab" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ShippingLabRun" ENABLE ROW LEVEL SECURITY;

COMMIT;
