ALTER TABLE "cart_items" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cart_items" ADD COLUMN "guest_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "cart_items_guest_choice" ON "cart_items" USING btree ("guest_id","product_id","size","colour","material","tailor");--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_owner" CHECK (("cart_items"."user_id" is null) <> ("cart_items"."guest_id" is null));