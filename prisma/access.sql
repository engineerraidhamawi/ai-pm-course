CREATE TABLE IF NOT EXISTS "AcademyAccess" (
 "studentId" TEXT PRIMARY KEY REFERENCES "Student"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 invite TEXT, "inviteUntil" TIMESTAMP(3), "passwordHash" TEXT,
 "sessionDigest" TEXT UNIQUE, "sessionUntil" TIMESTAMP(3),
 failures INTEGER NOT NULL DEFAULT 0, "lockedUntil" TIMESTAMP(3)
);