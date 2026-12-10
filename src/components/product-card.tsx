import { ProductImage } from './product-image';
import { AddToCart } from './add-to-cart';
import { Link } from '@tanstack/react-router';
import { Heart, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { rupiah, type Product } from '@/lib/catalog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
export function ProductCard({product}:{product:Product}) {
 async function favorite(){const {data}=await supabase.auth.getUser();if(!data.user){toast('Masuk terlebih dahulu untuk menyimpan wishlist.');return;}const {error}=await supabase.from('wishlists').upsert({user_id:data.user.id,product_id:product.id});if(error){toast.error('Wishlist tidak dapat disimpan.');return;}toast.success('Buket disimpan ke wishlist.');}
 return <article className="product-card"><div className="product-photo"><Link to="/product/$slug" params={{slug:product.slug}}><ProductImage imageKey={product.image_key} path={product.image_path} productId={product.id} alt={product.name}/></Link>{(product.best_seller||product.new_arrival)&&<span className="product-badge">{product.best_seller?'BEST SELLER':'NEW ARRIVAL'}</span>}<Button className="favorite-button" variant="ghost" size="icon" title="Simpan ke wishlist" aria-label={`Simpan ${product.name}`} onClick={favorite}><Heart className="size-3.5"/></Button></div><div className="product-info"><small>{product.category}</small><Link to="/product/$slug" params={{slug:product.slug}}><h3>{product.name}</h3></Link><div className="price-row"><span>{rupiah(product.price)}</span><Button variant="ghost" size="icon" asChild title="Lihat detail"><Link to="/product/$slug" params={{slug:product.slug}} aria-label={`Detail ${product.name}`}><ArrowUpRight/></Link></Button></div><div className="mt-3 product-cart-button"><AddToCart id={product.id} stock={product.stock}/></div></div></article>;
}
