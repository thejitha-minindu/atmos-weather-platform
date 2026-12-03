-- CreateEnum
CREATE TYPE "UnitsSystem" AS ENUM ('metric', 'imperial');

-- CreateEnum
CREATE TYPE "ThemePreference" AS ENUM ('light', 'dark', 'system');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "replaced_by_id" UUID,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "user_agent" VARCHAR(512),
    "ip_hash" CHAR(64),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preferences" (
    "user_id" UUID NOT NULL,
    "units" "UnitsSystem" NOT NULL DEFAULT 'metric',
    "theme" "ThemePreference" NOT NULL DEFAULT 'system',
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "favorite_locations" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "external_id" VARCHAR(128) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "admin1" VARCHAR(120),
    "country" VARCHAR(120) NOT NULL,
    "country_code" CHAR(2) NOT NULL,
    "normalized_lat" DECIMAL(8,4) NOT NULL,
    "normalized_lon" DECIMAL(9,4) NOT NULL,
    "display_lat" DECIMAL(9,6) NOT NULL,
    "display_lon" DECIMAL(10,6) NOT NULL,
    "timezone" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorite_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "search_history" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "external_id" VARCHAR(128) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "admin1" VARCHAR(120),
    "country" VARCHAR(120) NOT NULL,
    "country_code" CHAR(2) NOT NULL,
    "normalized_lat" DECIMAL(8,4) NOT NULL,
    "normalized_lon" DECIMAL(9,4) NOT NULL,
    "display_lat" DECIMAL(9,6) NOT NULL,
    "display_lon" DECIMAL(10,6) NOT NULL,
    "timezone" VARCHAR(64) NOT NULL,
    "searched_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_refresh_sessions_user_id" ON "refresh_sessions"("user_id");

-- CreateIndex
CREATE INDEX "idx_refresh_sessions_family_id" ON "refresh_sessions"("family_id");

-- CreateIndex
CREATE INDEX "idx_refresh_sessions_expires_at" ON "refresh_sessions"("expires_at");

-- CreateIndex
CREATE INDEX "idx_favorites_user_created" ON "favorite_locations"("user_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_favorites_user_coords" ON "favorite_locations"("user_id", "normalized_lat", "normalized_lon");

-- CreateIndex
CREATE INDEX "idx_search_history_cursor" ON "search_history"("user_id", "searched_at" DESC, "id" DESC);

-- AddForeignKey
ALTER TABLE "refresh_sessions" ADD CONSTRAINT "refresh_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_locations" ADD CONSTRAINT "favorite_locations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_history" ADD CONSTRAINT "search_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
