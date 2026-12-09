CREATE TABLE "printers" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "printers_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"model" text NOT NULL,
	"purchasePriceCents" integer NOT NULL,
	"upgradesCents" integer NOT NULL,
	"resaleValueCents" integer NOT NULL,
	"lifetimeMinutes" integer NOT NULL,
	"powerWatts" integer NOT NULL,
	"preheatMinutes" integer NOT NULL
);
