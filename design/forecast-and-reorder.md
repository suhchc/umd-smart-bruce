# Forecast and Reorder on Bruce

- **Student page** /games/forecast-and-reorder
- **Instructor page** /games/forecast-and-reorder/instructor

## Deploy to an existing Bruce environment

1. Use Bruce's normal database and Supabase authentication settings. Set the server-only environment variable **FORECAST_REORDER_V1_DEMAND** from the approved OM 521 course materials for case **forecast-reorder-v1**. Its value is a JSON array of five nonnegative integer daily demands with a positive total. Keep the value in the hosting environment and keep it out of Git. Students receive demand one day at a time during play.
2. Apply **prisma/sql/forecast-and-reorder.sql** on the existing Bruce database with the direct connection. It adds the instructor session table and registers the Forecast and Reorder game under Supply Chain Management. The application database role needs server access to the new table.
3. Deploy the change through the existing Bruce release process. Verify that the game appears under **Games** and that a user with the **INSTRUCTOR** role can create, copy, close, and reopen a session. Verify that a second instructor sees only their own sessions.
4. Test the join code in a separate browser session. Advance both five-day runs and compare the code-gated report against the course's instructor review copy before putting the quiz and code in Canvas.

## Classroom use

In **Games → Forecast and Reorder → Instructor**, name a session for the section and copy its six-character join code. Compare the case version in Bruce with the quiz version. Supply the student page and code through the Week 12 checkpoint.

Each session saves its case version and copies its demand path from the server setting at creation. Guests use the same browser session to resume play. Closing the session pauses access, and reopening it restores access for guests who still have their progress cookie. Students complete both runs before Bruce shows the comparison. Canvas handles grading.

The tracked tests use a synthetic demand path. Rehearse the approved course case using the private deployment input and instructor review copy.
