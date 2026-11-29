ALTER TABLE public.orders ADD COLUMN payment_details jsonb NOT NULL DEFAULT '{}'::jsonb;
UPDATE public.orders o SET payment_details=jsonb_build_object('label',m.label,'account_name',m.account_name,'account_number',m.account_number,'instructions',m.instructions) FROM public.payment_methods m WHERE o.payment_method_id=m.id;
UPDATE public.payment_methods SET active=false WHERE account_number='Belum diatur';

CREATE OR REPLACE FUNCTION public.edit_cart(_product uuid,_quantity integer,_add boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); n integer; p products%rowtype;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Silakan masuk terlebih dahulu'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 IF _quantity IS NULL OR _quantity<0 OR _quantity>99 THEN RAISE EXCEPTION 'Jumlah tidak valid'; END IF;
 IF _quantity=0 AND NOT _add THEN DELETE FROM cart_items WHERE user_id=uid AND product_id=_product; RETURN; END IF;
 SELECT * INTO p FROM products WHERE id=_product;
 IF NOT FOUND OR NOT p.active THEN RAISE EXCEPTION 'Produk tidak tersedia'; END IF;
 n:=_quantity;
 IF _add THEN SELECT coalesce((SELECT quantity FROM cart_items WHERE user_id=uid AND product_id=_product),0)+_quantity INTO n; END IF;
 IF n<1 OR n>99 OR n>p.stock THEN RAISE EXCEPTION 'Jumlah melebihi stok yang tersedia'; END IF;
 INSERT INTO cart_items(user_id,product_id,quantity) VALUES(uid,_product,n) ON CONFLICT(user_id,product_id) DO UPDATE SET quantity=excluded.quantity;
END $$;
REVOKE ALL ON FUNCTION public.edit_cart(uuid,integer,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.edit_cart(uuid,integer,boolean) TO authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.cart_items FROM authenticated;

CREATE OR REPLACE FUNCTION public.place_order(_name text,_whatsapp text,_address text,_notes text,_payment_method uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); oid uuid; tot bigint:=0; r record; method payment_methods%rowtype;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Silakan masuk terlebih dahulu'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(uid::text,0));
 IF _name IS NULL OR length(trim(_name)) NOT BETWEEN 2 AND 100 THEN RAISE EXCEPTION 'Nama tidak valid'; END IF;
 IF _whatsapp IS NULL OR _whatsapp !~ '^\+?[0-9]{9,15}$' THEN RAISE EXCEPTION 'Nomor WhatsApp tidak valid'; END IF;
 IF _address IS NULL OR length(trim(_address)) NOT BETWEEN 10 AND 500 THEN RAISE EXCEPTION 'Alamat terlalu pendek'; END IF;
 IF length(coalesce(_notes,''))>500 THEN RAISE EXCEPTION 'Catatan terlalu panjang'; END IF;
 SELECT * INTO method FROM payment_methods WHERE id=_payment_method AND active;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pilih metode pembayaran aktif'; END IF;
 IF NOT EXISTS(SELECT 1 FROM cart_items WHERE user_id=uid) THEN RAISE EXCEPTION 'Keranjang kosong'; END IF;
 FOR r IN SELECT c.quantity,p.* FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=uid ORDER BY p.id FOR UPDATE OF p LOOP
  IF NOT r.active THEN RAISE EXCEPTION '% sudah tidak tersedia',r.name; END IF;
  IF r.stock<r.quantity THEN RAISE EXCEPTION 'Stok % tidak cukup (tersisa %)',r.name,r.stock; END IF;
  tot:=tot+r.price::bigint*r.quantity;
 END LOOP;
 IF tot>2147483647 THEN RAISE EXCEPTION 'Total pesanan terlalu besar'; END IF;
 INSERT INTO orders(user_id,buyer_name,whatsapp,address,notes,total,payment_method_id,payment_details)
 VALUES(uid,trim(_name),_whatsapp,trim(_address),coalesce(trim(_notes),''),tot,_payment_method,jsonb_build_object('label',method.label,'account_name',method.account_name,'account_number',method.account_number,'instructions',method.instructions)) RETURNING id INTO oid;
 INSERT INTO order_items(order_id,product_id,product_name,price,quantity) SELECT oid,p.id,p.name,p.price,c.quantity FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=uid;
 UPDATE products p SET stock=p.stock-c.quantity FROM cart_items c WHERE c.product_id=p.id AND c.user_id=uid;
 DELETE FROM cart_items WHERE user_id=uid;
 RETURN oid;
END $$;

CREATE OR REPLACE FUNCTION public.submit_payment_proof(_order uuid,_path text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR _path IS NULL OR _path NOT LIKE auth.uid()::text||'/'||_order::text||'/%' OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='payment-proofs' AND name=_path) THEN RAISE EXCEPTION 'Bukti pembayaran tidak valid'; END IF;
 UPDATE orders SET proof_path=_path,payment_status='menunggu_verifikasi',updated_at=now() WHERE id=_order AND user_id=auth.uid() AND payment_status IN ('belum_bayar','ditolak') AND status<>'dibatalkan';
 IF NOT FOUND THEN RAISE EXCEPTION 'Pesanan tidak dapat diperbarui'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.review_order(_order uuid,_status text,_payment text,_note text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o orders%rowtype;
BEGIN
 IF NOT public.is_store_staff() THEN RAISE EXCEPTION 'Tidak memiliki izin'; END IF;
 IF _status IS NULL OR _status NOT IN ('menunggu_pembayaran','diproses','dikirim','selesai','dibatalkan') OR _payment IS NULL OR _payment NOT IN ('belum_bayar','menunggu_verifikasi','terverifikasi','ditolak') OR length(coalesce(_note,''))>500 THEN RAISE EXCEPTION 'Status tidak valid'; END IF;
 SELECT * INTO o FROM orders WHERE id=_order FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pesanan tidak ditemukan'; END IF;
 IF o.status IN ('dibatalkan','selesai') AND _status<>o.status THEN RAISE EXCEPTION 'Pesanan sudah ditutup'; END IF;
 IF _payment IN ('terverifikasi','ditolak') AND o.proof_path IS NULL THEN RAISE EXCEPTION 'Bukti pembayaran belum diunggah'; END IF;
 IF o.payment_status='terverifikasi' AND _payment<>'terverifikasi' THEN RAISE EXCEPTION 'Pembayaran sudah terverifikasi'; END IF;
 IF _status IN ('diproses','dikirim','selesai') AND _payment<>'terverifikasi' THEN RAISE EXCEPTION 'Verifikasi pembayaran terlebih dahulu'; END IF;
 IF _status='dibatalkan' AND o.status<>'dibatalkan' THEN UPDATE products p SET stock=p.stock+i.quantity FROM order_items i WHERE i.order_id=_order AND i.product_id=p.id; END IF;
 UPDATE orders SET status=_status,payment_status=_payment,admin_note=coalesce(_note,''),paid_at=CASE WHEN _payment='terverifikasi' THEN coalesce(paid_at,now()) ELSE paid_at END,updated_at=now() WHERE id=_order;
END $$;
REVOKE ALL ON FUNCTION public.review_order(uuid,text,text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.review_order(uuid,text,text,text) TO authenticated;
REVOKE UPDATE ON public.orders FROM authenticated;

CREATE OR REPLACE FUNCTION public.validate_store_inputs() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME='products' THEN
  IF length(trim(NEW.name)) NOT BETWEEN 1 AND 100 OR length(NEW.category) NOT BETWEEN 1 AND 100 OR NEW.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(NEW.slug)>150 OR length(NEW.description)>2000 OR NEW.price<0 OR NEW.stock<0 OR length(NEW.image_key)>100 THEN RAISE EXCEPTION 'Data produk tidak valid'; END IF;
 ELSE
  IF length(trim(NEW.label)) NOT BETWEEN 1 AND 100 OR length(NEW.account_name)>100 OR length(NEW.account_number)>100 OR length(NEW.instructions)>1000 OR (NEW.active AND (length(trim(NEW.account_number))=0 OR length(trim(NEW.account_name))=0)) THEN RAISE EXCEPTION 'Metode pembayaran tidak valid'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_product_input BEFORE INSERT OR UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.validate_store_inputs();
CREATE TRIGGER validate_payment_input BEFORE INSERT OR UPDATE ON public.payment_methods FOR EACH ROW EXECUTE FUNCTION public.validate_store_inputs();