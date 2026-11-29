import { createFileRoute,redirect } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { AdminNav } from '@/components/admin-nav';
import { OrderDetail } from '@/components/order-detail';
import { supabase } from '@/integrations/supabase/client';
import { ordersOptions,orderStatuses,statusLabel } from '@/lib/commerce';
import { rupiah,seo } from '@/lib/catalog';
export const Route=createFileRoute('/_authenticated/admin/orders')({head:()=>seo('Manajemen Pesanan','Kelola pesanan dan verifikasi pembayaran Jesika Flower.'),beforeLoad:async()=>{const {data}=await supabase.rpc('is_store_staff');if(!data)throw redirect({to:'/account'});},component:AdminOrders});
function AdminOrders(){const {user}=Route.useRouteContext();const [id,setId]=useState('');const [filter,setFilter]=useState('');const {data,isPending,error}=useQuery(ordersOptions(user.id,true));return <><div className="page-heading"><h1>Manajemen Pesanan</h1></div><section className="page-width section"><AdminNav/>{id?<><Button variant="ghost" className="mb-5" onClick={()=>setId('')}>← Semua pesanan</Button><OrderDetail key={id} id={id} admin/></>:<><select aria-label="Filter status pesanan" className="field mb-6 max-w-xs" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Semua status</option>{Object.entries(orderStatuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>{isPending?<p>Memuat…</p>:error?<p className="error-text">Pesanan gagal dimuat.</p>:!data?.length?<p>Belum ada pesanan masuk.</p>:data.filter(o=>!filter||o.status===filter).map(o=><div className="order-list-row" key={o.id}><div><h2 className="text-xl">{o.order_code}</h2><p className="text-sm">{o.buyer_name}</p><small>{new Date(o.created_at).toLocaleString('id-ID')}</small></div><span>{statusLabel(o.status)}<br/>{statusLabel(o.payment_status)}</span><strong>{rupiah(o.total)}</strong><Button variant="outline" onClick={()=>setId(o.id)}>Lihat pesanan</Button></div>)}</>}</section></>;}
