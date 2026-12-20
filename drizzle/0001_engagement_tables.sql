CREATE TABLE IF NOT EXISTS "video_likes" (
  "user_id" uuid NOT NULL,
  "video_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "video_likes_user_id_video_id_pk" PRIMARY KEY ("user_id", "video_id"),
  CONSTRAINT "video_likes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade,
  CONSTRAINT "video_likes_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE cascade
);

CREATE INDEX IF NOT EXISTS "video_likes_video_id_idx" ON "video_likes" USING btree ("video_id");

CREATE TABLE IF NOT EXISTS "subscriptions" (
  "subscriber_id" uuid NOT NULL,
  "creator_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "subscriptions_subscriber_id_creator_id_pk" PRIMARY KEY ("subscriber_id", "creator_id"),
  CONSTRAINT "subscriptions_subscriber_id_users_id_fk" FOREIGN KEY ("subscriber_id") REFERENCES "public"."users"("id") ON DELETE cascade,
  CONSTRAINT "subscriptions_creator_id_users_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."users"("id") ON DELETE cascade
);

CREATE INDEX IF NOT EXISTS "subscriptions_creator_id_idx" ON "subscriptions" USING btree ("creator_id");

CREATE TABLE IF NOT EXISTS "comments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "video_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "body" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "comments_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE cascade,
  CONSTRAINT "comments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade
);

CREATE INDEX IF NOT EXISTS "comments_video_id_idx" ON "comments" USING btree ("video_id");
