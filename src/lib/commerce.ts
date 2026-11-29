import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
export type Order = Database['public']['Tables']['orders']['Row'];
export type PaymentMethod = Database['public']['Tables']['payment_methods']['Row'];
export const checkoutSchema = z.object({name:z.string().trim().min(2,'Nama minimal 2 karakter.').max(100),whatsapp:z.string().trim().regex(/^\+?[0-9]{9,15}$/,'Nomor WhatsApp harus 9–15 angka.'),address:z.string().trim().min(10,'Alamat minimal 10 karakter.').max(500),notes:z.string().trim().max(500),method:z.string().uuid('Pilih metode pembayaran.')});
export const cartOptions = (uid:string) => queryOptions({queryKey:['cart',uid],queryFn:async()=>{const {data,error}=await supabase.from('cart_items').select('product_id,quantity,products(id,name,price,stock,active,slug,image_key,image_path)').eq('user_id',uid).order('created_at');if(error)throw error;return data;}});
export const methodOptions = queryOptions({queryKey:['payment-methods'],queryFn:async()=>{const {data,error}=await supabase.from('payment_methods').select('*').order('created_at');if(error)throw error;return data;}});
export const ordersOptions = (uid:string,admin=false) => queryOptions({queryKey:['orders',uid,admin],queryFn:async()=>{let query=supabase.from('orders').select('*').order('created_at',{ascending:false});if(!admin)query=query.eq('user_id',uid);const {data,error}=await query;if(error)throw error;return data;}});
export const orderOptions = (id:string) => queryOptions({queryKey:['order',id],queryFn:async()=>{const {data,error}=await supabase.from('orders').select('*').eq('id',id).single();if(error)throw error;const {data:items,error:itemsError}=await supabase.from('order_items').select('*').eq('order_id',id);if(itemsError)throw itemsError;return {order:data,items};}});
export const totalPrice = (items:ReadonlyArray<{price:number;quantity:number}>) => items.reduce((sum,item)=>sum+item.price*item.quantity,0);
export const orderStatuses = {menunggu_pembayaran:'Menunggu pembayaran',diproses:'Diproses',dikirim:'Dikirim',selesai:'Selesai',dibatalkan:'Dibatalkan'};
export const paymentStatuses = {belum_bayar:'Belum bayar',menunggu_verifikasi:'Menunggu verifikasi',terverifikasi:'Terverifikasi',ditolak:'Ditolak'};
export const statusLabel = (s:string) => ({...orderStatuses,...paymentStatuses}[s as keyof typeof orderStatuses | keyof typeof paymentStatuses] ?? s);
export function validateImage(file:File) {if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw new Error('Gunakan JPG, PNG, atau WebP maksimal 5 MB.');}
export async function uploadImage(bucket:string,file:File,prefix:string){validateImage(file);const ext=file.type.split('/')[1];const path=`${prefix}/${crypto.randomUUID()}.${ext}`;const {error}=await supabase.storage.from(bucket).upload(path,file,{contentType:file.type});if(error)throw new Error('Foto gagal diunggah.');return path;}
