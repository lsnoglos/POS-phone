-- Old integer sales are indivisible. Intermediate builds with fractional lines
-- lack a snapshot, so allow thousandths only if that original was fractional.
alter table sale_items add column if not exists sale_precision smallint check(sale_precision between 0 and 3);
update sale_items set sale_precision=case when qty=trunc(qty) then 0 else 3 end where sale_precision is null;
alter table sale_items alter column sale_precision set default 0;
alter table sale_items alter column sale_precision set not null;
