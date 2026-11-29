import { createFileRoute,Link } from '@tanstack/react-router';
import { OrderDetail } from '@/components/order-detail';
import { seo } from '@/lib/catalog';
export const Route=createFileRoute('/_authenticated/order/$id')({head:()=>seo('Detail Pesanan','Rincian pesanan dan bukti pembayaran Jesika Flower.'),component:Detail});
function Detail(){const {id}=Route.useParams();return <><div className="page-heading"><h1>Detail Pesanan</h1></div><section className="page-width section"><Link className="text-sm text-primary block mb-6" to="/orders">← Pesanan saya</Link><OrderDetail id={id}/></section></>;}
