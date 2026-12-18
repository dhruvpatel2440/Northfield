# Replace sample portfolio with Canva work

Owner-supplied file 40 result passed: `canva_published = 4` and `remaining_sample_slugs = []`. File 39 is inferred applied. The result confirms the database publication state. Hosted preview assets and page rendering have yet to be verified.

The seven-page `My Work/Dhruv_Visual_Portfolio_Posters.pdf` supplied the artwork for College & events, Customer creatives, Shop & festival and Special projects. The website uses eight WebP previews under `frontend/public/media/canva-work/`. The Special projects previews omit the baby announcement and retain the logo and year-end recap artwork. The source PDF and the Canva editing links stay in the local source folder.

Deploy or preview the updated frontend before publishing the database rows so the cover assets resolve. The founder can change the new entries through the existing Portfolio interface.

1. Run `39-canva-portfolio.sql` in the Northfield SQL Editor after the existing studio publishing migration. Expected result is success with no rows returned.
2. Run read-only `40-canva-portfolio-validation.sql`. Expect `canva_published = 4` and `remaining_sample_slugs = {}` if the old samples were untouched. Any remaining slug identifies a sample row that needs review in the Founder Portfolio interface.

File 39 matches the canonical migration. It unpublishes matching original revision-one samples and retains their rows. It inserts the four supplied collections and preserves rows already using those slugs. Existing template products, billing, subscriptions, and customer records are outside this change. No hosted application or deployment was performed.
