import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
export function AdminNav(){return <nav className="commerce-nav" aria-label="Menu admin"><Button variant="outline" asChild><Link to="/admin/dashboard">Produk</Link></Button><Button variant="outline" asChild><Link to="/admin/orders">Pesanan</Link></Button><Button variant="outline" asChild><Link to="/admin/payment-methods">Rekening pembayaran</Link></Button></nav>;}
