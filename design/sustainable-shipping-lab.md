# Sustainable Shipping Lab on Bruce

The catalog entry is `/games/sustainable-shipping-lab`. The student route for a section is `/courses/<course-id>/sustainable-shipping-lab`. Use **Courses → your section → Manage Shipping Lab**, or **Games → Sustainable Shipping Lab → Manage my sections**. Owners can reach sections before enabling them. A signed-out section link returns to its canonical Bruce page after sign-in. Enrollment and instructor checks still run on arrival.

## Set up a staging review

1. Use a separate Bruce checkout and database with the normal Prisma and Supabase settings. Install the repository's locked dependencies in that checkout if they are unavailable. For a fresh staging database, initialize the baseline Bruce schema with the repository's usual provisioning. Confirm the target before making any database change.
2. With the direct staging connection, apply `prisma/sql/sustainable-shipping-lab.sql` using `psql` with `ON_ERROR_STOP=1`. The SQL is additive and rerunnable. It must precede serving the new app. The Bruce server database role needs access to both new tables through the table owner or an approved server role with RLS bypass and table privileges. Leave browser/PostgREST access closed. Use `prisma generate`, then run the normal `node prisma/seed.mjs` to add the game to the catalog. Seeding creates no section settings or student records.
3. No further schema change is required for the experience redesign. Deploy the branch only to the staging environment. Using fictional accounts, open a test course as its instructor, choose **Manage Shipping Lab**, then **Enable lab**. In a separate browser session enroll a test student, complete the lab, and match the `-F` code to the instructor evidence. Confirm that another instructor and an unenrolled student cannot open the record by direct URL. Pause and resume the section and check that completed evidence is still available while paused.
4. Run `npm test`, `npm run build`, and ESLint on the changed files. For staging sign-off, exercise the real Bruce sign-in, enrollment, and database with separate fictional accounts.

### Reproduce the loopback rehearsal

Use Node and the checked-in package lock. Set `BRUCE_REHEARSAL_NODE_MODULES` to an existing dependency directory with PGlite, its socket adapter, and the Bruce packages. Set `BRUCE_BROWSER_NODE_MODULES` to an existing Playwright dependency directory. On Windows the script uses installed Chrome by default. Set `BRUCE_BROWSER_EXECUTABLE` to an alternative Chromium path if needed.

For this test build set `NEXT_PUBLIC_SUPABASE_URL` to `http://127.0.0.1:55474` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `bruce-shipping-rehearsal-only`. To use other local ports, set `BRUCE_REHEARSAL_AUTH_PORT` and `BRUCE_REHEARSAL_APP_PORT` and match the build's Supabase URL to the auth port. Generate the Prisma client, run `npm run build`, then run:

```sh
node scripts/rehearse-shipping-local.mjs --seed --run scripts/verify-shipping-browser.mjs
```

The fixture creates an in-memory database on an available loopback port, applies the Shipping Lab migration twice, seeds fictional users and courses, and supplies temporary database and Auth settings to the production build. Set `BRUCE_BROWSER_EVIDENCE_DIR` to an existing scratch folder to retain the fictional exports and instructor screenshot.

## Interactive local preview

In an isolated checkout with dependencies present, run `node scripts/launch-shipping-preview.mjs`. It uses only 127.0.0.1. The first run builds the client for the local Auth fixture. Use `--build` after changing app code. If needed, set BRUCE_REHEARSAL_NODE_MODULES to an existing directory containing the fixture dependencies, including PGlite 0.4.3, pglite-socket 0.1.3, Prisma and Supabase JS. A clean package installation may lack the optional test tools. No new application dependency or production database credential is required.

The interactive fixture starts an open, fictional class with eight enrollments. Visit http://127.0.0.1:36215/courses/shipping-rehearsal-om667/sustainable-shipping-lab/instructor as `instructor@example.test`, then use a separate browser profile at the same URL without the final `/instructor` as `student@example.test`. Both fixture accounts use `bruce-shipping-test-only`. Choose `S-FACE0000-F` for an expected cost advantage that reverses. All local progress disappears when the fixture stops. Keep it out of live course links.

Use `node scripts/verify-shipping-preview.mjs` against a freshly launched interactive preview with BRUCE_BROWSER_NODE_MODULES and BRUCE_BROWSER_EVIDENCE_DIR set. The full automated rehearsal runs separately on an unused matching pair of build and test ports. Set BRUCE_DESKTOP_CHECKER to the absolute local checker HTML path to verify JSON compatibility. Use a separate checkout for a concurrent build.

## Use with the Winter 2027 assignment

Students complete the original three shipping decisions and submit the `-F` code and a short note privately in Canvas. Use **Copy Appendix A** or **Download Appendix A** for the memo. The full legacy summary is also accepted. Include Appendix B if the memo draws on the same-delay replay. The adaptive question is a prompt only. Written reflections and grades stay in Canvas. A fresh practice run gets its own `-P` code. Only the latest practice run is saved by Bruce. The original and one comparison replay stay available.

Class insights include only completed original runs of current enrollees. A cost reversal compares the committed plan with ocean (or air for ocean decisions) and requires a strict sign change. A service tie means all three plans deliver the same share. Do not infer a policy effect from the mean outcomes of different scenarios. Copy the fictional debrief only after the memo deadline. Section owners can retrieve retained completed records by exact code after a withdrawal. Students who lose enrollment cannot retrieve their own evidence through Bruce.

The section roster shows first-run status, completion time in Eastern Time, and the completed `-F` code. Open the code to compare the retained explanation and results with the student's submission. Bruce records the play history. Evaluate the recommendation and evidence in Canvas using the existing rubric. For a Google Sites, desktop, or text-route submission, use the corresponding evidence and directions from the Canvas assignment.

The original first run is saved per Bruce profile and course section. Each commit records the plan, explanation, and time before a separate reveal. The decision is immutable after commitment. The section owner controls pause and resume. The course and account deletion lifecycle governs removal of its linked records. Use the institution's course-data procedures for retention and access.

## Rollback and release

For a section-level rollback, **Pause lab** and keep the saved records available. For an application rollback, redeploy the previous app version and keep both Shipping Lab tables and their data. To hide the catalog entry, remove only its `sustainable-shipping-lab` game row through an approved maintainer change and omit the corresponding seed step while rolled back. Check the prior Bruce release before supplying student links again.

The review branch leaves the current Google Sites, desktop, and Canvas student routes in service. Production deployment and switching the Canvas links require their own approval and student-role check.
