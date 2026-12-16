-- Preserve the original unit. No existing quantity is multiplied during migration.
alter table products add column if not exists measure jsonb;
alter table products alter column min_qty type numeric(15,3);
alter table stocks alter column qty type numeric(15,3);
alter table inventory_movements alter column qty type numeric(15,3);
alter table sale_items alter column qty type numeric(15,3);
alter table sale_items alter column returned_qty type numeric(15,3);
alter table sale_items add column if not exists base_factor numeric(15,3) not null default 1 check(base_factor>0);
alter table purchase_items alter column qty type numeric(15,3);
