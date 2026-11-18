CREATE TYPE public.app_role AS ENUM ('super_admin','admin','staff','customer');
CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, display_name text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_profile_read ON public.profiles FOR SELECT TO authenticated USING (id=auth.uid());
CREATE POLICY own_profile_update ON public.profiles FOR UPDATE TO authenticated USING (id=auth.uid()) WITH CHECK (id=auth.uid());
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role public.app_role NOT NULL DEFAULT 'customer', UNIQUE(user_id,role));
GRANT SELECT ON public.user_roles TO authenticated; GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_role_read ON public.user_roles FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE FUNCTION public.is_store_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role IN ('admin','super_admin')) $$;
REVOKE ALL ON FUNCTION public.is_store_admin() FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.is_store_admin() TO authenticated;
CREATE FUNCTION public.on_customer_signup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.profiles(id,display_name) VALUES(NEW.id,COALESCE(NEW.raw_user_meta_data->>'display_name','')); INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'customer'); RETURN NEW; END $$;
CREATE TRIGGER customer_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.on_customer_signup();
CREATE TABLE public.categories (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.categories TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON public.categories TO authenticated; GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_categories ON public.categories FOR SELECT TO anon,authenticated USING (active);
CREATE POLICY admin_categories ON public.categories FOR ALL TO authenticated USING (public.is_store_admin()) WITH CHECK(public.is_store_admin());
CREATE TABLE public.products (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE, name text NOT NULL, price integer NOT NULL CHECK(price>=0), description text NOT NULL DEFAULT '', category text NOT NULL, stock integer NOT NULL DEFAULT 0 CHECK(stock>=0), image_key text NOT NULL, best_seller boolean NOT NULL DEFAULT false, new_arrival boolean NOT NULL DEFAULT false, active boolean NOT NULL DEFAULT true, sample_data boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.products TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON public.products TO authenticated; GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_products ON public.products FOR SELECT TO anon,authenticated USING(active);
CREATE POLICY admin_products ON public.products FOR ALL TO authenticated USING(public.is_store_admin()) WITH CHECK(public.is_store_admin());
CREATE TABLE public.wishlists (user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,product_id));
GRANT SELECT,INSERT,DELETE ON public.wishlists TO authenticated; GRANT ALL ON public.wishlists TO service_role;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_wishlist ON public.wishlists FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
CREATE INDEX wishlist_product_idx ON public.wishlists(product_id); CREATE INDEX roles_user_idx ON public.user_roles(user_id);
INSERT INTO public.categories(name) VALUES ('Fresh Flowers'),('Artificial Flowers'),('Money Bouquet'),('Snack Bouquet'),('Graduation'),('Flower Box'),('Hampers'),('Custom Bouquet');
INSERT INTO public.products(slug,name,price,category,image_key,stock,best_seller,new_arrival,description) VALUES
('red-rose','Fresh Red Rose Bouquet',350000,'Fresh Flowers','red-rose',20,true,false,'Mawar merah segar dengan eucalyptus, wrapping elegan dan kartu ucapan.'),
('pink-rose','Pink Rose Bouquet',325000,'Fresh Flowers','pink-rose',15,true,false,'Mawar blush lembut, dirangkai untuk momen penuh kasih.'),
('white-lily','White Lily Bouquet',385000,'Fresh Flowers','white-lily',12,false,true,'Lily putih segar dalam wrapping lavender yang elegan.'),
('sunflower','Sunflower Bouquet',275000,'Fresh Flowers','sunflower',18,true,false,'Bunga matahari cerah untuk hadiah yang penuh kehangatan.'),
('tulip','Tulip Pastel Bouquet',450000,'Fresh Flowers','tulip',10,true,true,'Tulip pastel dengan perpaduan warna yang lembut.'),
('baby-breath','Baby Breath Bouquet',225000,'Fresh Flowers','baby-breath',25,false,false,'Baby breath putih dalam wrapping lavender.'),
('purple-rose','Purple Rose Bouquet',375000,'Fresh Flowers','purple-rose',15,false,true,'Mawar ungu mewah dengan aksen eucalyptus.'),
('lavender','Lavender Bouquet',295000,'Fresh Flowers','lavender',10,false,false,'Rangkaian lavender dengan aroma dan karakter yang khas.'),
('artificial-rose','Artificial Rose Bouquet',185000,'Artificial Flowers','artificial-rose',30,false,false,'Mawar artificial putih berkualitas untuk kenangan yang bertahan lama.'),
('money','Money Bouquet',250000,'Money Bouquet','money',20,false,false,'Buket uang custom. Harga contoh jasa rangkai, tidak termasuk nominal uang.'),
('snack','Snack Bouquet',175000,'Snack Bouquet','snack',25,false,false,'Rangkaian snack dan cokelat untuk kejutan manis.'),
('graduation','Graduation Bouquet',325000,'Graduation','graduation',15,false,true,'Mawar ivory dengan aksesori wisuda untuk merayakan pencapaian.'),
('anniversary','Anniversary Bouquet',425000,'Fresh Flowers','anniversary',12,false,false,'Perpaduan mawar merah dan ivory untuk hari istimewa.'),
('birthday','Birthday Bouquet',350000,'Fresh Flowers','birthday',15,false,false,'Buket bunga peach dan ivory untuk merayakan ulang tahun.'),
('flower-box','Premium Flower Box',650000,'Flower Box','flower-box',8,false,true,'Flower box premium berisi mawar lavender dan ivory.');