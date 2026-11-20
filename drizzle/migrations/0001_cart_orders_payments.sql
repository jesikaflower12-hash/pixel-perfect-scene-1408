CREATE OR REPLACE FUNCTION public.is_store_staff() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role IN ('admin','super_admin','staff')) $$;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS image_path text;

CREATE TABLE public.cart_items(
 user_id uuid NOT NULL, product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 quantity integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 99),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,product_id));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.cart_items TO authenticated;
GRANT ALL ON public.cart_items TO service_role;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_cart ON public.cart_items FOR ALL TO authenticated USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid());

CREATE TABLE public.payment_methods(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), label text NOT NULL, account_name text NOT NULL DEFAULT '',
 account_number text NOT NULL DEFAULT '', instructions text NOT NULL DEFAULT '', active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.payment_methods TO anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.payment_methods TO authenticated;
GRANT ALL ON public.payment_methods TO service_role;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_payment_methods ON public.payment_methods FOR SELECT TO anon,authenticated USING (active OR public.is_store_admin());
CREATE POLICY admin_payment_methods ON public.payment_methods FOR ALL TO authenticated USING (public.is_store_admin()) WITH CHECK (public.is_store_admin());

CREATE TABLE public.orders(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_code text NOT NULL UNIQUE DEFAULT ('JF-'||upper(substr(md5(random()::text),1,8))),
 user_id uuid NOT NULL, buyer_name text NOT NULL, whatsapp text NOT NULL, address text NOT NULL, notes text NOT NULL DEFAULT '',
 total integer NOT NULL, status text NOT NULL DEFAULT 'menunggu_pembayaran',
 payment_status text NOT NULL DEFAULT 'belum_bayar', payment_method_id uuid REFERENCES public.payment_methods(id) ON DELETE SET NULL,
 proof_path text, paid_at timestamptz, admin_note text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (status IN ('menunggu_pembayaran','diproses','dikirim','selesai','dibatalkan')),
 CHECK (payment_status IN ('belum_bayar','menunggu_verifikasi','terverifikasi','ditolak')));
GRANT SELECT,UPDATE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_orders_read ON public.orders FOR SELECT TO authenticated USING (user_id=auth.uid() OR public.is_store_staff());
CREATE POLICY staff_orders_update ON public.orders FOR UPDATE TO authenticated USING (public.is_store_staff()) WITH CHECK (public.is_store_staff());

CREATE TABLE public.order_items(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 product_id uuid REFERENCES public.products(id) ON DELETE SET NULL, product_name text NOT NULL, price integer NOT NULL, quantity integer NOT NULL);
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY order_items_read ON public.order_items FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_id AND (o.user_id=auth.uid() OR public.is_store_staff())));

CREATE OR REPLACE FUNCTION public.place_order(_name text,_whatsapp text,_address text,_notes text,_payment_method uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=auth.uid(); oid uuid; tot integer:=0; r record;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Silakan masuk terlebih dahulu'; END IF;
 IF length(trim(_name)) NOT BETWEEN 2 AND 100 THEN RAISE EXCEPTION 'Nama tidak valid'; END IF;
 IF _whatsapp !~ '^\+?[0-9]{9,15}$' THEN RAISE EXCEPTION 'Nomor WhatsApp tidak valid'; END IF;
 IF length(trim(_address)) NOT BETWEEN 10 AND 500 THEN RAISE EXCEPTION 'Alamat terlalu pendek'; END IF;
 IF length(coalesce(_notes,''))>500 THEN RAISE EXCEPTION 'Catatan terlalu panjang'; END IF;
 IF NOT EXISTS(SELECT 1 FROM payment_methods WHERE id=_payment_method AND active) THEN RAISE EXCEPTION 'Pilih metode pembayaran'; END IF;
 IF NOT EXISTS(SELECT 1 FROM cart_items WHERE user_id=uid) THEN RAISE EXCEPTION 'Keranjang kosong'; END IF;
 FOR r IN SELECT c.quantity,p.* FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=uid FOR UPDATE OF p LOOP
  IF NOT r.active THEN RAISE EXCEPTION '% sudah tidak tersedia',r.name; END IF;
  IF r.stock < r.quantity THEN RAISE EXCEPTION 'Stok % tidak cukup (tersisa %)',r.name,r.stock; END IF;
  tot:=tot+r.price*r.quantity;
 END LOOP;
 INSERT INTO orders(user_id,buyer_name,whatsapp,address,notes,total,payment_method_id)
  VALUES(uid,trim(_name),_whatsapp,trim(_address),coalesce(trim(_notes),''),tot,_payment_method) RETURNING id INTO oid;
 INSERT INTO order_items(order_id,product_id,product_name,price,quantity)
  SELECT oid,p.id,p.name,p.price,c.quantity FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=uid;
 UPDATE products p SET stock=p.stock-c.quantity FROM cart_items c WHERE c.product_id=p.id AND c.user_id=uid;
 DELETE FROM cart_items WHERE user_id=uid;
 RETURN oid;
END $$;
REVOKE ALL ON FUNCTION public.place_order(text,text,text,text,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.place_order(text,text,text,text,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_payment_proof(_order uuid,_path text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF _path NOT LIKE auth.uid()::text||'/%' THEN RAISE EXCEPTION 'Berkas tidak valid'; END IF;
 UPDATE orders SET proof_path=_path,payment_status='menunggu_verifikasi',updated_at=now()
  WHERE id=_order AND user_id=auth.uid() AND payment_status IN ('belum_bayar','ditolak') AND status<>'dibatalkan';
 IF NOT FOUND THEN RAISE EXCEPTION 'Pesanan tidak dapat diperbarui'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.submit_payment_proof(uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.submit_payment_proof(uuid,text) TO authenticated;

CREATE POLICY proof_upload ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='payment-proofs' AND (storage.foldername(name))[1]=auth.uid()::text);
CREATE POLICY proof_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id='payment-proofs' AND ((storage.foldername(name))[1]=auth.uid()::text OR public.is_store_staff()));
CREATE POLICY product_img_read ON storage.objects FOR SELECT TO anon,authenticated USING (bucket_id='product-images');
CREATE POLICY product_img_write ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='product-images' AND public.is_store_admin());
CREATE POLICY product_img_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id='product-images' AND public.is_store_admin());

INSERT INTO public.payment_methods(label,account_name,account_number,instructions) VALUES
('Transfer Bank (contoh)','Jesika Flower','Belum diatur','Admin perlu mengganti rekening ini di Admin Dashboard.');