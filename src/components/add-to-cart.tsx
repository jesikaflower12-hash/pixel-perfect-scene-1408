import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
export function AddToCart({id,stock}:{id:string;stock:number}){const qc=useQueryClient();const navigate=useNavigate();const [busy,setBusy]=useState(false);
 async function add(){setBusy(true);try{const {data}=await supabase.auth.getUser();if(!data.user){toast('Masuk untuk menambahkan produk ke keranjang.',{action:{label:'Masuk',onClick:()=>navigate({to:'/auth'})}});return;}const {error}=await supabase.rpc('edit_cart',{_product:id,_quantity:1,_add:true});if(error)throw error;await qc.invalidateQueries({queryKey:['cart']});toast.success('Ditambahkan ke keranjang.',{action:{label:'Lihat',onClick:()=>navigate({to:'/cart'})}});}catch(e){toast.error(e instanceof Error?e.message:'Gagal menambahkan produk.');}finally{setBusy(false);}}
 return <Button disabled={busy||stock<1} onClick={add}><ShoppingBag/>{stock<1?'Stok habis':busy?'Menambahkan…':'Tambah ke keranjang'}</Button>;
}
