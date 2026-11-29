import { createFileRoute,Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ordersOptions,statusLabel } from '@/lib/commerce';
import { rupiah,seo } from '@/lib/catalog';
import { Button } from '@/components/ui/button';
export const Route=createFileRoute('/_authenticated/orders')({head:()=>seo('Pesanan Saya','Riwayat pesanan dan pembayaran Jesika Flower.'),component:Orders});
function Orders(){const {user}=Route.useRouteContext();const {data,isPending,error}=useQuery(ordersOptions(user.id));return <><div className="page-heading"><h1>Pesanan Saya</h1></div><section className="page-width section">{isPending?<p>Memuat…</p>:error?<p className="error-text">Pesanan gagal dimuat.</p>:!data?.length?<div className="empty-state"><h2>Belum ada pesanan</h2><Button asChild><Link to="/shop" search={{}}>Jelajahi koleksi</Link></Button></div>:data.map(o=><Link className="order-list-row" key={o.id} to="/order/$id" params={{id:o.id}}><div><h2 className="text-xl">{o.order_code}</h2><small>{new Date(o.created_at).toLocaleDateString('id-ID')}</small></div><span>{statusLabel(o.status)} · {statusLabel(o.payment_status)}</span><strong>{rupiah(o.total)}</strong></Link>)}</section></>;}
