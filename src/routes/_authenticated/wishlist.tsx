import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ProductCard } from '@/components/product-card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { seo, type Product } from '@/lib/catalog';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
export const Route=createFileRoute('/_authenticated/wishlist')({head:()=>seo('My Wishlist','Buket favorit yang Anda simpan di Jesika Flower.'),component:Wishlist});
function Wishlist(){const {user}=Route.useRouteContext();const qc=useQueryClient();const {data,isPending,error}=useQuery({queryKey:['wishlist',user.id],queryFn:async()=>{const {data,error}=await supabase.from('wishlists').select('product_id,products(id,slug,name,price,description,category,stock,image_key,best_seller,new_arrival,sample_data,created_at)').eq('user_id',user.id);if(error)throw error;return data;}});async function remove(id:string){const {error}=await supabase.from('wishlists').delete().eq('user_id',user.id).eq('product_id',id);if(error)toast.error('Tidak dapat menghapus buket.');else qc.invalidateQueries({queryKey:['wishlist']});}return <><div className="page-heading"><span className="eyebrow">SAVED WITH LOVE</span><h1>My Wishlist</h1></div><section className="page-width section">{isPending?<p>Memuat wishlist…</p>:error?<p className="error-text">Wishlist tidak dapat dimuat.</p>:!data?.length?<div className="empty-state"><h2>Your favorites will bloom here</h2><p>Belum ada buket yang disimpan.</p><Button asChild><Link to="/shop" search={{}}>Explore Collection</Link></Button></div>:<div className="product-grid">{data.map(row=>row.products&&<div key={row.product_id}><ProductCard product={row.products as Product}/><Button variant="link" className="mt-2 text-xs" onClick={()=>remove(row.product_id)}><Trash2/>Hapus dari wishlist</Button></div>)}</div>}</section></>;}
