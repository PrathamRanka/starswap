CREATE INDEX "Repo_isActive_language_visibilityScore_id_idx"
ON "Repo"("isActive", "language", "visibilityScore" DESC, "id" DESC);

CREATE INDEX "Repo_isActive_language_githubStars_id_idx"
ON "Repo"("isActive", "language", "githubStars" DESC, "id" DESC);

CREATE INDEX "Repo_isActive_createdAt_id_idx"
ON "Repo"("isActive", "createdAt" DESC, "id" DESC);
